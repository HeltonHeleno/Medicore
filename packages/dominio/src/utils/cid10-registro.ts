/**
 * Fase 35 — A tabela CID-10 em uso no processo (navegador ou API). Os serviços carregam antes
 * (`registrarTabelaCid`) e leem de forma síncrona dentro das transações (`tabelaCid`).
 */
import { tcid } from '../i18n/pt-BR/cid10';
import type { TabelaCid } from './cid10';

let atual: TabelaCid | undefined;

export function registrarTabelaCid(tabela: TabelaCid): void {
  atual = tabela;
}

export const temTabelaCid = (): boolean => atual !== undefined;

export function tabelaCid(): TabelaCid {
  // Os serviços carregam a tabela antes de gravar: chegar aqui sem ela é falha de programa.
  if (!atual) throw new Error(tcid.erros.tabelaIndisponivel);
  return atual;
}
