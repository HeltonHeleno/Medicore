/** Fase 37 — Ordem do painel do sino. */
import type { NotificacaoDoUsuario } from '@medicore/dominio/types';

export const MAXIMO_NO_PAINEL = 10;

/** Não lidas primeiro; dentro delas, a ordem do servidor (prioridade, depois a mais recente). */
export const ordenarParaPainel = (itens: readonly NotificacaoDoUsuario[]) => [
  ...itens.filter((n) => !n.lida),
  ...itens.filter((n) => n.lida),
];
