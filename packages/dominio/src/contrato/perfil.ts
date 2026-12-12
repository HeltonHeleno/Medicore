/**
 * Fase 39 (BL-51) — Contrato das rotas de "Meu perfil" (`/perfil`): dados, foto, senha, segundo
 * fator, sessões e preferências. Toda rota é da própria conta (qualquer sessão ativa).
 */
import { z } from 'zod';
import { DENSIDADES, IDIOMAS, PAGINAS_INICIAIS, TEMAS } from '../config/preferencias';
import { t } from '../i18n/pt-BR';
import { tpf } from '../i18n/pt-BR/perfil';
import { PERFIS } from '../permissoes';
import { somenteDigitos, telefoneValido } from '../utils/validacao';

export const preferencias = z
  .object({
    tema: z.enum(TEMAS),
    paginaInicial: z.enum(PAGINAS_INICIAIS),
    densidade: z.enum(DENSIDADES),
    idioma: z.enum(IDIOMAS),
    // Fase 42: pode faltar na entrada (clientes e contas de antes): vale o padrão, desligado.
    somAlertas: z.boolean().default(false),
  })
  .strict();

export const perfilUsuario = z.object({
  id: z.string(),
  nome: z.string(),
  nomeExibicao: z.string().optional(),
  email: z.string(),
  telefone: z.string().optional(),
  fotoEm: z.string().optional(),
  perfis: z.array(z.enum(PERFIS)),
  mfaAtivo: z.boolean(),
  mfaExigido: z.boolean(),
  codigosRestantes: z.number().int(),
  demonstracao: z.boolean(),
  preferencias,
});

/** BL-51.1: em branco apaga (vale o nome do cadastro; sem telefone). */
export const edicaoPerfil = z
  .object({
    nomeExibicao: z
      .string()
      .trim()
      .max(80, t.validacao.maximo(80))
      .refine((s) => s === '' || s.length >= 2, t.validacao.obrigatorio)
      .transform((s) => s || null),
    telefone: z
      .string()
      .transform(somenteDigitos)
      .refine((d) => d === '' || telefoneValido(d), t.validacao.telefoneInvalido)
      .transform((d) => d || null),
  })
  .strict();

/**
 * A foto já recortada pelo navegador (quadrada, pequena). O arquivo escolhido pode ter até 1 MB;
 * o que chega aqui é a versão reduzida, por isso o limite menor.
 */
export const FOTO_MAX_CARACTERES = 300_000;
export const entradaFoto = z
  .object({
    foto: z
      .string()
      .max(FOTO_MAX_CARACTERES, tpf.foto.invalida)
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, tpf.foto.invalida),
  })
  .strict();

const senha = z.string().min(1).max(1024);
export const trocaSenha = z.object({ senhaAtual: senha, senhaNova: senha }).strict();
export const confirmacaoSenha = z.object({ senhaAtual: senha }).strict();
export const codigoMfa = z.object({ codigo: z.string().trim().min(6).max(10) }).strict();

export const configuracaoMfaPerfil = z.object({ segredo: z.string(), qrSvg: z.string() });
export const codigosRecuperacao = z.object({ codigos: z.array(z.string()) });
export const resultadoEncerramento = z.object({ encerradas: z.number().int() });

export const sessaoAberta = z.object({
  id: z.string(),
  dispositivo: z.string(),
  criadaEm: z.string(),
  ultimoUsoEm: z.string(),
  atual: z.boolean(),
});
export const sessoesAbertas = z.object({ itens: z.array(sessaoAberta) });
export const idSessao = z.object({ id: z.string().regex(/^[0-9a-f]{64}$/) });

export type EdicaoPerfil = z.input<typeof edicaoPerfil>;
