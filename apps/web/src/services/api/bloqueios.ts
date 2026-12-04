/**
 * Fase 31 — Modo API: toma o lugar de `services/bloqueios.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas; os dados vêm da API.
 */
import type * as L from '../bloqueios';
import { cadastros as c } from './cliente';

export const listarBloqueios: typeof L.listarBloqueios = c.listarBloqueios;
export const obterBloqueio: typeof L.obterBloqueio = c.obterBloqueio;
export const previaBloqueio: typeof L.previaBloqueio = c.previaBloqueio;
export const listarConsultasAtingidas: typeof L.listarConsultasAtingidas =
  c.listarConsultasAtingidas;
export const bloquearAgenda: typeof L.bloquearAgenda = c.bloquearAgenda;
export const editarBloqueio: typeof L.editarBloqueio = c.editarBloqueio;
export const excluirBloqueio: typeof L.excluirBloqueio = c.excluirBloqueio;
