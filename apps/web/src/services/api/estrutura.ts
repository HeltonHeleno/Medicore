/**
 * Fase 34 (BL-30) — Modo API: toma o lugar de `services/estrutura.ts` quando o app é construído
 * com `VITE_API_URL`. Mesmas funções e assinaturas.
 */

import type * as L from '../estrutura';
import { operacoes as c } from './cliente';

export const listarSetores: typeof L.listarSetores = c.listarSetores;
export const obterEstrutura: typeof L.obterEstrutura = c.obterEstrutura;
export const criarSetor: typeof L.criarSetor = c.criarSetor;
export const editarSetor: typeof L.editarSetor = c.editarSetor;
export const desativarSetor: typeof L.desativarSetor = c.desativarSetor;
export const reativarSetor: typeof L.reativarSetor = c.reativarSetor;
export const criarLeitos: typeof L.criarLeitos = c.criarLeitos;
export const editarLeito: typeof L.editarLeito = c.editarLeito;
export const desativarLeito: typeof L.desativarLeito = c.desativarLeito;
export const reativarLeito: typeof L.reativarLeito = c.reativarLeito;
