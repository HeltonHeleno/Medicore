/**
 * Fase 36 (BL-40, D41) — Relatórios no modo API: gerados no servidor. A exportação vem pronta da
 * API (que a registra na auditoria) e vira um arquivo para baixar.
 */
import { caminhoDaExportacao, criarClienteRelatorios } from '@medicore/dominio/cliente/relatorios';
import { erroDeResposta } from '@medicore/dominio/contrato/erros';
import type * as L from '../relatorios';
import { transporte } from './cliente';
import { baseDaApi } from './rede';

const c = criarClienteRelatorios(transporte);

export const gerarRelatorio: typeof L.gerarRelatorio = c.gerar;

/** `filename="…"` do `Content-Disposition`. */
const nomeDe = (disposicao: string | null) => /filename="([^"]+)"/.exec(disposicao ?? '')?.[1];

export const baixarRelatorio: typeof L.baixarRelatorio = async (tipo, filtros, formato) => {
  const url = `${baseDaApi(import.meta.env.VITE_API_URL ?? '')}${caminhoDaExportacao(tipo, filtros, formato)}`;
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
    nome: nomeDe(resposta.headers.get('Content-Disposition')) ?? `relatorio-${tipo}.${formato}`,
    tipoMime: resposta.headers.get('Content-Type') ?? 'application/octet-stream',
    conteudo: new Uint8Array(await resposta.arrayBuffer()),
    auditado: true,
  };
};
