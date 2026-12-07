/** Fase 37 (BL-44) — Cliente HTTP das notificações do sino. */
import type { EntradaLidas, ListaNotificacoes, PreferenciasNotificacao } from '../types';
import { criarChamada, type TransporteApi } from './cadastros';

export function criarClienteNotificacoes(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  return {
    listar: () => chamar<ListaNotificacoes>({ metodo: 'GET', caminho: '/notificacoes' }),
    marcarLidas: (entrada: EntradaLidas) =>
      chamar<ListaNotificacoes>({ metodo: 'POST', caminho: '/notificacoes/lidas', corpo: entrada }),
    preferencias: () =>
      chamar<PreferenciasNotificacao>({ metodo: 'GET', caminho: '/notificacoes/preferencias' }),
    salvarPreferencias: (p: PreferenciasNotificacao) =>
      chamar<PreferenciasNotificacao>({
        metodo: 'PUT',
        caminho: '/notificacoes/preferencias',
        corpo: p,
      }),
  };
}

export type ClienteNotificacoes = ReturnType<typeof criarClienteNotificacoes>;
