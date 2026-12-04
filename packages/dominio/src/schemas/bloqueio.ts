/**
 * Fase 31 (BL-10.2) — Formulário "Bloquear agenda": período (datas, com hora opcional), escopo
 * (um médico ou o hospital todo) e motivo. "Fim depois de agora" depende do relógio e é conferido
 * no serviço (E-01).
 */
import { z } from 'zod';
import { BLOQUEIO_MAX_DIAS } from '../config/limites';
import { t } from '../i18n/pt-BR';
import { MOTIVOS_BLOQUEIO } from '../types/bloqueio';
import { periodoDoBloqueio } from '../utils/bloqueios';
import { dataIso, horaHHmm, opcional, textoOpcional } from './comuns';

const v = t.validacao;

export const esquemaBloqueio = z
  .object({
    /** Vazio = o hospital todo. */
    medicoId: z.preprocess((x) => (x === '' || x === undefined ? null : x), z.string().nullable()),
    de: dataIso,
    horaDe: opcional(horaHHmm),
    ate: dataIso,
    horaAte: opcional(horaHHmm),
    motivo: z.enum(MOTIVOS_BLOQUEIO, { error: v.selecione }),
    observacao: textoOpcional(300),
  })
  .superRefine((b, ctx) => {
    const { inicio, fim } = periodoDoBloqueio(b);
    const ms = new Date(fim).getTime() - new Date(inicio).getTime();
    if (ms <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: v.bloqueioFimAntesInicio,
        path: [b.horaAte ? 'horaAte' : 'ate'],
      });
    } else if (ms > BLOQUEIO_MAX_DIAS * 86400000) {
      ctx.addIssue({ code: 'custom', message: v.bloqueioLongo(BLOQUEIO_MAX_DIAS), path: ['ate'] });
    }
  });

export type EntradaFormBloqueio = z.input<typeof esquemaBloqueio>;
export type DadosBloqueio = z.output<typeof esquemaBloqueio>;
