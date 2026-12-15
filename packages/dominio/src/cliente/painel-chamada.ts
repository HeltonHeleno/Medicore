/** Fase 50 (BL-31) — Cliente HTTP do painel de chamada (TV) e dos painéis (Administrador). */
import type { DispositivoPainel, PainelChamada } from '../types/painel-chamada';
import { criarChamada, type TransporteApi } from './cadastros';

const enc = encodeURIComponent;

export function criarClientePainelChamada(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  return {
    /** A TV: troca o token do link pelo cookie do painel. */
    ligarPainel: (token: string) =>
      chamar<{ nome: string }>({
        metodo: 'POST',
        caminho: '/painel-chamada/ligar',
        corpo: { token },
      }),
    obterPainelChamada: () => chamar<PainelChamada>({ metodo: 'GET', caminho: '/painel-chamada' }),
    listarPaineis: () =>
      chamar<DispositivoPainel[]>({ metodo: 'GET', caminho: '/paineis-chamada' }),
    criarPainel: (nome: string) =>
      chamar<{ painel: DispositivoPainel; token: string }>({
        metodo: 'POST',
        caminho: '/paineis-chamada',
        corpo: { nome },
      }),
    revogarPainel: (id: string) =>
      chamar<DispositivoPainel>({ metodo: 'POST', caminho: `/paineis-chamada/${enc(id)}/revogar` }),
  };
}
