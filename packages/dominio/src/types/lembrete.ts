import type { EntidadeBase } from './comuns';

/**
 * Fase 46 (BL-15, D49) — Lembretes de consulta por WhatsApp, SMS ou e-mail, só com o
 * consentimento de contato do paciente (R-LB1) e dentro do horário permitido (R-LB2).
 */
export const CANAIS_LEMBRETE = ['whatsapp', 'sms', 'email'] as const;
export type CanalLembrete = (typeof CANAIS_LEMBRETE)[number];

/**
 * - `pendente`: na fila (primeira vez ou nova tentativa);
 * - `enviando`: uma instância da API pegou para enviar;
 * - `enviado` → `entregue` → `lido`: o que o provedor informa (só avança);
 * - `falhou`: esgotou as tentativas ou o provedor não entregou (vira aviso para ligar);
 * - `cancelado`: a consulta mudou (reagendada, cancelada, concluída) antes do envio.
 */
export const SITUACOES_LEMBRETE = [
  'pendente',
  'enviando',
  'enviado',
  'entregue',
  'lido',
  'falhou',
  'cancelado',
] as const;
export type SituacaoLembrete = (typeof SITUACOES_LEMBRETE)[number];

/** BL-15.3: o que o paciente respondeu (por mensagem ou pelo link). */
export const RESPOSTAS_LEMBRETE = ['confirmou', 'cancelou', 'sair'] as const;
export type RespostaLembrete = (typeof RESPOSTAS_LEMBRETE)[number];

/** R-LB1: os canais que o paciente aceitou, com quando e quem registrou. Lista vazia = revogado. */
export interface ConsentimentoContato {
  canais: CanalLembrete[];
  /** ISO 8601 (UTC). */
  em: string;
  autor: string;
  autorId?: string;
}

export interface Lembrete extends EntidadeBase {
  consultaId: string;
  pacienteId: string;
  canal: CanalLembrete;
  /** Horas antes da consulta (48 ou 24). */
  antecedenciaHoras: number;
  /** O início da consulta quando o lembrete nasceu (reagendada: nasce outro). */
  inicioConsulta: string;
  situacao: SituacaoLembrete;
  tentativas: number;
  /** Quando tentar de novo (`pendente`). */
  proximaTentativa?: string;
  enviadoEm?: string;
  /** Quando a situação mudou pela última vez (o que o provedor informou). */
  situacaoEm?: string;
  /** Código do provedor (para ligar o retorno). */
  idProvedor?: string;
  /** Motivo da falha, sem dado pessoal. */
  erro?: string;
  resposta?: { tipo: RespostaLembrete; em: string; origem: 'mensagem' | 'link' };
}

/** BL-15.3: a consulta confirmada pelo paciente. */
export interface ConfirmacaoConsulta {
  em: string;
  origem: 'mensagem' | 'link';
  canal: CanalLembrete;
}

/** O que a página pública do link mostra (sem nome do paciente, sem motivo). */
export interface LembretePublico {
  medicoNome: string;
  inicio: string;
  situacaoConsulta: 'agendada' | 'confirmada' | 'encerrada';
  resposta?: RespostaLembrete;
}
