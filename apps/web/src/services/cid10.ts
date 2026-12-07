/**
 * Fase 35 (BL-23, D40) — CID-10 no modo navegador: a tabela do DATASUS vem com o app e é
 * carregada sob demanda (166 kB gzip) na primeira busca ou gravação com CID.
 */
import { buscarCid as buscar, resultadoCid, tabelaDoCompacto } from '@medicore/dominio/utils/cid10';
import {
  registrarTabelaCid,
  tabelaCid,
  temTabelaCid,
} from '@medicore/dominio/utils/cid10-registro';
import type { ResultadoCid, VersaoCid } from '@medicore/dominio/types';
import { executar } from './infra';

let carregando: Promise<void> | undefined;

/** Carrega a tabela uma vez (as chamadas ao mesmo tempo esperam a mesma carga). */
export function garantirTabelaCid(): Promise<void> {
  if (temTabelaCid()) return Promise.resolve();
  carregando ??= import('@medicore/dominio/dados/cid10').then(({ CID10_EMBUTIDA }) =>
    registrarTabelaCid(tabelaDoCompacto(CID10_EMBUTIDA)),
  );
  return carregando;
}

/** BL-23.2: até 20 códigos que podem ser escolhidos, por código ou descrição. */
export const buscarCid = async (termo: string): Promise<ResultadoCid[]> => {
  await garantirTabelaCid();
  return executar(() => buscar(tabelaCid(), termo).map(resultadoCid));
};

export const versaoCid = async (): Promise<VersaoCid> => {
  await garantirTabelaCid();
  return executar(() => ({ versao: tabelaCid().versao, codigos: tabelaCid().codigos.length }));
};
