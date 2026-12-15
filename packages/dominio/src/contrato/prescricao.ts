/** Fase 48 (BL-21, D51) — Contrato da prescrição eletrônica e do plano de cuidados (aprazamento). */
import { z } from 'zod';
import { MOTIVOS_NAO_ADMINISTRADO, SITUACOES_DOSE, UNIDADES_DOSE, VIAS } from '../types/prescricao';

const instante = z.string();
const autoria = { em: instante, autor: z.string(), autorId: z.string().optional() };

const frequencia = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('intervalo'), horas: z.number().int() }),
  z.object({ tipo: z.literal('unica') }),
  z.object({ tipo: z.literal('se_necessario'), condicao: z.string() }),
]);

export const administracao = z.object({
  ...autoria,
  id: z.string(),
  horario: instante.optional(),
  situacao: z.enum(SITUACOES_DOSE),
  realizadaEm: instante.optional(),
  motivo: z.enum(MOTIVOS_NAO_ADMINISTRADO).optional(),
  detalhe: z.string().optional(),
  adiadoPara: instante.optional(),
});

export const itemPrescricao = z.object({
  id: z.string(),
  medicamentoId: z.string(),
  medicamentoNome: z.string(),
  dose: z.number(),
  unidade: z.enum(UNIDADES_DOSE),
  via: z.enum(VIAS),
  frequencia,
  duracaoDias: z.number().int().optional(),
  observacao: z.string().optional(),
  alertas: z.object({
    alergia: z.object({ termo: z.string(), justificativa: z.string() }).optional(),
    doseMaxima: z.object({ maxima: z.string(), justificativa: z.string() }).optional(),
    controlado: z.string().optional(),
  }),
  aprazamento: z
    .object({
      ...autoria,
      horarios: z.array(instante),
      ajustes: z.array(z.object({ ...autoria, de: instante, para: instante, motivo: z.string() })),
    })
    .optional(),
  administracoes: z.array(administracao),
  suspensao: z.object({ ...autoria, motivo: z.string() }).optional(),
});

export const prescricao = z.object({
  id: z.string(),
  criadoEm: instante,
  atualizadoEm: instante,
  versao: z.number().int().min(1),
  pacienteId: z.string(),
  internacaoId: z.string(),
  medicoId: z.string(),
  responsavelId: z.string(),
  assinatura: z.object(autoria),
  validaAte: instante,
  situacao: z.enum(['ativa', 'encerrada', 'substituida']),
  encerramento: z
    .object({
      ...autoria,
      motivo: z.enum(['alta', 'obito', 'transferencia_externa', 'renovada']),
    })
    .optional(),
  renovadaDe: z.string().optional(),
  itens: z.array(itemPrescricao),
  eventos: z.array(
    z.object({
      ...autoria,
      tipo: z.enum([
        'assinada',
        'assumida',
        'item_suspenso',
        'aprazada',
        'ajuste',
        'renovada',
        'encerrada',
        'reaberta',
      ]),
      detalhe: z.string().optional(),
    }),
  ),
});

export const prescricaoDetalhada = prescricao.extend({
  situacaoAtual: z.enum(['ativa', 'encerrada', 'substituida', 'vencida']),
  pacienteNome: z.string(),
  leitoCodigo: z.string().optional(),
  setorId: z.string().optional(),
  medicoNome: z.string(),
  responsavelNome: z.string(),
});

const linhaPlano = {
  prescricaoId: z.string(),
  prescricaoVersao: z.number().int(),
  itemId: z.string(),
  pacienteNome: z.string(),
  leitoCodigo: z.string(),
  medicamento: z.string(),
  posologia: z.string(),
};

export const planoDeCuidados = z.object({
  plantao: z.object({ nome: z.enum(['diurno', 'noturno']), inicio: instante, fim: instante }),
  doses: z.array(
    z.object({
      ...linhaPlano,
      pacienteId: z.string(),
      setorId: z.string(),
      horario: instante,
      efetivo: instante,
      situacao: z.enum(['pendente', ...SITUACOES_DOSE]),
      atrasoMin: z.number().int().optional(),
      registro: administracao.optional(),
    }),
  ),
  aAprazar: z.array(z.object(linhaPlano)),
  seNecessario: z.array(
    z.object({ ...linhaPlano, condicao: z.string(), ultima: instante.optional() }),
  ),
});

export const consultaPrescricoes = z.object({ internacaoId: z.string().min(1) });
export const consultaPlano = z.object({ setorId: z.string().min(1).optional() });

/** Sugestão da dispensação pela prescrição (BL-21.4). */
export const sugestaoDispensacao = z.object({
  prescricao: prescricaoDetalhada,
  itens: z.array(z.object({ medicamentoId: z.string(), quantidade: z.number().int() })),
});
