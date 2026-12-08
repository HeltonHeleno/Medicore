/**
 * Fase 38 (BL-50, D43, R-CF1) — Contrato das rotas de parâmetros. A faixa de cada chave é
 * conferida pelo serviço (com `conferirParametros`), que devolve o erro no campo da chave.
 */
import { z } from 'zod';
import { CHAVES_PARAMETRO } from '../config/parametros';

const chave = z.enum(CHAVES_PARAMETRO as [string, ...string[]]);
const inteiro = z.number().int().min(0).max(100_000);

export const parametrosEmVigor = z.object({
  valores: z.record(z.string(), z.number().int()),
  atualizadoEm: z.string().nullable(),
});

export const alteracaoParametros = z
  .object({
    mudancas: z
      .array(z.object({ chave, de: inteiro, para: inteiro }).strict())
      .min(1)
      .max(CHAVES_PARAMETRO.length)
      .refine((l) => new Set(l.map((m) => m.chave)).size === l.length, {
        message: 'chave repetida',
      }),
  })
  .strict();

export const mudancaParametro = z.object({
  id: z.string(),
  chave: z.string(),
  de: z.number().int(),
  para: z.number().int(),
  em: z.string(),
  usuarioNome: z.string(),
});

export const historicoParametros = z.object({ itens: z.array(mudancaParametro) });

export const filtroHistoricoParametros = z.object({ chave: chave.optional() }).strict();
