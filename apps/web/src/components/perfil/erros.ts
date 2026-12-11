/** Fase 39 — Erros dos formulários de "Meu perfil": o erro do campo, ou `null` (vai para o aviso). */
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';

export function errosDosCampos(e: unknown): Record<string, string> | null {
  if (e instanceof ErroValidacao) return e.campos;
  if (e instanceof ErroConflito && e.campo) return { [e.campo]: e.message };
  return null;
}

export const mensagem = (e: unknown, padrao: string) =>
  e instanceof Error && e.message ? e.message : padrao;
