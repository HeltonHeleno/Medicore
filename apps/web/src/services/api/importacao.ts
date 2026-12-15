/** Fase 47 (BL-16.2) — Importação no modo API: a pré-visualização e a gravação são do servidor. */
import { criarClienteImportacao } from '@medicore/dominio/cliente/importacao';
import type * as L from '../importacao';
import { transporte } from './cliente';

const c = criarClienteImportacao(transporte);

export const previaImportacao: typeof L.previaImportacao = c.previaImportacao;
export const importarCadastros: typeof L.importarCadastros = c.importarCadastros;
