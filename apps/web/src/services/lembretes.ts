/**
 * Fase 46 (BL-15) — Lembretes no modo navegador. Os lembretes são enviados pelo servidor (a rotina
 * e o provedor de mensagens): aqui não há nenhum, e o link do lembrete não funciona. O
 * consentimento de contato (BL-15.1) fica no cadastro do paciente, nos dois modos.
 */
import { ErroNaoEncontrado } from '@medicore/dominio/erros';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import type { Lembrete, LembretePublico } from '@medicore/dominio/types';

export const listarLembretes = async (_consultaId: string): Promise<Lembrete[]> => [];

export const obterLembretePublico = async (_token: string): Promise<LembretePublico> => {
  throw new ErroNaoEncontrado(tlb.publico.indisponivel);
};

export const responderLembrete = async (
  _token: string,
  _acao: 'confirmar' | 'cancelar' | 'sair',
): Promise<LembretePublico> => {
  throw new ErroNaoEncontrado(tlb.publico.indisponivel);
};
