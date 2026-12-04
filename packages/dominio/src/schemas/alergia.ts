/**
 * Fase 33 (BL-18, D38) — Esquemas das alergias estruturadas.
 */
import { z } from 'zod';
import { t } from '../i18n/pt-BR';
import { tal } from '../i18n/pt-BR/alergias';
import { GRAVIDADES_ALERGIA, ORIGENS_ALERGIA, TIPOS_ALERGIA } from '../types/paciente';
import { substanciaPorCodigo } from '../utils/alergias';
import { textoObrigatorio, textoOpcional } from './comuns';

const v = t.validacao;

export const esquemaAlergia = z.object({
  substancia: z
    .object({
      codigo: z
        .string()
        .optional()
        .refine((c) => !c || substanciaPorCodigo(c) !== undefined, tal.erros.codigoDesconhecido),
      nome: textoObrigatorio(2, 80),
    })
    .transform((s) => {
      // Com código, o nome é o do catálogo (o que a pessoa vê na busca).
      const c = s.codigo ? substanciaPorCodigo(s.codigo) : undefined;
      return c ? { codigo: c.codigo, nome: c.nomes[0] } : { nome: s.nome };
    }),
  tipo: z.enum(TIPOS_ALERGIA, { error: v.selecione }),
  reacao: textoOpcional(200),
  gravidade: z.enum(GRAVIDADES_ALERGIA, { error: v.selecione }),
  origem: z.enum(ORIGENS_ALERGIA, { error: v.selecione }),
});
export type EntradaAlergia = z.input<typeof esquemaAlergia>;
export type DadosAlergiaValidados = z.output<typeof esquemaAlergia>;

export const esquemaInativarAlergia = z.object({ motivo: textoObrigatorio(5, 200) });
export type EntradaInativarAlergia = z.input<typeof esquemaInativarAlergia>;

/** BL-18.4: os itens confirmados (podem ser nenhum). */
export const esquemaRevisaoAlergias = z.object({ itens: z.array(esquemaAlergia).max(20) });
export type EntradaRevisaoAlergias = z.input<typeof esquemaRevisaoAlergias>;
