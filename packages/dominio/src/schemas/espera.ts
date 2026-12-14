/**
 * Fase 44 (BL-12.2, BL-12.4) — Incluir na lista de espera e retirar dela. As regras que dependem
 * dos dados (paciente e médico ativos, sem pedido repetido, R-LE1) ficam no serviço.
 */
import { z } from 'zod';
import { t } from '../i18n/pt-BR';
import { tle } from '../i18n/pt-BR/espera';
import { PERIODOS_ESPERA, PRIORIDADES_ESPERA } from '../types/espera';
import { idSelecionado, textoOpcional } from './comuns';

const v = t.validacao;

export const esquemaEspera = z
  .object({
    pacienteId: idSelecionado,
    /** Vazio = qualquer médico do departamento. */
    medicoId: z.preprocess((x) => (x === '' || x === undefined ? null : x), z.string().nullable()),
    departamentoId: textoOpcional(60),
    periodos: z
      .array(z.enum(PERIODOS_ESPERA), { error: v.selecione })
      .min(1, v.selecione)
      .transform((lista) => PERIODOS_ESPERA.filter((p) => lista.includes(p))),
    prioridade: z.enum(PRIORIDADES_ESPERA, { error: v.selecione }),
    observacao: textoOpcional(300),
  })
  .superRefine((d, ctx) => {
    if (d.medicoId === null && !d.departamentoId) {
      ctx.addIssue({ code: 'custom', message: v.selecione, path: ['departamentoId'] });
    }
  });

export type EntradaFormEspera = z.input<typeof esquemaEspera>;
export type DadosEspera = z.output<typeof esquemaEspera>;

export const esquemaSaidaEspera = z
  .object({
    motivo: z.enum(['desistiu', 'outro'], { error: v.selecione }),
    detalhe: textoOpcional(300),
  })
  .superRefine((d, ctx) => {
    if (d.motivo === 'outro' && !d.detalhe) {
      ctx.addIssue({ code: 'custom', message: tle.detalheObrigatorio, path: ['detalhe'] });
    }
  });

export type EntradaFormSaidaEspera = z.input<typeof esquemaSaidaEspera>;
export type DadosSaidaEspera = z.output<typeof esquemaSaidaEspera>;
