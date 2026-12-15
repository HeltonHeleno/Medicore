/**
 * Fase 37 (BL-44, D42) — Notificações do sino. São **derivadas** do estado atual (alertas A12,
 * estoque, pedidos de leito, consultas em bloqueio): nada é gravado por notificação; o servidor só
 * guarda quem leu cada uma (pela chave) e as preferências de cada usuário.
 */
import type { PrioridadeAlerta } from './emergencia';

export const GRUPOS_NOTIFICACAO = [
  'emergencia',
  'leitos',
  'pedidos_leito',
  'estoque',
  'agenda',
  // Fase 48 (BL-21.3, A12): doses atrasadas, para a enfermagem.
  'aprazamento',
] as const;
export type GrupoNotificacao = (typeof GRUPOS_NOTIFICACAO)[number];

export interface Notificacao {
  /** Estável enquanto a situação dura (ex.: `estoque-med-1-baixo`): é o que a leitura guarda. */
  chave: string;
  grupo: GrupoNotificacao;
  prioridade: PrioridadeAlerta;
  /** Sem dado clínico nem nome de paciente (37.1.2): só o que leva ao registro. */
  titulo: string;
  local?: string;
  /** Desde quando a situação existe (ISO). */
  desde: string;
  /** Caminho da tela do registro. */
  link: string;
  /** Alta prioridade: não pode ser desligada nas preferências (BL-44.4). */
  obrigatoria: boolean;
}

export interface NotificacaoDoUsuario extends Notificacao {
  lida: boolean;
}

export interface ListaNotificacoes {
  itens: NotificacaoDoUsuario[];
  naoLidas: number;
}

export interface PreferenciasNotificacao {
  /** Grupos desligados pelo usuário (as obrigatórias continuam chegando). */
  desligados: GrupoNotificacao[];
}

/** Marcar como lidas: as chaves abertas, ou todas as que o usuário vê agora. */
export type EntradaLidas = { chaves: string[] } | { todas: true };
