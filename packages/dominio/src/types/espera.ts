import type { EntidadeBase } from './comuns';

/**
 * Fase 44 (BL-12.2–12.4, D47) — Lista de espera por médico ou por departamento (especialidade).
 * Quando um horário compatível é liberado, a Recepção é avisada e escolhe quem chamar: o sistema
 * nunca agenda sozinho.
 */
export const PRIORIDADES_ESPERA = ['urgente', 'alta', 'normal'] as const;
export type PrioridadeEspera = (typeof PRIORIDADES_ESPERA)[number];

/** Períodos aceitos pelo paciente: manhã (antes das 12:00) e tarde. */
export const PERIODOS_ESPERA = ['manha', 'tarde'] as const;
export type PeriodoEspera = (typeof PERIODOS_ESPERA)[number];

/** BL-12.4: por que o pedido saiu da lista. `agendado` é automático, ao agendar o paciente. */
export const MOTIVOS_SAIDA_ESPERA = ['agendado', 'desistiu', 'outro'] as const;
export type MotivoSaidaEspera = (typeof MOTIVOS_SAIDA_ESPERA)[number];

export interface SaidaEspera {
  motivo: MotivoSaidaEspera;
  /** ISO 8601 (UTC). */
  em: string;
  detalhe?: string;
  /** A consulta agendada (motivo `agendado`). */
  consultaId?: string;
  autor: string;
  autorId?: string;
}

/** Um paciente na lista de espera. */
export interface ItemEspera extends EntidadeBase {
  pacienteId: string;
  /** `null` = qualquer médico do departamento. */
  medicoId: string | null;
  departamentoId: string;
  periodos: PeriodoEspera[];
  prioridade: PrioridadeEspera;
  /** Sem dado clínico (aviso na tela). */
  observacao?: string;
  /** Quem incluiu (R-X9). */
  autor: string;
  autorId?: string;
  /** Ausente enquanto aguarda. */
  saida?: SaidaEspera;
}

/** `vencida`: aguardando há mais que a validade (parâmetro `agenda.esperaValidadeDias`). */
export type SituacaoEspera = 'aguardando' | 'vencida' | 'encerrada';

export interface ItemEsperaDetalhado extends ItemEspera {
  pacienteNome: string;
  medicoNome?: string;
  departamentoNome: string;
  situacao: SituacaoEspera;
  /** AAAA-MM-DD: último dia na lista. */
  venceEm: string;
  diasEsperando: number;
}

/** O que a tela envia para incluir. */
export interface EntradaEspera {
  pacienteId: string;
  /** Vazio ou `null` = qualquer médico do departamento. */
  medicoId?: string | null;
  departamentoId?: string;
  periodos: PeriodoEspera[];
  prioridade: PrioridadeEspera;
  observacao?: string;
}

/** BL-12.4: retirar por pedido (o `agendado` é automático). */
export interface EntradaSaidaEspera {
  motivo: Exclude<MotivoSaidaEspera, 'agendado'>;
  detalhe?: string;
}

export interface FiltrosEspera {
  /** Padrão: `aguardando` (inclui as vencidas, para a Recepção ver e retirar). */
  situacao?: 'aguardando' | 'encerradas' | 'todas';
  medicoId?: string;
  departamentoId?: string;
  pacienteId?: string;
}

/**
 * BL-12.3: um horário que voltou a ficar livre (consulta cancelada ou reagendada para outro
 * horário), ainda no futuro e sem outra consulta do médico nele.
 */
export interface VagaLiberada {
  /** A consulta que liberou o horário. */
  consultaId: string;
  medicoId: string;
  departamentoId: string;
  /** ISO 8601 (UTC). */
  inicio: string;
  duracaoMin: number;
  causa: 'cancelada' | 'reagendada';
  /** Quando foi liberado (ISO 8601). */
  em: string;
}

export interface VagaComSugestoes extends VagaLiberada {
  medicoNome: string;
  /** A25: os primeiros compatíveis, em ordem (prioridade, depois quem espera há mais tempo). */
  sugestoes: ItemEsperaDetalhado[];
  /** Quantos compatíveis ao todo (as sugestões mostram até 3). */
  compativeis: number;
}
