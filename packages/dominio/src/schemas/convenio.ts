/**
 * Fase 45 (BL-14) — Operadora, plano, autorização e procedimentos padrão. O que depende dos dados
 * (registro único, plano repetido, códigos na tabela em vigor) fica no serviço.
 */
import { z } from 'zod';
import { t } from '../i18n/pt-BR';
import { tcv } from '../i18n/pt-BR/convenios';
import { TIPOS_CONSULTA } from '../types/consulta';
import { codigosMalFormados, lerCodigos, normalizarRegistroAns } from '../utils/convenios';
import { textoObrigatorio } from './comuns';

export const esquemaOperadora = z.object({
  nome: textoObrigatorio(2, 80),
  registroAns: z
    .string({ error: t.validacao.obrigatorio })
    .transform(normalizarRegistroAns)
    .refine((r) => /^\d{6}$/.test(r), tcv.registroAnsInvalido),
});
export type DadosOperadora = z.output<typeof esquemaOperadora>;

export const esquemaPlano = z.object({
  nome: textoObrigatorio(2, 60),
  exigemAutorizacao: z
    .string()
    .optional()
    .transform((x) => lerCodigos(x ?? ''))
    .superRefine((codigos, ctx) => {
      const ruins = codigosMalFormados(codigos);
      if (ruins.length > 0) {
        ctx.addIssue({
          code: 'custom',
          message: tcv.conflitos.codigosMalFormados(ruins.join(', ')),
        });
      }
    }),
  ativo: z.boolean().optional(),
});
export type DadosPlano = z.output<typeof esquemaPlano>;

export const esquemaAutorizacao = z.object({ numero: textoObrigatorio(3, 40) });
export type DadosAutorizacao = z.output<typeof esquemaAutorizacao>;

const codigoOuNulo = z
  .string()
  .nullable()
  .transform((x) => (x ?? '').replace(/[.\-\s]/g, '') || null)
  .refine((x) => x === null || /^\d{8}$/.test(x), tcv.procedimentoDesconhecido);

export const esquemaPadroes = z.object(
  Object.fromEntries(TIPOS_CONSULTA.map((tipo) => [tipo, codigoOuNulo])) as Record<
    (typeof TIPOS_CONSULTA)[number],
    typeof codigoOuNulo
  >,
);
export type DadosPadroes = z.output<typeof esquemaPadroes>;
