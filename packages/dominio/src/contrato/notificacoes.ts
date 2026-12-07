/**
 * Fase 37 (BL-44, D42) — Contrato das rotas de notificações: a lista do usuário, marcar como lidas
 * e as preferências.
 */
import { z } from 'zod';
import { GRUPOS_NOTIFICACAO } from '../types/notificacao';

export const grupoNotificacao = z.enum(GRUPOS_NOTIFICACAO);

export const notificacaoDoUsuario = z.object({
  chave: z.string(),
  grupo: grupoNotificacao,
  prioridade: z.enum(['alta', 'media', 'baixa']),
  titulo: z.string(),
  local: z.string().optional(),
  desde: z.string(),
  link: z.string(),
  obrigatoria: z.boolean(),
  lida: z.boolean(),
});

export const listaNotificacoes = z.object({
  itens: z.array(notificacaoDoUsuario),
  naoLidas: z.number().int().min(0),
});

/** Até 200 chaves por pedido (o sino abre uma; "Marcar todas" manda `todas`). */
export const entradaLidas = z.union([
  z.object({ chaves: z.array(z.string().min(1).max(200)).min(1).max(200) }).strict(),
  z.object({ todas: z.literal(true) }).strict(),
]);

/** Resposta (sem transformação: o serializador da API não aceita `transform`). */
export const respostaPreferencias = z.object({ desligados: z.array(grupoNotificacao) });

export const preferenciasNotificacao = z.object({
  desligados: z
    .array(grupoNotificacao)
    .max(GRUPOS_NOTIFICACAO.length)
    .transform((l) => [...new Set(l)]),
});
