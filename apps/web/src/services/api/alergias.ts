/**
 * Fase 33 (BL-18) — Modo API: toma o lugar de `services/alergias.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas.
 */

import type * as L from '../alergias';
import { cadastros as c } from './cliente';

export const registrarAlergia: typeof L.registrarAlergia = c.registrarAlergia;
export const inativarAlergia: typeof L.inativarAlergia = c.inativarAlergia;
export const marcarSemAlergias: typeof L.marcarSemAlergias = c.marcarSemAlergias;
export const revisarAlergias: typeof L.revisarAlergias = c.revisarAlergias;
export const pacientesComAlergiasARevisar: typeof L.pacientesComAlergiasARevisar =
  c.pacientesComAlergiasARevisar;
