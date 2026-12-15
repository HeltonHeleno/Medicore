/**
 * Fase 50 (BL-31.2) — Salas e consultórios da emergência para a chamada na TV. Lista fixa por
 * enquanto (cadastrar as salas pela tela é o BL-68); o texto é o que aparece no painel.
 */
export const SALAS_CHAMADA = [
  'Consultório 1',
  'Consultório 2',
  'Consultório 3',
  'Consultório 4',
  'Sala de medicação',
  'Sala de procedimentos',
] as const;
export type SalaChamada = (typeof SALAS_CHAMADA)[number];

/** Quantas chamadas a TV mostra (a mais recente em destaque) e de quantas horas para trás. */
export const PAINEL_CHAMADAS = 5;
export const PAINEL_JANELA_H = 12;
/** Consulta da TV quando o canal de tempo real não está conectado (BL-31.3). */
export const PAINEL_INTERVALO_MS = 10_000;
