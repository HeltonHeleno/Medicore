/**
 * Fase 42 (BL-06) — Tempo real no modo navegador: não há servidor. As abas já se avisam pelo
 * próprio repositório (evento `storage`, M6), então o estado é sempre "local" e a faixa
 * "Reconectando…" nunca aparece. No modo API, `services/api/tempo-real.ts` toma o lugar deste
 * arquivo (mesmas funções; ver `vite.config.ts`).
 */
export type EstadoTempoReal = 'local' | 'desligado' | 'conectando' | 'conectado' | 'reconectando';

export const estadoTempoReal = (): EstadoTempoReal => 'local';

export const assinarEstadoTempoReal =
  (_aoMudar: (estado: EstadoTempoReal) => void): (() => void) =>
  () => {};
