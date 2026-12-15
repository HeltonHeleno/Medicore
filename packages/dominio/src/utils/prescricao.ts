/**
 * Fase 48 (BL-21, D51) — As regras da prescrição, puras e iguais no navegador e na API:
 * validade (R-RX1), alertas ao prescrever (A18, R-F7, dose máxima), aprazamento (A21), situação
 * de cada dose, plano de cuidados do plantão, quantidade para 24 h (BL-21.4) e atrasos (A12).
 */
import { ErroConflito, ErroValidacao } from '../erros';
import { tpr } from '../i18n/pt-BR/prescricao';
import type { DadosAdministracao, DadosItemPrescricao } from '../schemas/prescricao';
import type { Medicamento } from '../types/farmacia';
import type {
  Administracao,
  ItemPrescricao,
  PlanoDeCuidados,
  Prescricao,
} from '../types/prescricao';
import { alertaAlergia, type ComAlergias } from './alergias';
import { dataDoInstante, horaDoInstante, instanteNoFuso, somarDias } from './datas';
import { estadoDose, estaAtiva } from './prescricao-doses';

export {
  ATRASO_ALERTA_MIN,
  VALIDADE_PRESCRICAO_H,
  dosesAtrasadas,
  estadoDose,
  estaAtiva,
  situacaoAtual,
  validadeDe,
  type EstadoDose,
} from './prescricao-doses';

const HORA = 3_600_000;
/** Os plantões (D51): diurno 7h–19h e noturno 19h–7h, no fuso do hospital. */
export const INICIO_DIURNO = '07:00';
export const INICIO_NOTURNO = '19:00';

/** O plantão de um instante (D51). */
export function plantaoDe(agora: Date): PlanoDeCuidados['plantao'] {
  const dia = dataDoInstante(agora);
  const diurno = instanteNoFuso(dia, INICIO_DIURNO);
  const noturno = instanteNoFuso(dia, INICIO_NOTURNO);
  if (agora >= diurno && agora < noturno) {
    return { nome: 'diurno', inicio: diurno.toISOString(), fim: noturno.toISOString() };
  }
  if (agora >= noturno) {
    return {
      nome: 'noturno',
      inicio: noturno.toISOString(),
      fim: instanteNoFuso(somarDias(dia, 1), INICIO_DIURNO).toISOString(),
    };
  }
  return {
    nome: 'noturno',
    inicio: instanteNoFuso(somarDias(dia, -1), INICIO_NOTURNO).toISOString(),
    fim: diurno.toISOString(),
  };
}

// ───────────────────────── prescrever (BL-21.1) ─────────────────────────

const formatarNumero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });

export function posologia(item: Pick<ItemPrescricao, 'dose' | 'unidade' | 'via' | 'frequencia'>) {
  return tpr.posologia(
    formatarNumero(item.dose),
    item.unidade,
    item.via,
    tpr.frequenciaCurta(item.frequencia),
  );
}

export const nomeDoMedicamento = (m: Pick<Medicamento, 'nome' | 'concentracao'>) =>
  `${m.nome} ${m.concentracao}`.trim();

/**
 * Monta o item com os alertas (A18, R-F7, dose máxima). Alergia ou dose acima da máxima sem
 * justificativa é E-01 no campo do item (`itens.N.…`).
 */
export function montarItem(
  dados: DadosItemPrescricao,
  m: Medicamento,
  paciente: ComAlergias,
  indice: number,
  id: string,
): ItemPrescricao {
  const alertas: ItemPrescricao['alertas'] = {};
  const alergia = alertaAlergia(paciente, m);
  if (alergia) {
    if (!dados.justificativaAlergia || dados.justificativaAlergia.trim().length < 10) {
      throw new ErroValidacao({
        [`itens.${indice}.justificativaAlergia`]: tpr.regras.alergiaSemJustificativa,
      });
    }
    alertas.alergia = { termo: alergia.termo, justificativa: dados.justificativaAlergia.trim() };
  }
  const max = m.doseMaxima;
  if (max && max.unidade === dados.unidade && dados.dose > max.valor) {
    if (!dados.justificativaDose || dados.justificativaDose.trim().length < 10) {
      throw new ErroValidacao({
        [`itens.${indice}.justificativaDose`]: tpr.regras.doseMaximaSemJustificativa,
      });
    }
    alertas.doseMaxima = {
      maxima: `${formatarNumero(max.valor)} ${tpr.unidades[max.unidade]}`,
      justificativa: dados.justificativaDose.trim(),
    };
  }
  if (m.controlado) alertas.controlado = m.controlado.lista;
  return {
    id,
    medicamentoId: m.id,
    medicamentoNome: nomeDoMedicamento(m),
    dose: dados.dose,
    unidade: dados.unidade,
    via: dados.via,
    frequencia: dados.frequencia,
    ...(dados.duracaoDias ? { duracaoDias: dados.duracaoDias } : {}),
    ...(dados.observacao ? { observacao: dados.observacao } : {}),
    alertas,
    administracoes: [],
  };
}

/** Os alertas que a tela mostra antes de assinar (sem exigir a justificativa). */
export function alertasDoItem(
  dados: Pick<DadosItemPrescricao, 'dose' | 'unidade'>,
  m: Medicamento,
  paciente: ComAlergias,
) {
  const alergia = alertaAlergia(paciente, m);
  const max = m.doseMaxima;
  return {
    alergia: alergia?.termo,
    doseMaxima:
      max && max.unidade === dados.unidade && dados.dose > max.valor
        ? `${formatarNumero(max.valor)} ${tpr.unidades[max.unidade]}`
        : undefined,
    controlado: m.controlado?.lista,
  };
}

// ───────────────────────── aprazar (BL-21.2, A21) ─────────────────────────

/**
 * A21: os horários a partir do primeiro, pela frequência, até o fim da validade (ou da duração,
 * se acabar antes). Dose única: só o primeiro. "Se necessário": nenhum.
 */
export function aprazar(item: ItemPrescricao, inicio: string, p: Prescricao): string[] {
  const t0 = new Date(inicio).getTime();
  const assinatura = new Date(p.assinatura.em).getTime();
  const fim = new Date(p.validaAte).getTime();
  if (item.frequencia.tipo === 'se_necessario') {
    throw new ErroConflito('dose_registrada', tpr.regras.seNecessarioSemHorario);
  }
  // Até 1 h antes da assinatura (a dose já dada na urgência) e sempre antes do fim.
  if (Number.isNaN(t0) || t0 < assinatura - HORA || t0 >= fim) {
    throw new ErroValidacao({ inicio: tpr.regras.inicioForaDaValidade });
  }
  if (item.frequencia.tipo === 'unica') return [new Date(t0).toISOString()];
  const limite = item.duracaoDias ? Math.min(fim, assinatura + item.duracaoDias * 24 * HORA) : fim;
  const passo = item.frequencia.horas * HORA;
  const horarios: string[] = [];
  for (let t = t0; t < limite; t += passo) horarios.push(new Date(t).toISOString());
  return horarios;
}

// ───────────────────────── doses (BL-21.3) ─────────────────────────

/**
 * BL-21.3: confere e monta o registro de uma dose. Administrar ou não: o horário precisa estar
 * aprazado e ainda sem registro final; adiar: para depois do horário e dentro da validade.
 */
export function registrarDose(
  p: Prescricao,
  item: ItemPrescricao,
  dados: DadosAdministracao,
  agora: Date,
  autoria: { autor: string; autorId?: string },
  id: string,
): Administracao {
  if (!estaAtiva(p, agora)) throw new ErroConflito('prescricao_inativa', tpr.regras.naoAtiva);
  if (item.suspensao) throw new ErroConflito('dose_registrada', tpr.regras.itemSuspenso);
  const em = agora.toISOString();
  const base = { id, em, ...autoria };
  if (item.frequencia.tipo === 'se_necessario') {
    if (dados.situacao !== 'administrado') {
      throw new ErroValidacao({ situacao: tpr.regras.seNecessarioSemHorario });
    }
    return { ...base, situacao: 'administrado', realizadaEm: dados.realizadaEm ?? em };
  }
  if (!item.aprazamento) throw new ErroConflito('dose_registrada', tpr.regras.semAprazamento);
  if (!dados.horario || !item.aprazamento.horarios.includes(dados.horario)) {
    throw new ErroValidacao({ horario: tpr.regras.horarioInexistente });
  }
  const estado = estadoDose(item, dados.horario, agora);
  if (estado.situacao === 'administrado' || estado.situacao === 'nao_administrado') {
    throw new ErroConflito('dose_registrada', tpr.regras.doseJaRegistrada);
  }
  if (dados.situacao === 'adiado') {
    const para = new Date(dados.adiadoPara!).getTime();
    if (para <= new Date(estado.efetivo).getTime() || para >= new Date(p.validaAte).getTime()) {
      throw new ErroValidacao({ adiadoPara: tpr.regras.adiarAntes });
    }
    return { ...base, horario: dados.horario, situacao: 'adiado', adiadoPara: dados.adiadoPara! };
  }
  if (dados.situacao === 'nao_administrado') {
    return {
      ...base,
      horario: dados.horario,
      situacao: 'nao_administrado',
      motivo: dados.motivo!,
      ...(dados.detalhe ? { detalhe: dados.detalhe } : {}),
    };
  }
  return {
    ...base,
    horario: dados.horario,
    situacao: 'administrado',
    realizadaEm: dados.realizadaEm ?? em,
  };
}

/** BL-21.4: quantas doses aprazadas ainda faltam nas próximas 24 h (sugestão da farmácia). */
export function dosesNas24h(item: ItemPrescricao, desde: Date): number {
  if (item.suspensao) return 0;
  const fim = desde.getTime() + 24 * HORA;
  if (!item.aprazamento) {
    if (item.frequencia.tipo === 'intervalo') return Math.ceil(24 / item.frequencia.horas);
    return item.frequencia.tipo === 'unica' ? 1 : 0;
  }
  return item.aprazamento.horarios.filter((h) => {
    const t = new Date(h).getTime();
    if (t >= fim) return false;
    const e = estadoDose(item, h, desde);
    return e.situacao === 'pendente' || e.situacao === 'adiado';
  }).length;
}

// ───────────────────────── plano de cuidados (BL-21.3) ─────────────────────────

export interface ContextoPlano {
  pacienteNome: (id: string) => string;
  leitoDaInternacao: (internacaoId: string) => { codigo: string; setorId: string } | undefined;
}

/**
 * O plano do plantão: as doses aprazadas dentro do plantão, mais as pendentes de antes (atrasadas),
 * por horário; os itens a aprazar e os "se necessário". Só prescrições ativas.
 */
export function planoDeCuidados(
  prescricoes: readonly Prescricao[],
  agora: Date,
  ctx: ContextoPlano,
  setorId?: string,
): PlanoDeCuidados {
  const plantao = plantaoDe(agora);
  const inicio = new Date(plantao.inicio).getTime();
  const fim = new Date(plantao.fim).getTime();
  const plano: PlanoDeCuidados = { plantao, doses: [], aAprazar: [], seNecessario: [] };
  for (const p of prescricoes) {
    if (!estaAtiva(p, agora)) continue;
    const leito = ctx.leitoDaInternacao(p.internacaoId);
    if (!leito || (setorId && leito.setorId !== setorId)) continue;
    const pacienteNome = ctx.pacienteNome(p.pacienteId);
    for (const item of p.itens) {
      if (item.suspensao) continue;
      const base = {
        prescricaoId: p.id,
        prescricaoVersao: p.versao,
        itemId: item.id,
        pacienteNome,
        leitoCodigo: leito.codigo,
        medicamento: item.medicamentoNome,
        posologia: posologia(item),
      };
      if (item.frequencia.tipo === 'se_necessario') {
        const ultima = item.administracoes.at(-1)?.realizadaEm;
        plano.seNecessario.push({
          ...base,
          condicao: item.frequencia.condicao,
          ...(ultima ? { ultima } : {}),
        });
        continue;
      }
      if (!item.aprazamento) {
        plano.aAprazar.push(base);
        continue;
      }
      for (const horario of item.aprazamento.horarios) {
        const e = estadoDose(item, horario, agora);
        const t = new Date(e.efetivo).getTime();
        const noPlantao = t >= inicio && t < fim;
        const pendenteDeAntes =
          t < inicio && (e.situacao === 'pendente' || e.situacao === 'adiado');
        if (!noPlantao && !pendenteDeAntes) continue;
        plano.doses.push({
          ...base,
          pacienteId: p.pacienteId,
          setorId: leito.setorId,
          horario,
          efetivo: e.efetivo,
          situacao: e.situacao,
          ...(e.atrasoMin ? { atrasoMin: e.atrasoMin } : {}),
          ...(e.registro ? { registro: e.registro } : {}),
        });
      }
    }
  }
  plano.doses.sort(
    (a, b) => a.efetivo.localeCompare(b.efetivo) || a.leitoCodigo.localeCompare(b.leitoCodigo),
  );
  const porLeito = (a: { leitoCodigo: string }, b: { leitoCodigo: string }) =>
    a.leitoCodigo.localeCompare(b.leitoCodigo);
  plano.aAprazar.sort(porLeito);
  plano.seNecessario.sort(porLeito);
  return plano;
}

/** "08:00" de um horário (no fuso). */
export const horaDaDose = (iso: string) => horaDoInstante(iso);
