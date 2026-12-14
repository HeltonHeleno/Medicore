/**
 * Fase 25 (25.1.3) — Agenda no servidor (P9–P13, A1/A2, R-C1–R-C9, R-S1–R-S3).
 *
 * Mesmas regras de `apps/web/src/services/consultas.ts`. Duas garantias contra gravações
 * simultâneas: as agendas do médico e do paciente ficam travadas durante a transação (a segunda
 * gravação espera e vê a primeira, recebendo E-04 pela regra), e o `EXCLUDE` do banco continua
 * como última garantia para o médico.
 */
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { alergiasDoPaciente } from '@medicore/dominio/utils/alergias-situacao';
import { nomeDepartamento } from '@medicore/dominio/config/departamentos';
import type { filtrosAgenda } from '@medicore/dominio/contrato/cadastros';
import { LIMITE_AGENDA } from '@medicore/dominio/contrato/cadastros';
import { parametro } from '@medicore/dominio/config/registro-parametros';
import {
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
  type CodigoConflito,
} from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { procedimentoEAutorizacao } from '@medicore/dominio/utils/convenios';
import { tabelaTuss } from '@medicore/dominio/utils/tuss-registro';
import { autoria } from '@medicore/dominio/utils/autor';
import type { DadosAgendamento } from '@medicore/dominio/schemas/consulta';
import type {
  FiltrosContagemAgenda,
  BloqueioAgenda,
  ConfirmacaoConsulta,
  Consulta,
  ConsultaDetalhada,
  EventoConsulta,
  HorarioAgenda,
  Medico,
  Paciente,
  StatusConsulta,
} from '@medicore/dominio/types';
import {
  estaAtrasada,
  gerarHorarios,
  intervaloDe,
  motivoForaDaDisponibilidade,
  podeTransitar,
  proximoDiaLivre,
  sobrepoe,
} from '@medicore/dominio/utils/agenda';
import { estaEmBloqueio, intervalosBloqueados } from '@medicore/dominio/utils/bloqueios';
import { nomeExibicaoMedico, nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { hojeNoFuso, instanteNoFuso, somarDias } from '@medicore/dominio/utils/datas';
import { contarPorDia, type ContagemDia } from '@medicore/dominio/utils/contagem-agenda';
import { encaixeEmBloqueio } from '@medicore/dominio/utils/encaixe';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import {
  and,
  asc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { bloqueiosAgenda, consultas, medicos, pacientes } from '../banco/esquema';
import { registrarAtividade } from './atividades';
import { obterPadroes, todasAsOperadoras } from './convenios';
import { encerrarAtendidos } from './espera';
import {
  atualizarRegistro,
  conferirVersao,
  emTransacao,
  type Executor,
  inserirRegistro,
  lerOuFalhar,
  lerUm,
  momento,
  travar,
} from './comum';

export type FiltrosAgendaApi = z.output<typeof filtrosAgenda>;

const c = t.conflitos;

const fimDe = (consulta: Pick<Consulta, 'inicio' | 'duracaoMin'>) =>
  new Date(intervaloDe(consulta.inicio, consulta.duracaoMin).fim).toISOString();

const conflito = (codigo: CodigoConflito, mensagem: string, campo: string) =>
  new ErroConflito(codigo, mensagem, { campo });

/** Fase 31: o banco guarda `null` para o hospital todo; o `deLinha` tiraria o campo. */
export function deBloqueio(linha: Record<string, unknown>): BloqueioAgenda {
  const b = deLinha<BloqueioAgenda>(bloqueiosAgenda, linha);
  return { ...b, medicoId: b.medicoId ?? null };
}

/** Fase 31: os bloqueios que ainda não terminaram (do médico e do hospital todo), para A19. */
export async function bloqueiosVigentes(
  tx: Executor,
  medicoId?: string,
): Promise<BloqueioAgenda[]> {
  const linhas = await tx
    .select()
    .from(bloqueiosAgenda)
    .where(
      and(
        gt(bloqueiosAgenda.fim, momento()),
        medicoId
          ? or(isNull(bloqueiosAgenda.medicoId), eq(bloqueiosAgenda.medicoId, medicoId))
          : undefined,
      ),
    );
  return linhas.map(deBloqueio);
}

/** Nomes resolvidos, fim, "aguardando registro" (R-C7) e o selo "Em bloqueio" (31.3.2). */
function detalhar(
  consulta: Consulta,
  paciente:
    | Pick<
        Paciente,
        | 'nome'
        | 'nomeSocial'
        | 'alergias'
        | 'alergiasLista'
        | 'semAlergiasConhecidas'
        | 'alergiasRevisadas'
      >
    | undefined,
  medico: Pick<Medico, 'nome' | 'tratamento'> | undefined,
  bloqueios: readonly BloqueioAgenda[],
): ConsultaDetalhada {
  const fim = fimDe(consulta);
  return {
    ...consulta,
    pacienteNome: paciente ? nomeExibicaoPaciente(paciente) : '—',
    ...alergiasDoPaciente(paciente),
    medicoNome: medico ? nomeExibicaoMedico(medico) : '—',
    departamentoNome: nomeDepartamento(consulta.departamentoId),
    fim,
    atrasada: estaAtrasada(consulta.status, fim, agora()),
    emBloqueio: estaEmBloqueio(consulta, bloqueios, agora()),
  };
}

/** Consultas com os nomes do paciente e do médico, numa consulta só. */
export async function buscarDetalhadas(tx: Executor, onde: SQL | undefined, limite?: number) {
  const consulta = tx
    .select({
      c: consultas,
      pNome: pacientes.nome,
      pNomeSocial: pacientes.nomeSocial,
      pAlergias: pacientes.alergias,
      pAlergiasLista: pacientes.alergiasLista,
      pSemAlergias: pacientes.semAlergiasConhecidas,
      pRevisadas: pacientes.alergiasRevisadas,
      mNome: medicos.nome,
      mTratamento: medicos.tratamento,
    })
    .from(consultas)
    .leftJoin(pacientes, eq(pacientes.id, consultas.pacienteId))
    .leftJoin(medicos, eq(medicos.id, consultas.medicoId))
    .where(onde)
    .orderBy(asc(consultas.inicio), asc(consultas.id));
  const linhas = await (limite ? consulta.limit(limite) : consulta);
  const bloqueios = linhas.length > 0 ? await bloqueiosVigentes(tx) : [];
  return linhas.map((l) =>
    detalhar(
      deLinha<Consulta>(consultas, l.c),
      l.pNome
        ? {
            nome: l.pNome,
            nomeSocial: l.pNomeSocial ?? undefined,
            alergias: l.pAlergias ?? undefined,
            alergiasLista: l.pAlergiasLista ?? undefined,
            semAlergiasConhecidas: l.pSemAlergias ?? undefined,
            alergiasRevisadas: l.pRevisadas ?? undefined,
          }
        : undefined,
      l.mNome ? { nome: l.mNome, tratamento: l.mTratamento as Medico['tratamento'] } : undefined,
      bloqueios,
    ),
  );
}

async function detalharUma(tx: Executor, id: string): Promise<ConsultaDetalhada> {
  const [d] = await buscarDetalhadas(tx, eq(consultas.id, id));
  if (!d) throw new ErroNaoEncontrado(t.erros.consultaNaoEncontrada);
  return d;
}

const obterOuFalhar = (tx: Executor, id: string) =>
  lerOuFalhar<Consulta>(tx, consultas, id, t.erros.consultaNaoEncontrada, { bloquear: true });

/** Ocupação (consultas agendadas) de um médico ou paciente, sem a consulta indicada. */
async function ocupacoes(tx: Executor, filtro: SQL, ignorarId?: string) {
  const linhas = await tx
    .select({ inicio: consultas.inicio, duracaoMin: consultas.duracaoMin })
    .from(consultas)
    .where(
      and(
        eq(consultas.status, 'agendada'),
        filtro,
        ignorarId ? ne(consultas.id, ignorarId) : undefined,
      ),
    );
  return linhas.map((l) => intervaloDe(new Date(l.inicio).toISOString(), l.duracaoMin));
}

/** `FOR SHARE`: ninguém inativa o paciente nem o médico até o agendamento terminar. */
async function pacienteAtivo(tx: Executor, id: string): Promise<Paciente> {
  const paciente = await lerUm<Paciente>(tx, pacientes, id, { bloquear: 'compartilhado' });
  if (!paciente) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
  if (!paciente.ativo) throw conflito('paciente_inativo', t.erros.pacienteInativo, 'pacienteId');
  return paciente;
}

async function medicoAtivo(tx: Executor, id: string): Promise<Medico> {
  const medico = await lerUm<Medico>(tx, medicos, id, { bloquear: 'compartilhado' });
  if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
  if (!medico.ativo) throw conflito('medico_inativo', t.erros.medicoInativo, 'medicoId');
  return medico;
}

/**
 * Fase 45 (BL-14.3, BL-14.4): o procedimento (escolhido, de antes ou padrão do tipo) e a
 * autorização que o plano do paciente exige — a regra do domínio, a mesma do navegador.
 */
async function procedimentoDaConsulta(
  tx: Executor,
  paciente: Paciente,
  dados: DadosAgendamento,
  anterior?: Consulta,
): Promise<Pick<Consulta, 'procedimento' | 'autorizacao'>> {
  const r = procedimentoEAutorizacao({
    padroes: await obterPadroes(tx),
    tabela: tabelaTuss().porCodigo,
    operadoras: await todasAsOperadoras(tx),
    convenio: paciente.convenio,
    tipo: dados.tipo,
    escolhido: dados.procedimentoCodigo,
    numero: dados.numeroAutorizacao,
    anterior,
    agora: momento(),
    autor: autoria().autor,
  });
  if (r === 'invalido')
    throw new ErroValidacao({ procedimentoCodigo: tcv.procedimentoDesconhecido });
  return r;
}

/** R-EN2: encaixes do médico no dia (canceladas não contam). */
async function contarEncaixes(
  tx: Executor,
  medicoId: string,
  data: string,
  ignorarId?: string,
): Promise<number> {
  const [linha] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(consultas)
    .where(
      and(
        eq(consultas.medicoId, medicoId),
        isNotNull(consultas.encaixe),
        ne(consultas.status, 'cancelada'),
        gte(consultas.inicio, meiaNoite(data)),
        lt(consultas.inicio, meiaNoite(somarDias(data, 1))),
        ignorarId ? ne(consultas.id, ignorarId) : undefined,
      ),
    );
  return linha?.n ?? 0;
}

/** Fase 44: o encaixe gravado na consulta, e a linha do evento com a justificativa. */
const encaixeDe = (dados: DadosAgendamento) =>
  dados.encaixe && dados.justificativaEncaixe
    ? { justificativa: dados.justificativaEncaixe }
    : undefined;

/** R-C1 a R-C4 e R-C8 (R-C9 já foi validada pelo esquema). Devolve o início em ISO. */
async function validarAgenda(
  tx: Executor,
  dados: DadosAgendamento,
  medico: Medico,
  pacienteId: string,
  ignorarId?: string,
): Promise<string> {
  const inicio = instanteNoFuso(dados.data, dados.hora).toISOString();
  if (
    new Date(inicio).getTime() <
    agora().getTime() - parametro('agenda.toleranciaPassadoMin') * 60000
  ) {
    throw conflito('horario_passado', c.horarioPassado, 'hora');
  }
  if (dados.data > somarDias(hojeNoFuso(), parametro('agenda.antecedenciaMaxDias'))) {
    throw conflito(
      'antecedencia_maxima',
      c.antecedenciaMaxima(parametro('agenda.antecedenciaMaxDias')),
      'data',
    );
  }
  const bloqueios = intervalosBloqueados(await bloqueiosVigentes(tx, medico.id), medico.id);
  const intervalo = intervaloDe(inicio, dados.duracaoMin);
  if (dados.encaixe) {
    // Fase 44: fora da grade e sobre outra consulta pode; num bloqueio, não (R-EN1).
    if (encaixeEmBloqueio(inicio, dados.duracaoMin, bloqueios)) {
      throw conflito('agenda_bloqueada', c.bloqueio, 'hora');
    }
    const limite = parametro('agenda.encaixesPorDia');
    if ((await contarEncaixes(tx, medico.id, dados.data, ignorarId)) >= limite) {
      throw conflito('limite_encaixes', tle.conflitos.limiteEncaixes(limite), 'encaixe');
    }
  } else {
    const fora = motivoForaDaDisponibilidade(
      medico.disponibilidade,
      inicio,
      dados.duracaoMin,
      bloqueios,
    );
    if (fora === 'bloqueio') throw conflito('agenda_bloqueada', c.bloqueio, 'hora');
    if (fora) {
      throw conflito('fora_expediente', fora === 'pausa' ? c.pausa : c.foraExpediente, 'hora');
    }
    // A consulta da grade também não sobrepõe um encaixe (o `EXCLUDE` só olha as da grade).
    const doMedico = await ocupacoes(tx, eq(consultas.medicoId, medico.id), ignorarId);
    if (doMedico.some((o) => sobrepoe(o, intervalo))) {
      throw conflito('medico_ocupado', c.medicoOcupado, 'hora');
    }
  }
  const doPaciente = await ocupacoes(tx, eq(consultas.pacienteId, pacienteId), ignorarId);
  if (doPaciente.some((o) => sobrepoe(o, intervalo))) {
    throw conflito('paciente_ocupado', c.pacienteOcupado, 'hora');
  }
  return inicio;
}

/** R-S1, R-S2 e R-S3 para uma mudança de status. */
function transitar(consulta: Consulta, novo: StatusConsulta) {
  if (podeTransitar(consulta.status, novo, agora(), consulta.inicio)) return;
  const antesDoInicio = consulta.status === 'agendada' && novo !== 'cancelada';
  throw new ErroConflito(
    'transicao_invalida',
    antesDoInicio ? c.antesDoInicio : c.transicaoInvalida,
  );
}

async function registrarStatus(
  tx: Executor,
  id: string,
  novo: 'concluida' | 'faltou',
): Promise<ConsultaDetalhada> {
  const consulta = await obterOuFalhar(tx, id);
  transitar(consulta, novo);
  const evento: EventoConsulta = { tipo: novo, em: momento() };
  await atualizarRegistro(tx, consultas, consulta, {
    status: novo,
    eventos: [...consulta.eventos, evento],
  });
  const detalhada = await detalharUma(tx, id);
  if (novo === 'concluida') {
    await registrarAtividade(
      tx,
      'consulta_concluida',
      t.textosAtividade.consultaConcluida(detalhada.pacienteNome),
      id,
    );
  } else {
    await registrarAtividade(
      tx,
      'consulta_faltou',
      t.textosAtividade.consultaFaltou(detalhada.pacienteNome),
      id,
    );
  }
  return detalhada;
}

// ───────────────────────── leitura ─────────────────────────

const meiaNoite = (dataIso: string) => instanteNoFuso(dataIso, '00:00').toISOString();

/** Agenda: consultas em ordem de início, já detalhadas (no máximo `LIMITE_AGENDA`). */
export function listarConsultas(
  banco: Executor,
  filtros: FiltrosAgendaApi,
): Promise<ConsultaDetalhada[]> {
  const onde = and(
    filtros.data ? gte(consultas.inicio, meiaNoite(filtros.data)) : undefined,
    filtros.data ? lt(consultas.inicio, meiaNoite(somarDias(filtros.data, 1))) : undefined,
    filtros.de ? gte(consultas.inicio, meiaNoite(filtros.de)) : undefined,
    filtros.ate ? lt(consultas.inicio, meiaNoite(somarDias(filtros.ate, 1))) : undefined,
    filtros.medicoId ? eq(consultas.medicoId, filtros.medicoId) : undefined,
    filtros.pacienteId ? eq(consultas.pacienteId, filtros.pacienteId) : undefined,
    filtros.departamentoId ? eq(consultas.departamentoId, filtros.departamentoId) : undefined,
    filtros.status ? eq(consultas.status, filtros.status) : undefined,
    // R-C7: "aguardando registro" = agendada que já terminou.
    filtros.pendentes
      ? and(eq(consultas.status, 'agendada'), lt(consultas.fim, momento()))
      : undefined,
  );
  return buscarDetalhadas(banco, onde, LIMITE_AGENDA);
}

export const obterConsulta = (banco: Executor, id: string) => detalharUma(banco, id);

/**
 * Fase 43 (BL-11.2): consultas por dia para a visão do mês — sem o limite da agenda (lê só o
 * início e a situação) e com a mesma conta do navegador (`contarPorDia`).
 */
export async function contarConsultasPorDia(
  banco: Executor,
  filtros: FiltrosContagemAgenda,
): Promise<ContagemDia[]> {
  const linhas = await banco
    .select({ inicio: consultas.inicio, status: consultas.status })
    .from(consultas)
    .where(
      and(
        gte(consultas.inicio, meiaNoite(filtros.de)),
        lt(consultas.inicio, meiaNoite(somarDias(filtros.ate, 1))),
        filtros.medicoId ? eq(consultas.medicoId, filtros.medicoId) : undefined,
        filtros.departamentoId ? eq(consultas.departamentoId, filtros.departamentoId) : undefined,
      ),
    );
  return contarPorDia(
    linhas.map((l) => ({
      inicio: new Date(l.inicio).toISOString(),
      status: l.status as StatusConsulta,
    })),
    filtros.de,
    filtros.ate,
  );
}

async function calcularHorarios(
  tx: Executor,
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
): Promise<HorarioAgenda[]> {
  const medico = await lerUm<Medico>(tx, medicos, medicoId);
  if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
  return gerarHorarios({
    disponibilidade: medico.disponibilidade,
    data,
    duracaoMin,
    ocupacoesMedico: await ocupacoes(tx, eq(consultas.medicoId, medicoId), ignorarConsultaId),
    ocupacoesPaciente: pacienteId
      ? await ocupacoes(tx, eq(consultas.pacienteId, pacienteId), ignorarConsultaId)
      : undefined,
    bloqueios: intervalosBloqueados(await bloqueiosVigentes(tx, medicoId), medicoId),
    agora: agora(),
  });
}

/** R-C5 / A19: grade do dia (janelas − bloqueios − consultas) com o motivo de cada indisponível. */
export const horariosLivres = (
  banco: Executor,
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
) => calcularHorarios(banco, medicoId, data, duracaoMin, pacienteId, ignorarConsultaId);

/** A5: próximo dia, depois de `data`, com algum horário livre (respeitando R-C8). */
export async function proximoDiaDisponivel(
  banco: Executor,
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
): Promise<string | null> {
  const limite = somarDias(hojeNoFuso(), parametro('agenda.antecedenciaMaxDias'));
  // O `proximoDiaLivre` do domínio é síncrono: carrega a grade de cada dia candidato antes.
  const livres = new Set<string>();
  for (let dia = somarDias(data, 1); dia <= limite; dia = somarDias(dia, 1)) {
    const grade = await calcularHorarios(
      banco,
      medicoId,
      dia,
      duracaoMin,
      pacienteId,
      ignorarConsultaId,
    );
    if (grade.some((h) => h.livre)) {
      livres.add(dia);
      break;
    }
  }
  return proximoDiaLivre(data, (dia) => dia <= limite && livres.has(dia));
}

// ───────────────────────── escrita ─────────────────────────

const chavesAgenda = (medicoId: string, pacienteId: string) => [
  `agenda:medico:${medicoId}`,
  `agenda:paciente:${pacienteId}`,
];

/** P9 */
export function agendarConsulta(banco: Banco, dados: DadosAgendamento): Promise<ConsultaDetalhada> {
  return emTransacao(banco, async (tx) => {
    await travar(tx, ...chavesAgenda(dados.medicoId, dados.pacienteId));
    const paciente = await pacienteAtivo(tx, dados.pacienteId);
    const medico = await medicoAtivo(tx, dados.medicoId);
    const inicio = await validarAgenda(tx, dados, medico, paciente.id);
    const convenio = await procedimentoDaConsulta(tx, paciente, dados);
    const agoraIso = momento();
    const consulta = await inserirRegistro<Consulta>(tx, consultas, {
      ...convenio,
      id: gerarId(),
      criadoEm: agoraIso,
      atualizadoEm: agoraIso,
      versao: 1,
      pacienteId: paciente.id,
      medicoId: medico.id,
      departamentoId: medico.departamentoId,
      inicio,
      fim: fimDe({ inicio, duracaoMin: dados.duracaoMin }),
      duracaoMin: dados.duracaoMin,
      tipo: dados.tipo,
      status: 'agendada',
      motivo: dados.motivo || undefined,
      encaixe: encaixeDe(dados),
      eventos: [
        {
          tipo: 'agendada',
          em: agoraIso,
          ...(dados.encaixe
            ? { detalhe: tle.encaixeJustificado(dados.justificativaEncaixe!) }
            : {}),
        },
      ],
    });
    const detalhada = detalhar(consulta, paciente, medico, await bloqueiosVigentes(tx, medico.id));
    await registrarAtividade(
      tx,
      dados.encaixe ? 'encaixe_agendado' : 'consulta_agendada',
      (dados.encaixe ? tle.atividades.encaixeAgendado : t.textosAtividade.consultaAgendada)(
        detalhada.pacienteNome,
        detalhada.medicoNome,
      ),
      consulta.id,
    );
    // BL-12.4: os pedidos do paciente na lista de espera que esta consulta atende saem.
    await encerrarAtendidos(tx, consulta);
    return detalhada;
  });
}

/** P10 / R-C6: muda data, hora, duração, tipo, motivo e, opcionalmente, o médico. */
export function reagendarConsulta(
  banco: Banco,
  id: string,
  dados: DadosAgendamento,
  versao: number,
): Promise<ConsultaDetalhada> {
  return emTransacao(banco, async (tx) => {
    const previa = await lerOuFalhar<Consulta>(tx, consultas, id, t.erros.consultaNaoEncontrada);
    await travar(tx, ...chavesAgenda(dados.medicoId, previa.pacienteId));
    // Trava o paciente antes da consulta: a mesma ordem da inativação do paciente (sem impasse).
    await lerUm<Paciente>(tx, pacientes, previa.pacienteId, { bloquear: 'compartilhado' });
    const consulta = await obterOuFalhar(tx, id);
    if (consulta.status !== 'agendada') {
      throw new ErroConflito('transicao_invalida', c.transicaoInvalida);
    }
    conferirVersao(consulta, versao);
    const paciente = await pacienteAtivo(tx, consulta.pacienteId);
    const medico = await medicoAtivo(tx, dados.medicoId);
    const inicio = await validarAgenda(tx, dados, medico, consulta.pacienteId, id);
    const convenio = await procedimentoDaConsulta(tx, paciente, dados, consulta);
    const agoraIso = momento();
    const eventos =
      inicio !== consulta.inicio || medico.id !== consulta.medicoId
        ? [
            ...consulta.eventos,
            {
              tipo: 'reagendada' as const,
              em: agoraIso,
              de: consulta.inicio,
              para: inicio,
              ...(dados.encaixe
                ? { detalhe: tle.encaixeJustificado(dados.justificativaEncaixe!) }
                : {}),
            },
          ]
        : consulta.eventos;
    const atualizada = await atualizarRegistro(tx, consultas, consulta, {
      medicoId: medico.id,
      departamentoId: medico.departamentoId,
      inicio,
      fim: fimDe({ inicio, duracaoMin: dados.duracaoMin }),
      duracaoMin: dados.duracaoMin,
      tipo: dados.tipo,
      motivo: dados.motivo,
      encaixe: encaixeDe(dados),
      procedimento: convenio.procedimento,
      autorizacao: convenio.autorizacao,
      eventos,
    });
    const detalhada = detalhar(
      atualizada,
      paciente,
      medico,
      await bloqueiosVigentes(tx, medico.id),
    );
    await registrarAtividade(
      tx,
      'consulta_reagendada',
      t.textosAtividade.consultaReagendada(detalhada.pacienteNome, detalhada.medicoNome),
      id,
    );
    return detalhada;
  });
}

/** P11: motivo já validado pelo esquema de cancelamento (5–300 caracteres). */
export function cancelarConsulta(
  banco: Banco,
  id: string,
  motivo: string,
  versao: number,
): Promise<ConsultaDetalhada> {
  return emTransacao(banco, async (tx) => {
    const consulta = await obterOuFalhar(tx, id);
    transitar(consulta, 'cancelada');
    conferirVersao(consulta, versao);
    await atualizarRegistro(tx, consultas, consulta, {
      status: 'cancelada',
      motivoCancelamento: motivo,
      eventos: [...consulta.eventos, { tipo: 'cancelada', em: momento(), detalhe: motivo }],
    });
    const detalhada = await detalharUma(tx, id);
    await registrarAtividade(
      tx,
      'consulta_cancelada',
      t.textosAtividade.consultaCancelada(detalhada.pacienteNome),
      id,
    );
    return detalhada;
  });
}

/**
 * Fase 46 (BL-15.3): o paciente cancela pelo lembrete. Sem versão (a resposta é do paciente, não
 * de uma tela); a transição continua conferida. O horário liberado vai para a lista de espera
 * como qualquer cancelamento (Fase 44).
 */
export async function cancelarPeloPaciente(
  tx: Executor,
  consulta: Consulta,
  nomePaciente: string,
): Promise<void> {
  transitar(consulta, 'cancelada');
  const motivo = tlb.motivoCancelamento;
  await atualizarRegistro(tx, consultas, consulta, {
    status: 'cancelada',
    motivoCancelamento: motivo,
    eventos: [...consulta.eventos, { tipo: 'cancelada', em: momento(), detalhe: motivo }],
  });
  await registrarAtividade(
    tx,
    'consulta_cancelada',
    tlb.atividades.cancelada(nomePaciente),
    consulta.id,
  );
}

/** Fase 46 (BL-15.3): o paciente confirma pelo lembrete. */
export async function confirmarPeloPaciente(
  tx: Executor,
  consulta: Consulta,
  confirmacao: ConfirmacaoConsulta,
  nomePaciente: string,
): Promise<void> {
  await atualizarRegistro(tx, consultas, consulta, { confirmacao });
  await registrarAtividade(
    tx,
    'consulta_confirmada',
    tlb.atividades.confirmada(nomePaciente),
    consulta.id,
  );
}

/** Fase 45 (BL-14.4): o número da autorização, quando a consulta aguarda. */
export function informarAutorizacao(
  banco: Banco,
  id: string,
  numero: string,
  versao: number,
): Promise<ConsultaDetalhada> {
  return emTransacao(banco, async (tx) => {
    const consulta = await obterOuFalhar(tx, id);
    conferirVersao(consulta, versao);
    if (consulta.status !== 'agendada' || !consulta.autorizacao) {
      throw new ErroConflito('autorizacao_nao_exigida', tcv.conflitos.autorizacaoNaoExigida);
    }
    const { autor: nome } = autoria();
    await atualizarRegistro(tx, consultas, consulta, {
      autorizacao: { ...consulta.autorizacao, numero, informadaEm: momento(), autor: nome },
    });
    const detalhada = await detalharUma(tx, id);
    await registrarAtividade(
      tx,
      'autorizacao_informada',
      tcv.atividades.autorizacaoInformada(detalhada.pacienteNome),
      id,
    );
    return detalhada;
  });
}

/** P12 */
export const concluirConsulta = (banco: Banco, id: string) =>
  emTransacao(banco, (tx) => registrarStatus(tx, id, 'concluida'));

/** P12 */
export const marcarFalta = (banco: Banco, id: string) =>
  emTransacao(banco, (tx) => registrarStatus(tx, id, 'faltou'));

/** P13: registra várias de uma vez; se uma falhar, nenhuma é alterada. */
export function registrarEmLote(
  banco: Banco,
  ids: string[],
  acao: 'concluida' | 'faltou',
): Promise<number> {
  return emTransacao(banco, async (tx) => {
    // Trava as consultas na mesma ordem em todas as transações (sem impasse).
    await tx
      .select({ id: consultas.id })
      .from(consultas)
      .where(inArray(consultas.id, ids))
      .orderBy(asc(consultas.id))
      .for('update');
    for (const id of ids) await registrarStatus(tx, id, acao);
    return ids.length;
  });
}
