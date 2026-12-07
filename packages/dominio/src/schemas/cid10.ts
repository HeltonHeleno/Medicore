/**
 * Fase 35 (BL-23.2, D40) — O diagnóstico na entrada das telas: só os códigos. A existência na
 * tabela, a subcategoria, o asterisco e o sexo são conferidos pelo serviço (`resolverDiagnostico`),
 * que tem a tabela; aqui, o formato, o limite e as repetições.
 */
import { z } from 'zod';
import { tcid } from '../i18n/pt-BR/cid10';
import { normalizarCodigoCid } from '../utils/cid10';
import { opcional } from './comuns';

export const MAXIMO_SECUNDARIOS = 5;

/** `j189` → `J18.9`; o que não tem formato de CID dá o erro do campo. */
export const codigoCid = z.string({ error: tcid.erros.invalido }).transform((c, ctx) => {
  const n = normalizarCodigoCid(c);
  if (!n) ctx.addIssue({ code: 'custom', message: tcid.erros.invalido });
  return n ?? c;
});

export const esquemaDiagnostico = z
  .object({
    principal: opcional(codigoCid),
    // As linhas em branco do formulário saem antes de conferir.
    secundarios: z.preprocess(
      (v) => (Array.isArray(v) ? v.filter((c) => typeof c !== 'string' || c.trim()) : v),
      z.array(codigoCid).max(MAXIMO_SECUNDARIOS).default([]),
    ),
  })
  .superRefine((d, ctx) => {
    if (!d.principal && d.secundarios.length > 0)
      ctx.addIssue({ code: 'custom', path: ['principal'], message: tcid.erros.obrigatorio });
    const vistos = new Set(d.principal ? [d.principal] : []);
    d.secundarios.forEach((c, i) => {
      if (vistos.has(c))
        ctx.addIssue({ code: 'custom', path: ['secundarios', i], message: tcid.erros.repetido });
      vistos.add(c);
    });
  });
export type EntradaDiagnosticoValidada = z.input<typeof esquemaDiagnostico>;
export type DadosDiagnostico = z.output<typeof esquemaDiagnostico>;

/** Diagnóstico opcional no formulário (vazio = sem diagnóstico). */
export const diagnosticoOpcional = esquemaDiagnostico.optional();

/** R-CID1: no `superRefine` do formulário que exige o CID principal. */
export function exigirCidPrincipal(
  diagnostico: DadosDiagnostico | undefined,
  ctx: z.RefinementCtx,
): void {
  if (!diagnostico?.principal)
    ctx.addIssue({
      code: 'custom',
      path: ['diagnostico', 'principal'],
      message: tcid.erros.obrigatorio,
    });
}
