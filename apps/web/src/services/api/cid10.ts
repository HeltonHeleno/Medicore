/**
 * Fase 35 (BL-23) — Modo API: a busca e a versão vêm da API (a tabela fica no banco). As
 * gravações com CID são conferidas no servidor; o navegador não precisa da tabela.
 */
import type * as L from '../cid10';
import { operacoes as c } from './cliente';

export const garantirTabelaCid: typeof L.garantirTabelaCid = () => Promise.resolve();
export const buscarCid: typeof L.buscarCid = c.buscarCid;
export const versaoCid: typeof L.versaoCid = c.versaoCid;
