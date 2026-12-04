import { z } from 'zod';
import { DURACOES_PADRAO, MAX_JANELAS_DIA } from '../config/limites';
import { t } from '../i18n/pt-BR';
import { minutosDaHora } from '../utils/datas';
import { somenteDigitos } from '../utils/validacao';
import { email, horaHHmm, idSelecionado, opcional, telefone, textoObrigatorio, uf } from './comuns';

const v = t.validacao;

const janela = z.object({ inicio: horaHHmm, fim: horaHHmm });

/**
 * Fase 31 (D36, R-AG1): de domingo (0) a sábado (6), até 3 janelas por dia, em ordem, sem
 * sobreposição e cada uma com pelo menos uma consulta da duração padrão.
 */
const disponibilidade = z
  .object({
    semana: z
      .array(
        z
          .array(janela)
          .max(MAX_JANELAS_DIA, v.maxJanelas(MAX_JANELAS_DIA))
          .transform((js) =>
            [...js].sort((a, b) => minutosDaHora(a.inicio) - minutosDaHora(b.inicio)),
          ),
      )
      .length(7),
    duracaoPadraoMin: z
      .number({ error: v.selecione })
      .refine((n) => (DURACOES_PADRAO as readonly number[]).includes(n), v.selecione),
  })
  .superRefine((d, ctx) => {
    if (d.semana.every((js) => js.length === 0)) {
      ctx.addIssue({ code: 'custom', message: v.diasObrigatorio, path: ['semana'] });
      return;
    }
    d.semana.forEach((janelas, dia) => {
      let fimAnterior = -1;
      janelas.forEach((j, i) => {
        const ini = minutosDaHora(j.inicio);
        const fim = minutosDaHora(j.fim);
        const caminho = ['semana', dia, i];
        if (fim <= ini) {
          ctx.addIssue({
            code: 'custom',
            message: v.janelaFimAntesInicio,
            path: [...caminho, 'fim'],
          });
        } else if (fim - ini < d.duracaoPadraoMin) {
          ctx.addIssue({ code: 'custom', message: v.janelaCurta, path: [...caminho, 'fim'] });
        }
        if (ini < fimAnterior) {
          ctx.addIssue({
            code: 'custom',
            message: v.janelasSobrepostas,
            path: [...caminho, 'inicio'],
          });
        }
        fimAnterior = Math.max(fimAnterior, fim);
      });
    });
  });

/** Esquema do formulário de médico (R-AG1: janelas do dia sem sobreposição). */
export const esquemaMedico = z.object({
  nome: textoObrigatorio(3, 120),
  tratamento: z.enum(['Dr.', 'Dra.'], { error: v.selecione }),
  crm: z.object({
    numero: z
      .string({ error: v.obrigatorio })
      .transform(somenteDigitos)
      .pipe(
        z
          .string()
          .min(1, v.obrigatorio)
          .regex(/^\d{4,7}$/, v.crmInvalido),
      ),
    uf,
  }),
  departamentoId: idSelecionado,
  telefone,
  email,
  disponibilidade,
});

export type EntradaMedico = z.input<typeof esquemaMedico>;
export type DadosMedico = z.output<typeof esquemaMedico>;

// Reexporta para quem só precisa validar a disponibilidade (prévia do formulário).
export const esquemaDisponibilidade = disponibilidade;
export const esquemaDisponibilidadeOpcional = opcional(disponibilidade);
