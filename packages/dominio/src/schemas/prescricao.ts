/**
 * Fase 48 (BL-21, D51) — Esquemas da prescrição (os mesmos na tela e na API).
 */
import { z } from 'zod';
import { t } from '../i18n/pt-BR';
import { INTERVALOS_H, MOTIVOS_NAO_ADMINISTRADO, UNIDADES_DOSE, VIAS } from '../types/prescricao';
import {
  idSelecionado,
  instanteIso,
  justificativa,
  motivo,
  numeroOpcional,
  textoObrigatorio,
  textoOpcional,
} from './comuns';

const v = t.validacao;

/** Até 20 itens por prescrição. */
export const MAX_ITENS_PRESCRICAO = 20;

const frequencia = z.discriminatedUnion(
  'tipo',
  [
    z.object({
      tipo: z.literal('intervalo'),
      horas: z.coerce
        .number({ error: v.selecione })
        .refine((h) => (INTERVALOS_H as readonly number[]).includes(h), v.selecione),
    }),
    z.object({ tipo: z.literal('unica') }),
    z.object({ tipo: z.literal('se_necessario'), condicao: textoObrigatorio(3, 120) }),
  ],
  { error: v.selecione },
);

export const esquemaItemPrescricao = z.object({
  medicamentoId: idSelecionado,
  dose: z.coerce
    .number({ error: v.numeroInvalido })
    .positive(v.numeroInvalido)
    .max(100_000, v.numeroInvalido),
  unidade: z.enum(UNIDADES_DOSE, { error: v.selecione }),
  via: z.enum(VIAS, { error: v.selecione }),
  frequencia,
  duracaoDias: numeroOpcional(1, 90, v.foraDaFaixa(1, 90, 'dias')),
  observacao: textoOpcional(300),
  /** Justificativas dos alertas (alergia, dose máxima), conferidas no servidor. */
  justificativaAlergia: textoOpcional(300),
  justificativaDose: textoOpcional(300),
});

/** BL-21.1 (D51): os itens e, no modo API, a senha e o código do MFA de quem assina. */
export const esquemaPrescricao = z.object({
  internacaoId: idSelecionado,
  /** Sem login (modo navegador): o médico que assina. Com login, vale o médico do usuário. */
  medicoId: z.string().min(1).optional(),
  itens: z
    .array(esquemaItemPrescricao)
    .min(1, v.itensMinimo)
    .max(MAX_ITENS_PRESCRICAO, v.itensMaximo(MAX_ITENS_PRESCRICAO)),
});

export const esquemaAssinatura = z.object({
  senha: z.string().max(200).optional(),
  codigo: z.string().max(20).optional(),
});

export const esquemaSuspensao = z.object({ motivo });

export const esquemaAprazamento = z.object({ inicio: instanteIso });

export const esquemaAjusteAprazamento = z.object({
  de: instanteIso,
  para: instanteIso,
  motivo,
});

export const esquemaAdministracao = z
  .object({
    /** O horário aprazado (ausente no "se necessário"). */
    horario: instanteIso.optional(),
    situacao: z.enum(['administrado', 'nao_administrado', 'adiado']),
    realizadaEm: instanteIso.optional(),
    motivo: z.enum(MOTIVOS_NAO_ADMINISTRADO, { error: v.selecione }).optional(),
    detalhe: textoOpcional(200),
    adiadoPara: instanteIso.optional(),
  })
  .superRefine((d, ctx) => {
    if (d.situacao === 'nao_administrado' && !d.motivo)
      ctx.addIssue({ code: 'custom', path: ['motivo'], message: v.selecione });
    if (d.situacao === 'nao_administrado' && d.motivo === 'outro' && !d.detalhe)
      ctx.addIssue({ code: 'custom', path: ['detalhe'], message: v.obrigatorio });
    if (d.situacao === 'adiado' && !d.adiadoPara)
      ctx.addIssue({ code: 'custom', path: ['adiadoPara'], message: v.instanteInvalido });
  });

/** BL-21.4: a dispensação pela prescrição justifica o que estiver fora dela. */
export const justificativaForaDaPrescricao = justificativa;

export type EntradaItemPrescricao = z.input<typeof esquemaItemPrescricao>;
export type DadosItemPrescricao = z.output<typeof esquemaItemPrescricao>;
export type EntradaPrescricao = z.input<typeof esquemaPrescricao>;
export type DadosPrescricao = z.output<typeof esquemaPrescricao>;
export type EntradaAdministracao = z.input<typeof esquemaAdministracao>;
export type DadosAdministracao = z.output<typeof esquemaAdministracao>;
export type DadosAjusteAprazamento = z.output<typeof esquemaAjusteAprazamento>;
export type DadosAssinatura = z.output<typeof esquemaAssinatura>;

/** O corpo de prescrever/renovar na API: os itens e a assinatura (D51). */
export const esquemaPrescricaoAssinada = esquemaPrescricao.extend({
  assinatura: esquemaAssinatura.optional(),
});

/** D51: o médico que assume (sem login); com login, o do usuário. */
export const esquemaAssumir = z.object({ medicoId: z.string().min(1).optional() });
