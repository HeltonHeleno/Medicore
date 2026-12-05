/**
 * Fase 34 (BL-30, D39) — Esquemas da estrutura hospitalar.
 */
import { z } from 'zod';
import { DEPARTAMENTOS } from '../config/departamentos';
import { t } from '../i18n/pt-BR';
import { tes } from '../i18n/pt-BR/estrutura';
import type { PerfilLeito, TipoSetor } from '../types/leito';
import { textoObrigatorio, textoOpcional } from './comuns';

const v = t.validacao;

/**
 * As listas ficam aqui (e não em `types/leito.ts`) para irem no mesmo pacote das telas da
 * estrutura: valores em outro pacote criavam um ciclo e chegavam vazios no build.
 */
export const TIPOS_SETOR = ['internacao', 'observacao'] as const satisfies readonly TipoSetor[];
export const PERFIS_LEITO = ['adulto', 'pediatrico'] as const satisfies readonly PerfilLeito[];

/** Código do leito: maiúsculas, números e hífen (ex.: `ENF-305A`). */
export const codigoLeito = z
  .string({ error: v.obrigatorio })
  .trim()
  .transform((c) => c.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, tes.erros.codigoFormato));

export const esquemaSetor = z.object({
  nome: textoObrigatorio(2, 60),
  tipo: z.enum(TIPOS_SETOR, { error: v.selecione }),
  ordem: z.coerce
    .number({ error: v.obrigatorio })
    .int(v.obrigatorio)
    .min(1, v.obrigatorio)
    .max(99, v.obrigatorio),
  // Os departamentos continuam fixos (`config/departamentos.ts`).
  departamentoId: textoOpcional(60).refine(
    (d) => !d || DEPARTAMENTOS.some((x) => x.id === d),
    v.selecione,
  ),
});
export type EntradaSetor = z.input<typeof esquemaSetor>;
export type DadosSetorValidados = z.output<typeof esquemaSetor>;

const quarto = textoOpcional(20).transform((q) => q?.toUpperCase());

export const esquemaLeitosNovos = z
  .object({
    setorId: z.string({ error: v.selecione }).min(1, v.selecione),
    quarto,
    codigos: z.array(codigoLeito).min(1, v.obrigatorio).max(20),
    perfil: z.enum(PERFIS_LEITO, { error: v.selecione }),
    isolamento: z.boolean().default(false),
  })
  .superRefine((d, ctx) => {
    const vistos = new Set<string>();
    d.codigos.forEach((c, i) => {
      if (vistos.has(c))
        ctx.addIssue({
          code: 'custom',
          path: ['codigos', i],
          message: tes.erros.codigoRepetidoNaLista,
        });
      vistos.add(c);
    });
  });
export type EntradaLeitosNovos = z.input<typeof esquemaLeitosNovos>;
export type DadosLeitosNovosValidados = z.output<typeof esquemaLeitosNovos>;

export const esquemaLeito = z.object({
  codigo: codigoLeito,
  quarto,
  perfil: z.enum(PERFIS_LEITO, { error: v.selecione }),
  isolamento: z.boolean().default(false),
});
export type EntradaLeito = z.input<typeof esquemaLeito>;
export type DadosLeitoValidados = z.output<typeof esquemaLeito>;

/** Desativar setor ou leito (BL-30.3). */
export const esquemaDesativar = z.object({ motivo: textoObrigatorio(5, 200) });
export type EntradaDesativar = z.input<typeof esquemaDesativar>;
