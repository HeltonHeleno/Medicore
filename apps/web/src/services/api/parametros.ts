/** Fase 38 (BL-50) — Parâmetros no modo API: o servidor confere, grava e guarda o histórico. */
import { criarClienteParametros } from '@medicore/dominio/cliente/parametros';
import { registrarParametros } from '@medicore/dominio/config/parametros';
import type * as L from '../parametros';
import { transporte } from './cliente';

const c = criarClienteParametros(transporte);

/** Os valores em vigor do servidor passam a valer nas telas (textos e avisos antes de gravar). */
const registrar = <T extends { valores: Record<string, number> }>(r: T): T => {
  registrarParametros(r.valores);
  return r;
};

export const carregarParametros: typeof L.carregarParametros = async () => {
  registrar(await c.emVigor());
};
export const obterParametros: typeof L.obterParametros = async () => registrar(await c.emVigor());
export const alterarParametros: typeof L.alterarParametros = async (entrada) =>
  registrar(await c.alterar(entrada));
export const historicoParametros: typeof L.historicoParametros = (chave) => c.historico(chave);
