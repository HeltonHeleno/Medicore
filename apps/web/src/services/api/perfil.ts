/**
 * Fase 39 (BL-51) — "Meu perfil" no modo API. O que muda o cabeçalho (nome de exibição, foto,
 * preferências) atualiza a sessão guardada, para a tela mudar sem recarregar.
 */
import { criarClientePerfil } from '@medicore/dominio/cliente/perfil';
import type { PerfilUsuario } from '@medicore/dominio/types';
import type * as L from '../perfil';
import { sessaoAtual, usarSessao } from './acesso';
import { transporte } from './cliente';

const c = criarClientePerfil(transporte);

/** Copia para a sessão o que o cabeçalho mostra. */
function refletir(p: PerfilUsuario): PerfilUsuario {
  const s = sessaoAtual();
  if (s) {
    const { nomeExibicao: _n, fotoEm: _f, ...resto } = s.usuario;
    usarSessao({
      ...s,
      usuario: {
        ...resto,
        ...(p.nomeExibicao ? { nomeExibicao: p.nomeExibicao } : {}),
        ...(p.fotoEm ? { fotoEm: p.fotoEm } : {}),
        preferencias: p.preferencias,
      },
    });
  }
  return p;
}

export const obterPerfil: typeof L.obterPerfil = async () => refletir(await c.obter());
export const editarPerfil: typeof L.editarPerfil = async (e) => refletir(await c.editar(e));
export const trocarFoto: typeof L.trocarFoto = async (f) => refletir(await c.trocarFoto(f));
export const removerFoto: typeof L.removerFoto = async () => refletir(await c.removerFoto());
export const trocarSenha: typeof L.trocarSenha = c.trocarSenha;
export const iniciarMfa: typeof L.iniciarMfa = c.iniciarMfa;
export const concluirMfa: typeof L.concluirMfa = c.concluirMfa;
export const novosCodigos: typeof L.novosCodigos = c.novosCodigos;
export const desligarMfa: typeof L.desligarMfa = async (s) => refletir(await c.desligarMfa(s));
export const listarSessoes: typeof L.listarSessoes = c.sessoes;
export const encerrarSessao: typeof L.encerrarSessao = c.encerrarSessao;
export const encerrarOutrasSessoes: typeof L.encerrarOutrasSessoes = c.encerrarOutras;

export const obterPreferencias: typeof L.obterPreferencias = async () =>
  (await obterPerfil()).preferencias;
export const salvarPreferencias: typeof L.salvarPreferencias = async (p) => {
  const salvas = await c.salvarPreferencias(p);
  const s = sessaoAtual();
  if (s) usarSessao({ ...s, usuario: { ...s.usuario, preferencias: salvas } });
  return salvas;
};
