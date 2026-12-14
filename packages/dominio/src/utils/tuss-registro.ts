/**
 * Fase 45 (BL-14.3) — A tabela TUSS em uso no processo (navegador ou API), como a CID-10
 * (`cid10-registro`). Sem registro, vale a amostra que vem com o sistema.
 */
import { TUSS_AMOSTRA, VERSAO_TUSS_AMOSTRA } from '../dados/tuss-amostra';
import { montarTabelaTuss, type TabelaTuss } from './tuss';

let atual: TabelaTuss | undefined;

export function registrarTabelaTuss(tabela: TabelaTuss): void {
  atual = tabela;
}

export function tabelaTuss(): TabelaTuss {
  atual ??= montarTabelaTuss(VERSAO_TUSS_AMOSTRA, VERSAO_TUSS_AMOSTRA, TUSS_AMOSTRA);
  return atual;
}
