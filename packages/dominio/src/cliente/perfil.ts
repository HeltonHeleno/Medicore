/** Fase 39 (BL-51) — Cliente HTTP de "Meu perfil". */
import type { Preferencias } from '../config/preferencias';
import type { EdicaoPerfil } from '../contrato/perfil';
import type { PerfilUsuario, SessaoAberta } from '../types';
import { criarChamada, type TransporteApi } from './cadastros';

export function criarClientePerfil(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  const post = <T>(caminho: string, corpo: unknown = {}) =>
    chamar<T>({ metodo: 'POST', caminho, corpo });
  return {
    obter: () => chamar<PerfilUsuario>({ metodo: 'GET', caminho: '/perfil' }),
    editar: (entrada: EdicaoPerfil) =>
      chamar<PerfilUsuario>({ metodo: 'PUT', caminho: '/perfil', corpo: entrada }),
    trocarFoto: (foto: string) =>
      chamar<PerfilUsuario>({ metodo: 'PUT', caminho: '/perfil/foto', corpo: { foto } }),
    removerFoto: () => chamar<PerfilUsuario>({ metodo: 'DELETE', caminho: '/perfil/foto' }),
    trocarSenha: (senhaAtual: string, senhaNova: string) =>
      post<{ encerradas: number }>('/perfil/senha', { senhaAtual, senhaNova }),
    iniciarMfa: (senhaAtual: string) =>
      post<{ segredo: string; qrSvg: string }>('/perfil/mfa/iniciar', { senhaAtual }),
    concluirMfa: (codigo: string) =>
      post<{ codigos: string[] }>('/perfil/mfa/concluir', { codigo }),
    novosCodigos: (senhaAtual: string) =>
      post<{ codigos: string[] }>('/perfil/mfa/codigos', { senhaAtual }),
    desligarMfa: (senhaAtual: string) =>
      post<PerfilUsuario>('/perfil/mfa/desligar', { senhaAtual }),
    sessoes: () => chamar<{ itens: SessaoAberta[] }>({ metodo: 'GET', caminho: '/perfil/sessoes' }),
    encerrarSessao: async (id: string) => {
      await chamar<unknown>({
        metodo: 'DELETE',
        caminho: `/perfil/sessoes/${encodeURIComponent(id)}`,
      });
    },
    encerrarOutras: () => post<{ encerradas: number }>('/perfil/sessoes/encerrar-outras'),
    salvarPreferencias: (p: Preferencias) =>
      chamar<Preferencias>({ metodo: 'PUT', caminho: '/perfil/preferencias', corpo: p }),
  };
}

export type ClientePerfil = ReturnType<typeof criarClientePerfil>;
