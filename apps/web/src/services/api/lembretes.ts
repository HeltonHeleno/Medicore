/**
 * Fase 46 — Modo API: toma o lugar de `services/lembretes.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas; os dados vêm da API.
 */
import type * as L from '../lembretes';
import { cadastros as c } from './cliente';

export const listarLembretes: typeof L.listarLembretes = c.listarLembretes;
export const obterLembretePublico: typeof L.obterLembretePublico = c.obterLembretePublico;
export const responderLembrete: typeof L.responderLembrete = c.responderLembrete;
