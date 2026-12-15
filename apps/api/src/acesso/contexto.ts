/**
 * Fase 28 (BL-02.7, D31) — O usuário da requisição atual, guardado num `AsyncLocalStorage`.
 *
 * Os serviços são os mesmos do navegador e perguntam "quem fez" por `autoria()` do domínio; aqui
 * essa pergunta passa a responder com o usuário da sessão. Fora de uma requisição (rotinas do
 * servidor, semeadura, testes de serviço) continua o autor de demonstração.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { definirFonteDoAutor } from '@medicore/dominio/utils/autor';
import { definirFonteDoContexto } from '../banco/contexto-auditoria';
import type { Sessao } from './servico';

export interface ContextoRequisicao {
  sessao?: Sessao;
  /** Fase 29: de onde veio a requisição (auditoria). */
  ip?: string;
  agente?: string;
  /**
   * Fase 46 (BL-15.3): quem fez, sem sessão — o paciente pelo link ou pela resposta ao lembrete,
   * ou a rotina dos lembretes. Vale para o autor dos registros e para a auditoria.
   */
  autor?: string;
}

const armazenamento = new AsyncLocalStorage<ContextoRequisicao>();

/** Roda `fn` (o resto da requisição) com um contexto próprio. */
export const comContexto = <T>(fn: () => T, inicial: ContextoRequisicao = {}): T =>
  armazenamento.run({ ...inicial }, fn);

export const contextoAtual = (): ContextoRequisicao | undefined => armazenamento.getStore();

export const usuarioAtual = () => armazenamento.getStore()?.sessao?.usuario;

definirFonteDoAutor(() => {
  const u = usuarioAtual();
  if (u) return { usuarioId: u.id, nome: u.nome };
  const autor = armazenamento.getStore()?.autor;
  return autor ? { nome: autor } : undefined;
});

/** Roda `fn` com o autor (sem sessão) no contexto atual, ou num novo fora de uma requisição. */
export function comAutor<T>(autor: string, fn: () => T): T {
  return armazenamento.run({ ...(armazenamento.getStore() ?? {}), autor }, fn);
}

// Fase 29: as transações abertas durante uma requisição gravam quem e de onde (auditoria).
definirFonteDoContexto(() => {
  const c = armazenamento.getStore();
  if (!c) return undefined;
  const u = c.sessao?.usuario;
  return {
    origem: 'api',
    ...(u ? { usuarioId: u.id, usuarioNome: u.nome } : c.autor ? { usuarioNome: c.autor } : {}),
    ...(c.ip ? { ip: c.ip } : {}),
    ...(c.agente ? { agente: c.agente } : {}),
  };
});
