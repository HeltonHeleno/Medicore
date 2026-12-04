import type { EntidadeBase } from './comuns';

/** Fase 31 (D36, BL-10.2) — Por que a agenda foi bloqueada. */
export const MOTIVOS_BLOQUEIO = ['ferias', 'congresso', 'feriado', 'outro'] as const;
export type MotivoBloqueio = (typeof MOTIVOS_BLOQUEIO)[number];

/**
 * Um período sem atendimento: de um médico ou, com `medicoId` nulo, do hospital todo (feriado).
 * Nada é cancelado por causa dele (R-AG2): as consultas que ele atinge aparecem para reagendar.
 */
export interface BloqueioAgenda extends EntidadeBase {
  /** `null` = todos os médicos. */
  medicoId: string | null;
  /** ISO 8601 (UTC). */
  inicio: string;
  /** ISO 8601 (UTC), exclusivo. */
  fim: string;
  motivo: MotivoBloqueio;
  observacao?: string;
  /** Quem registrou (R-X9). */
  autor: string;
  autorId?: string;
}

/** Bloqueio pronto para exibir. */
export interface BloqueioDetalhado extends BloqueioAgenda {
  /** Nome de exibição do médico; ausente quando é do hospital todo. */
  medicoNome?: string;
  /** Consultas agendadas que caem no período (BL-10.3). */
  consultasAtingidas: number;
}

/** O que a tela envia para bloquear ou encurtar (datas e horas no fuso do hospital). */
export interface EntradaBloqueio {
  medicoId: string | null;
  /** AAAA-MM-DD */
  de: string;
  /** HH:mm; sem ela, desde o começo do dia. */
  horaDe?: string;
  /** AAAA-MM-DD (inclusive, quando sem hora). */
  ate: string;
  /** HH:mm; sem ela, até o fim do dia. */
  horaAte?: string;
  motivo: MotivoBloqueio;
  observacao?: string;
}

/** Resultado de bloquear: o bloqueio e quantas consultas ele atinge (nenhuma é cancelada). */
export interface ResultadoBloqueio {
  bloqueio: BloqueioAgenda;
  consultasAtingidas: number;
}

export interface FiltrosBloqueios {
  medicoId?: string;
  /** Só os que ainda não terminaram. Padrão: verdadeiro. */
  vigentes?: boolean;
}
