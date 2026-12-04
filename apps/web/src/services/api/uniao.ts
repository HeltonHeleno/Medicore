/**
 * Fase 32 (BL-13.4) — Modo API: toma o lugar de `services/uniao.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas; a união roda no servidor.
 */

import type * as L from '../uniao';
import { cadastros as c } from './cliente';

export const previaUniao: typeof L.previaUniao = c.previaUniao;
export const unirPacientes: typeof L.unirPacientes = c.unirPacientes;
