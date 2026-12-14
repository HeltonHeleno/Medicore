import type { ConfirmacaoConsulta } from './lembrete';
import type { EntidadeBase } from './comuns';

/** Situação de uma consulta. */
export type StatusConsulta = 'agendada' | 'concluida' | 'cancelada' | 'faltou';

export const TIPOS_CONSULTA = ['primeira_vez', 'retorno', 'exame', 'teleconsulta'] as const;
export type TipoConsulta = (typeof TIPOS_CONSULTA)[number];

export type TipoEventoConsulta = 'agendada' | 'reagendada' | 'concluida' | 'faltou' | 'cancelada';

/** Histórico imutável da consulta (M8). */
export interface EventoConsulta {
  tipo: TipoEventoConsulta;
  /** ISO 8601 (UTC). */
  em: string;
  detalhe?: string;
  /** Reagendamento: início anterior. */
  de?: string;
  /** Reagendamento: novo início. */
  para?: string;
}

export interface Consulta extends EntidadeBase {
  pacienteId: string;
  medicoId: string;
  /** Copiado do médico no agendamento. */
  departamentoId: string;
  /** ISO 8601 (UTC). */
  inicio: string;
  duracaoMin: number;
  tipo: TipoConsulta;
  status: StatusConsulta;
  motivo?: string;
  motivoCancelamento?: string;
  /**
   * Fase 44 (BL-12.1, D47): consulta marcada fora da grade, com a justificativa. Pode sobrepor
   * outra consulta do médico e ficar fora do expediente, nunca num bloqueio (R-EN1).
   */
  encaixe?: EncaixeConsulta;
  /** Fase 45 (BL-14.3): o procedimento (TUSS), com a descrição da época. */
  procedimento?: ProcedimentoConsulta;
  /**
   * Fase 45 (BL-14.4): presente só quando o plano do paciente exige autorização prévia para o
   * procedimento (regra conferida ao agendar). Sem `numero`, a consulta aguarda a autorização.
   */
  autorizacao?: AutorizacaoConsulta;
  /** Fase 46 (BL-15.3): confirmada pelo paciente, pelo lembrete. */
  confirmacao?: ConfirmacaoConsulta;
  eventos: EventoConsulta[];
}

export interface ProcedimentoConsulta {
  codigo: string;
  descricao: string;
}

export interface AutorizacaoConsulta {
  /** A operadora e o plano que exigiram (o paciente pode trocar de plano depois). */
  operadoraId: string;
  planoId: string;
  numero?: string;
  informadaEm?: string;
  autor?: string;
}

/** Fase 44 (BL-12.1): por que a consulta entrou fora da grade. */
export interface EncaixeConsulta {
  justificativa: string;
}

/** Consulta pronta para exibir: com nomes resolvidos e campos calculados. */
export interface ConsultaDetalhada extends Consulta {
  /** Já considera o nome social (R-P6). */
  pacienteNome: string;
  pacienteAlergias?: string;
  /** Fase 33 (R-AL2): "sem alergias conhecidas" registrado (≠ não informadas). */
  pacienteSemAlergias?: boolean;
  medicoNome: string;
  departamentoNome: string;
  /** ISO 8601 (UTC). */
  fim: string;
  /** Agendada e já terminou sem registro (R-C7). */
  atrasada: boolean;
  /** Fase 31 (BL-10.3): agendada e dentro de um bloqueio da agenda; precisa ser reagendada. */
  emBloqueio?: boolean;
}

/** Dados que a tela envia para agendar ou reagendar. */
export interface EntradaConsulta {
  pacienteId: string;
  medicoId: string;
  /** AAAA-MM-DD no fuso do hospital. */
  data: string;
  /** HH:mm no fuso do hospital. */
  hora: string;
  duracaoMin: number;
  tipo: TipoConsulta;
  motivo?: string;
  /** Fase 44 (BL-12.1): agendar como encaixe (fora da grade). */
  encaixe?: boolean;
  justificativaEncaixe?: string;
  /** Fase 45 (BL-14.3): código TUSS; sem ele, o padrão do tipo de consulta. */
  procedimentoCodigo?: string;
  /** Fase 45 (BL-14.4): número da autorização, quando o plano exige. */
  numeroAutorizacao?: string;
}

export interface FiltrosAgenda {
  /** AAAA-MM-DD; se informado, só esse dia. */
  data?: string;
  /** Intervalo [de, ate] em AAAA-MM-DD. */
  de?: string;
  ate?: string;
  medicoId?: string;
  pacienteId?: string;
  departamentoId?: string;
  status?: StatusConsulta;
  /** Só consultas aguardando registro (R-C7), de qualquer dia. */
  pendentes?: boolean;
}

/** Fase 43 (BL-11.2): filtros da contagem por dia (visão do mês). */
export interface FiltrosContagemAgenda {
  /** AAAA-MM-DD; o período tem até 42 dias. */
  de: string;
  ate: string;
  medicoId?: string;
  departamentoId?: string;
}

/** Motivo pelo qual um horário não está livre (A1). */
export type MotivoHorarioIndisponivel =
  | 'passado'
  | 'pausa'
  | 'medico_ocupado'
  | 'paciente_ocupado'
  | 'fora_expediente'
  /** Fase 31: o horário cai num bloqueio da agenda (A19). */
  | 'bloqueio';

export interface HorarioAgenda {
  /** HH:mm */
  hora: string;
  /** ISO 8601 (UTC). */
  inicio: string;
  livre: boolean;
  motivo?: MotivoHorarioIndisponivel;
}
