/**
 * Fase 44 — Modo API: toma o lugar de `services/espera.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas; os dados vêm da API.
 */
import type * as L from '../espera';
import { cadastros as c } from './cliente';

export const listarEspera: typeof L.listarEspera = c.listarEspera;
export const obterEspera: typeof L.obterEspera = c.obterEspera;
export const listarVagasLiberadas: typeof L.listarVagasLiberadas = c.listarVagasLiberadas;
export const incluirEspera: typeof L.incluirEspera = c.incluirEspera;
export const retirarEspera: typeof L.retirarEspera = c.retirarEspera;
