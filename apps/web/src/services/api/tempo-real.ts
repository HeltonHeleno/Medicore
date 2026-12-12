/**
 * Fase 42 (BL-06.2, BL-06.4, D45) — O canal de tempo real no navegador (modo API).
 *
 * - Abre `GET /api/v1/eventos` (SSE, mesmo endereço do app: o cookie da sessão vai junto) quando a
 *   primeira tela assina o repositório, e fecha quando a última sai.
 * - Cada `mudanca` avisa a coleção; `recarregar` avisa todas (eventos podem ter se perdido).
 * - Reconexão **por conta própria** (não a automática do `EventSource`), para a espera crescer:
 *   1 s, 2 s, 4 s… até 30 s. Ao reconectar, pede o que perdeu (`?desde=<último>`); a API manda os
 *   eventos ou `recarregar`.
 * - `renovar` (a API fecha a conexão a cada 4 min, limite dos proxies): reconecta na hora.
 * - `sessao` (a sessão terminou): fecha e avisa as telas; a próxima leitura recebe 401 e mostra o
 *   "Sua sessão terminou" (E-19). Volta a ligar quando a sessão voltar.
 * - Estado para a faixa "Reconectando…": só depois de 10 s sem conexão (quedas curtas não piscam).
 */
import { baseDaApi } from './rede';
import { assinarSessao, sessaoAtual, sessaoTerminou } from './acesso';
import type * as L from '../tempo-real';

export type EstadoTempoReal = L.EstadoTempoReal;

/** O que o canal precisa do `EventSource` (os testes passam um falso). */
export interface FonteDeEventos {
  readonly readyState: number;
  onopen: ((e: Event) => void) | null;
  onerror: ((e: Event) => void) | null;
  addEventListener(tipo: string, f: (e: MessageEvent<string>) => void): void;
  close(): void;
}

export const AVISO_RECONECTANDO_MS = 10_000;
const ESPERA_INICIAL_MS = 1_000;
const ESPERA_MAXIMA_MS = 30_000;

type AoMudar = (colecoes: ReadonlySet<string> | 'todas') => void;

let criarFonte = (url: string): FonteDeEventos => new EventSource(url);
let fonte: FonteDeEventos | null = null;
let aoMudar: AoMudar | null = null;
let ultimoId: string | null = null;
let espera = ESPERA_INICIAL_MS;
let religar: ReturnType<typeof setTimeout> | undefined;
let aviso: ReturnType<typeof setTimeout> | undefined;
let estado: EstadoTempoReal = 'desligado';
let pararSessao: (() => void) | null = null;
const ouvintesEstado = new Set<(e: EstadoTempoReal) => void>();

function mudarEstado(novo: EstadoTempoReal) {
  if (novo === estado) return;
  estado = novo;
  for (const f of ouvintesEstado) f(novo);
}

export const estadoTempoReal: typeof L.estadoTempoReal = () => estado;

export const assinarEstadoTempoReal: typeof L.assinarEstadoTempoReal = (f) => {
  ouvintesEstado.add(f);
  return () => void ouvintesEstado.delete(f);
};

const podeLigar = () => sessaoAtual()?.etapa === 'ativa' && !sessaoTerminou();

/** Sem conexão por mais de 10 s: a faixa aparece (a reserva de 30 s já está valendo). */
function armarAviso() {
  aviso ??= setTimeout(() => {
    aviso = undefined;
    if (estado !== 'conectado' && aoMudar && podeLigar()) mudarEstado('reconectando');
  }, AVISO_RECONECTANDO_MS);
}

function abrir() {
  clearTimeout(religar);
  religar = undefined;
  if (!aoMudar || fonte || !podeLigar()) return;
  if (estado !== 'reconectando') mudarEstado('conectando');
  armarAviso();
  const url = `${baseDaApi(import.meta.env.VITE_API_URL ?? '')}/eventos${
    ultimoId ? `?desde=${encodeURIComponent(ultimoId)}` : ''
  }`;
  const f = criarFonte(url);
  fonte = f;
  f.onopen = () => {
    if (fonte !== f) return;
    espera = ESPERA_INICIAL_MS;
    clearTimeout(aviso);
    aviso = undefined;
    mudarEstado('conectado');
  };
  f.onerror = () => {
    if (fonte !== f) return;
    // Sem a reconexão automática: a espera cresce a cada falha seguida.
    fechar();
    if (estado === 'conectado') mudarEstado('conectando');
    armarAviso();
    agendar(espera);
    espera = Math.min(espera * 2, ESPERA_MAXIMA_MS);
  };
  const anotar = (e: MessageEvent<string>) => {
    if (e.lastEventId) ultimoId = e.lastEventId;
  };
  f.addEventListener('mudanca', (e) => {
    if (fonte !== f) return;
    anotar(e);
    try {
      const { colecao } = JSON.parse(e.data) as { colecao?: string };
      if (colecao) aoMudar?.(new Set([colecao]));
    } catch {
      /* evento estranho: ignorado */
    }
  });
  f.addEventListener('recarregar', (e) => {
    if (fonte !== f) return;
    anotar(e);
    aoMudar?.('todas');
  });
  f.addEventListener('renovar', () => {
    if (fonte !== f) return;
    fechar();
    abrir();
  });
  f.addEventListener('sessao', () => {
    if (fonte !== f) return;
    fechar();
    mudarEstado('desligado');
    // As telas releem e recebem 401: o diálogo do login aparece (E-19).
    aoMudar?.('todas');
  });
}

function fechar() {
  fonte?.close();
  fonte = null;
}

function agendar(ms: number) {
  clearTimeout(religar);
  religar = setTimeout(abrir, ms);
}

/** Liga o canal (a primeira tela assinou o repositório). */
export function ligarTempoReal(fn: AoMudar): void {
  aoMudar = fn;
  pararSessao ??= assinarSessao(() => {
    // Entrou de novo, ou a sessão terminou: liga ou desliga junto.
    if (podeLigar()) {
      if (!fonte) {
        espera = ESPERA_INICIAL_MS;
        abrir();
      }
    } else {
      fechar();
      mudarEstado('desligado');
    }
  });
  abrir();
}

/** Desliga o canal (nenhuma tela assinando). */
export function desligarTempoReal(): void {
  aoMudar = null;
  fechar();
  clearTimeout(religar);
  clearTimeout(aviso);
  religar = undefined;
  aviso = undefined;
  pararSessao?.();
  pararSessao = null;
  mudarEstado('desligado');
}

/** Só para os testes: troca o `EventSource` e volta ao estado inicial. */
export function _configurarTempoReal(fabrica?: (url: string) => FonteDeEventos): void {
  desligarTempoReal();
  if (fabrica) criarFonte = fabrica;
  ultimoId = null;
  espera = ESPERA_INICIAL_MS;
}
