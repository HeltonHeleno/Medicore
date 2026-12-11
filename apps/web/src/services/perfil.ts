/**
 * Fase 39 (BL-51) — "Meu perfil" no modo navegador: sem login, só as preferências, guardadas neste
 * navegador. No modo API, `services/api/perfil.ts` (a conta inteira, no servidor).
 */
import { normalizarPreferencias, type Preferencias } from '@medicore/dominio/config/preferencias';
import type { EdicaoPerfil } from '@medicore/dominio/contrato/perfil';
import type { PerfilUsuario, SessaoAberta } from '@medicore/dominio/types';
import { CHAVE_PREFERENCIAS } from '../components/perfil/preferencias-locais';

const semLogin = async (): Promise<never> => {
  throw new Error('Sem login no modo navegador.');
};

export const obterPerfil: () => Promise<PerfilUsuario> = semLogin;
export const editarPerfil: (e: EdicaoPerfil) => Promise<PerfilUsuario> = semLogin;
export const trocarFoto: (foto: string) => Promise<PerfilUsuario> = semLogin;
export const removerFoto: () => Promise<PerfilUsuario> = semLogin;
export const trocarSenha: (atual: string, nova: string) => Promise<{ encerradas: number }> =
  semLogin;
export const iniciarMfa: (senha: string) => Promise<{ segredo: string; qrSvg: string }> = semLogin;
export const concluirMfa: (codigo: string) => Promise<{ codigos: string[] }> = semLogin;
export const novosCodigos: (senha: string) => Promise<{ codigos: string[] }> = semLogin;
export const desligarMfa: (senha: string) => Promise<PerfilUsuario> = semLogin;
export const listarSessoes: () => Promise<{ itens: SessaoAberta[] }> = semLogin;
export const encerrarSessao: (id: string) => Promise<void> = semLogin;
export const encerrarOutrasSessoes: () => Promise<{ encerradas: number }> = semLogin;

/** BL-51.4: as preferências em vigor (neste navegador). */
export async function obterPreferencias(): Promise<Preferencias> {
  try {
    return normalizarPreferencias(JSON.parse(localStorage.getItem(CHAVE_PREFERENCIAS) ?? '{}'));
  } catch {
    return normalizarPreferencias({});
  }
}

export async function salvarPreferencias(p: Preferencias): Promise<Preferencias> {
  const v = normalizarPreferencias(p);
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível: vale só nesta visita */
  }
  return v;
}
