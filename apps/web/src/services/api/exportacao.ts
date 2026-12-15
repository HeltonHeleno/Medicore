/**
 * Fase 47 (BL-16.3) — Exportação das listas no modo API: o arquivo vem pronto do servidor (que
 * registra a exportação na auditoria).
 */
import { caminhoDaExportacaoLista } from '@medicore/dominio/cliente/importacao';
import { erroDeResposta } from '@medicore/dominio/contrato/erros';
import type * as L from '../exportacao';
import { baseDaApi } from './rede';

const nomeDe = (disposicao: string | null) => /filename="([^"]+)"/.exec(disposicao ?? '')?.[1];

export const exportarLista: typeof L.exportarLista = async (lista, filtros) => {
  const url = `${baseDaApi(import.meta.env.VITE_API_URL ?? '')}${caminhoDaExportacaoLista(lista, filtros)}`;
  let resposta: Response;
  try {
    resposta = await fetch(url, { credentials: 'include', cache: 'no-store' });
  } catch {
    throw erroDeResposta(0, null);
  }
  if (!resposta.ok) {
    const corpo: unknown = await resposta.json().catch(() => null);
    throw erroDeResposta(resposta.status, corpo);
  }
  return {
    nome: nomeDe(resposta.headers.get('Content-Disposition')) ?? `${lista}.csv`,
    tipoMime: resposta.headers.get('Content-Type') ?? 'text/csv',
    conteudo: new Uint8Array(await resposta.arrayBuffer()),
    auditado: true,
  };
};
