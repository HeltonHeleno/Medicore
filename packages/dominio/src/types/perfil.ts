/** Fase 39 (BL-51) — "Meu perfil": o que a API devolve. */
import type { Preferencias } from '../config/preferencias';
import type { Perfil } from '../permissoes';

export interface PerfilUsuario {
  id: string;
  /** O nome do cadastro (só o Administrador muda). */
  nome: string;
  /** Como o usuário quer aparecer no cabeçalho e nos registros novos. */
  nomeExibicao?: string;
  /** Só o Administrador muda (é o login). */
  email: string;
  telefone?: string;
  /** Quando a foto foi trocada (a versão do endereço da imagem); sem foto, ausente. */
  fotoEm?: string;
  perfis: Perfil[];
  mfaAtivo: boolean;
  /** R-AU2: o perfil exige o segundo fator (não pode ser desligado). */
  mfaExigido: boolean;
  /** Códigos de recuperação ainda não usados. */
  codigosRestantes: number;
  /** Conta de demonstração: sem senha nem MFA para trocar. */
  demonstracao: boolean;
  preferencias: Preferencias;
}

/** BL-51.3: uma sessão aberta da conta. */
export interface SessaoAberta {
  id: string;
  dispositivo: string;
  criadaEm: string;
  ultimoUsoEm: string;
  /** A sessão deste navegador (não se encerra pela lista: use "Sair"). */
  atual: boolean;
}
