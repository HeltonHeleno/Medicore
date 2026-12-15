/**
 * Fase 50 (BL-31) — Painel de chamada no modo API. A TV troca o token do link por um cookie
 * (`ligarPainel`); depois lê `GET /painel-chamada` e escuta `GET /painel-chamada/eventos` (só os
 * atendimentos). Sem o canal, consulta a cada 10 s (BL-31.3). Painel revogado: `aoPerder`.
 */
import { criarClientePainelChamada } from '@medicore/dominio/cliente/painel-chamada';
import { PAINEL_INTERVALO_MS } from '@medicore/dominio/config/salas-emergencia';
import { ErroSessao } from '@medicore/dominio/erros';
import type * as L from '../painel-chamada';
import { transporte } from './cliente';
import { baseDaApi } from './rede';

const c = criarClientePainelChamada(transporte);

export const PAINEL_COM_TOKEN = true;
export const ligarPainel: typeof L.ligarPainel = c.ligarPainel;
export const obterPainelChamada: typeof L.obterPainelChamada = c.obterPainelChamada;
export const listarPaineis: typeof L.listarPaineis = c.listarPaineis;
export const criarPainel: typeof L.criarPainel = c.criarPainel;
export const revogarPainel: typeof L.revogarPainel = c.revogarPainel;

/** Só para os testes: troca o `EventSource`. */
export let criarFonte = (url: string): EventSource =>
  new EventSource(url, { withCredentials: true });
export const trocarFonte = (f: typeof criarFonte) => {
  criarFonte = f;
};

export const acompanharPainel: typeof L.acompanharPainel = (aoMudar, aoPerder) => {
  let fonte: EventSource | null = null;
  let parado = false;
  let conectado = false;
  let espera: ReturnType<typeof setTimeout> | undefined;
  // Reserva: sem o canal, consulta a cada 10 s; com ele, a cada minuto (a espera média anda).
  const relogio = setInterval(() => {
    if (!conectado) aoMudar();
  }, PAINEL_INTERVALO_MS);
  const minuto = setInterval(aoMudar, 60_000);

  const conectar = () => {
    if (parado) return;
    try {
      fonte = criarFonte(`${baseDaApi(import.meta.env.VITE_API_URL ?? '')}/painel-chamada/eventos`);
    } catch {
      return;
    }
    fonte.onopen = () => {
      conectado = true;
    };
    fonte.addEventListener('mudanca', aoMudar);
    fonte.addEventListener('recarregar', aoMudar);
    fonte.addEventListener('renovar', () => reconectar(0));
    fonte.addEventListener('sessao', () => {
      parar();
      aoPerder(new ErroSessao());
    });
    fonte.onerror = () => reconectar(PAINEL_INTERVALO_MS);
  };
  const reconectar = (ms: number) => {
    conectado = false;
    fonte?.close();
    fonte = null;
    clearTimeout(espera);
    if (!parado) espera = setTimeout(conectar, ms);
  };
  const parar = () => {
    parado = true;
    conectado = false;
    fonte?.close();
    clearTimeout(espera);
    clearInterval(relogio);
    clearInterval(minuto);
  };
  conectar();
  return parar;
};
