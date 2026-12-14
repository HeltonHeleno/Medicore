import { z } from 'zod';
import { DURACAO_MAX, DURACAO_MIN } from '../config/limites';
import { t } from '../i18n/pt-BR';
import { tcv } from '../i18n/pt-BR/convenios';
import { dataIso, horaHHmm, idSelecionado, textoObrigatorio, textoOpcional } from './comuns';

const v = t.validacao;

import { TIPOS_CONSULTA } from '../types/consulta';

export { TIPOS_CONSULTA };

/** R-C9: duração de 5 a 120 minutos, múltipla de 5. */
export const duracao = z
  .number({ error: v.duracaoInvalida })
  .int(v.duracaoInvalida)
  .min(DURACAO_MIN, v.duracaoInvalida)
  .max(DURACAO_MAX, v.duracaoInvalida)
  .refine((n) => n % 5 === 0, v.duracaoInvalida);

/** Agendar ou reagendar (as regras de agenda R-C1…R-C8 ficam no serviço). */
export const esquemaAgendamento = z
  .object({
    pacienteId: idSelecionado,
    medicoId: idSelecionado,
    data: dataIso,
    hora: z.string({ error: v.horarioObrigatorio }).min(1, v.horarioObrigatorio).pipe(horaHHmm),
    duracaoMin: duracao,
    tipo: z.enum(TIPOS_CONSULTA, { error: v.selecione }),
    motivo: textoOpcional(500),
    /** Fase 44 (BL-12.1): fora da grade, com justificativa (as regras R-EN ficam no serviço). */
    encaixe: z.boolean().optional(),
    justificativaEncaixe: textoOpcional(300),
    /** Fase 45 (BL-14.3, BL-14.4): o serviço confere o código na tabela em vigor. */
    procedimentoCodigo: z
      .string()
      .optional()
      .transform((x) => (x ?? '').replace(/[.\-\s]/g, '') || undefined)
      .refine((x) => x === undefined || /^\d{8}$/.test(x), tcv.procedimentoDesconhecido),
    numeroAutorizacao: textoOpcional(40),
  })
  .superRefine((d, ctx) => {
    if (!d.encaixe) return;
    const n = d.justificativaEncaixe?.length ?? 0;
    if (n < 5) {
      ctx.addIssue({
        code: 'custom',
        message: n === 0 ? v.obrigatorio : v.minimo(5),
        path: ['justificativaEncaixe'],
      });
    }
  });

/** Cancelamento: motivo obrigatório de 5 a 300 caracteres (P11). */
export const esquemaCancelamento = z.object({
  motivo: textoObrigatorio(5, 300),
});

export type EntradaAgendamento = z.input<typeof esquemaAgendamento>;
export type DadosAgendamento = z.output<typeof esquemaAgendamento>;
