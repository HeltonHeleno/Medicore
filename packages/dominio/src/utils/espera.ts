/**
 * Fase 44 (BL-12.2–12.4, D47) — Contas puras da lista de espera, as mesmas no navegador e na API:
 *
 * - a situação de um pedido (aguardando, vencido pela validade, ou fora da lista);
 * - os horários liberados por cancelamento ou reagendamento, ainda livres (BL-12.3);
 * - **A25**, a sugestão de quem chamar para um horário: os compatíveis (mesmo médico, ou qualquer
 *   médico do departamento; período aceito), em ordem de prioridade e, empatados, de quem espera
 *   há mais tempo. O sistema só sugere: quem agenda é a Recepção (D47).
 */
import { parametro } from '../config/registro-parametros';
import type {
  BloqueioAgenda,
  Consulta,
  Disponibilidade,
  ItemEspera,
  PeriodoEspera,
  PrioridadeEspera,
  SituacaoEspera,
  VagaLiberada,
} from '../types';
import { intervaloDe, motivoForaDaDisponibilidade, sobrepoe } from './agenda';
import { atendePedido } from './espera-base';

export { atendePedido, pedidosAtendidos } from './espera-base';
import { intervalosBloqueados } from './bloqueios';
import {
  dataDoInstante,
  diferencaDias,
  horaDoInstante,
  minutosDaHora,
  somarDias,
  type DataIso,
} from './datas';

export const PESO_PRIORIDADE: Record<PrioridadeEspera, number> = { urgente: 0, alta: 1, normal: 2 };

/** Manhã: começa antes das 12:00 (no fuso do hospital). */
export const periodoDoInstante = (inicio: string): PeriodoEspera =>
  minutosDaHora(horaDoInstante(inicio)) < 12 * 60 ? 'manha' : 'tarde';

/** Último dia do pedido na lista (BL-12.4: 90 dias pelo padrão do parâmetro). */
export const venceEm = (
  item: Pick<ItemEspera, 'criadoEm'>,
  validadeDias = parametro('agenda.esperaValidadeDias'),
): DataIso => somarDias(dataDoInstante(item.criadoEm), validadeDias);

export function situacaoEspera(
  item: Pick<ItemEspera, 'criadoEm' | 'saida'>,
  agora: Date,
): SituacaoEspera {
  if (item.saida) return 'encerrada';
  return dataDoInstante(agora) > venceEm(item) ? 'vencida' : 'aguardando';
}

/** Dias na lista: até hoje, ou até a saída. */
export const diasEsperando = (item: Pick<ItemEspera, 'criadoEm' | 'saida'>, agora: Date): number =>
  Math.max(
    0,
    diferencaDias(dataDoInstante(item.criadoEm), dataDoInstante(item.saida?.em ?? agora)),
  );

/** Ordem da lista e da sugestão: prioridade, depois quem entrou primeiro. */
export const compararEspera = (
  a: Pick<ItemEspera, 'prioridade' | 'criadoEm' | 'id'>,
  b: Pick<ItemEspera, 'prioridade' | 'criadoEm' | 'id'>,
): number =>
  PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade] ||
  a.criadoEm.localeCompare(b.criadoEm) ||
  a.id.localeCompare(b.id);

/**
 * R-LE1: o paciente já espera pelo mesmo médico (ou, sem médico, pelo mesmo departamento). Os
 * vencidos e os que saíram não contam.
 */
export function pedidoRepetido<T extends ItemEspera>(
  itens: readonly T[],
  novo: Pick<ItemEspera, 'pacienteId' | 'medicoId' | 'departamentoId'>,
  agora: Date,
): T | undefined {
  return itens.find(
    (i) =>
      i.pacienteId === novo.pacienteId &&
      situacaoEspera(i, agora) === 'aguardando' &&
      i.medicoId === novo.medicoId &&
      (novo.medicoId !== null || i.departamentoId === novo.departamentoId),
  );
}

/** O horário serve ao pedido? Aguardando, mesmo médico ou departamento, período aceito. */
export const compativelComVaga = (
  item: ItemEspera,
  vaga: Pick<VagaLiberada, 'medicoId' | 'departamentoId' | 'inicio'> & { pacienteId?: string },
  agora: Date,
): boolean =>
  situacaoEspera(item, agora) === 'aguardando' &&
  item.pacienteId !== vaga.pacienteId &&
  atendePedido(item, vaga.medicoId, vaga.departamentoId) &&
  item.periodos.includes(periodoDoInstante(vaga.inicio));

/** A25: todos os compatíveis com o horário, na ordem de chamada. */
export const sugerirParaVaga = <T extends ItemEspera>(
  itens: readonly T[],
  vaga: Pick<VagaLiberada, 'medicoId' | 'departamentoId' | 'inicio'> & { pacienteId?: string },
  agora: Date,
): T[] => itens.filter((i) => compativelComVaga(i, vaga, agora)).sort(compararEspera);

/** Quantas sugestões cada horário mostra (o resto aparece como "e mais N"). */
export const SUGESTOES_POR_VAGA = 3;

export interface ContextoVagas {
  /** Os bloqueios: horário que cai num bloqueio não é vaga (a consulta saiu por causa dele). */
  bloqueios?: readonly BloqueioAgenda[];
  /** A disponibilidade de hoje de cada médico: o horário fora dela não é vaga. */
  disponibilidades?: ReadonlyMap<string, Disponibilidade>;
  /** Médicos inativos não recebem vagas. */
  ativos?: ReadonlySet<string>;
}

/**
 * BL-12.3: horários que uma consulta cancelada ou reagendada deixou livres, ainda no futuro e sem
 * outra consulta agendada do médico (encaixe incluído). Encaixes que saem não liberam vaga (eram
 * fora da grade). No reagendamento, a vaga é a do horário de antes, com o médico de agora (o
 * evento não guarda o médico anterior). Um horário aparece uma vez (a liberação mais recente).
 */
export function vagasLiberadas(
  consultas: readonly (Consulta & { pacienteId: string })[],
  agora: Date,
  ctx: ContextoVagas = {},
): (VagaLiberada & { pacienteId: string })[] {
  const momento = agora.getTime();
  const ocupadas = new Map<string, ReturnType<typeof intervaloDe>[]>();
  for (const c of consultas) {
    if (c.status !== 'agendada') continue;
    const lista = ocupadas.get(c.medicoId) ?? [];
    lista.push(intervaloDe(c.inicio, c.duracaoMin));
    ocupadas.set(c.medicoId, lista);
  }

  const candidatas: (VagaLiberada & { pacienteId: string })[] = [];
  for (const c of consultas) {
    if (c.encaixe) continue;
    if (c.status === 'cancelada') {
      const cancelamento = c.eventos.findLast((e) => e.tipo === 'cancelada');
      candidatas.push({
        consultaId: c.id,
        pacienteId: c.pacienteId,
        medicoId: c.medicoId,
        departamentoId: c.departamentoId,
        inicio: c.inicio,
        duracaoMin: c.duracaoMin,
        causa: 'cancelada',
        em: cancelamento?.em ?? c.atualizadoEm,
      });
    }
    for (const e of c.eventos) {
      if (e.tipo !== 'reagendada' || !e.de || e.de === c.inicio) continue;
      candidatas.push({
        consultaId: c.id,
        pacienteId: c.pacienteId,
        medicoId: c.medicoId,
        departamentoId: c.departamentoId,
        inicio: e.de,
        duracaoMin: c.duracaoMin,
        causa: 'reagendada',
        em: e.em,
      });
    }
  }

  const porHorario = new Map<string, VagaLiberada & { pacienteId: string }>();
  for (const v of candidatas) {
    if (new Date(v.inicio).getTime() <= momento) continue;
    if (ctx.ativos && !ctx.ativos.has(v.medicoId)) continue;
    const intervalo = intervaloDe(v.inicio, v.duracaoMin);
    if ((ocupadas.get(v.medicoId) ?? []).some((o) => sobrepoe(o, intervalo))) continue;
    if (ctx.bloqueios) {
      const bloqueados = intervalosBloqueados(ctx.bloqueios, v.medicoId);
      if (bloqueados.some((b) => sobrepoe(b, intervalo))) continue;
    }
    const disp = ctx.disponibilidades?.get(v.medicoId);
    if (disp && motivoForaDaDisponibilidade(disp, v.inicio, v.duracaoMin) !== null) continue;
    const chave = `${v.medicoId}|${v.inicio}`;
    const atual = porHorario.get(chave);
    if (!atual || v.em > atual.em) porHorario.set(chave, v);
  }
  return [...porHorario.values()].sort(
    (a, b) => a.inicio.localeCompare(b.inicio) || a.medicoId.localeCompare(b.medicoId),
  );
}
