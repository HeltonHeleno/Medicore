/**
 * Fase 45 — Modo API: toma o lugar de `services/convenios.ts` quando o app é construído com
 * `VITE_API_URL`. Mesmas funções e assinaturas; os dados vêm da API.
 */
import type * as L from '../convenios';
import { cadastros as c } from './cliente';

export const listarOperadoras: typeof L.listarOperadoras = c.listarOperadoras;
export const obterOperadora: typeof L.obterOperadora = c.obterOperadora;
export const criarOperadora: typeof L.criarOperadora = c.criarOperadora;
export const editarOperadora: typeof L.editarOperadora = c.editarOperadora;
export const desativarOperadora: typeof L.desativarOperadora = c.desativarOperadora;
export const reativarOperadora: typeof L.reativarOperadora = c.reativarOperadora;
export const salvarPlano: typeof L.salvarPlano = c.salvarPlano;
export const buscarProcedimentos: typeof L.buscarProcedimentos = c.buscarProcedimentos;
export const versaoTuss: typeof L.versaoTuss = c.versaoTuss;
export const obterPadroes: typeof L.obterPadroes = c.obterPadroes;
export const salvarPadroes: typeof L.salvarPadroes = c.salvarPadroes;
export const informarAutorizacao: typeof L.informarAutorizacao = c.informarAutorizacao;
