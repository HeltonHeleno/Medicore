/**
 * Fase 25 (BL-01.4) — Contrato das rotas de cadastros e agenda: o formato das consultas (query
 * string) e das respostas. A API usa estes esquemas para validar, serializar e documentar
 * (OpenAPI); os testes de contrato conferem cada resposta contra eles.
 *
 * As entradas (corpo das gravações) são os esquemas de `schemas/` (os mesmos do formulário).
 */
import { z } from 'zod';
import { MOTIVOS_BLOQUEIO } from '../types/bloqueio';
import { TIPOS_CONSULTA } from '../types/consulta';
import { CANAIS_LEMBRETE, RESPOSTAS_LEMBRETE, SITUACOES_LEMBRETE } from '../types/lembrete';
import { MOTIVOS_SAIDA_ESPERA, PERIODOS_ESPERA, PRIORIDADES_ESPERA } from '../types/espera';
import {
  GRAVIDADES_ALERGIA,
  MOTIVOS_SEM_DOCUMENTO,
  ORIGENS_ALERGIA,
  TIPOS_ALERGIA,
  TIPOS_DOCUMENTO,
  TIPOS_IDENTIFICACAO,
} from '../types/paciente';
import { comOrdenacao, filtroStatus } from './lista';
import { MENSAGEM_PERIODO_CONTAGEM, periodoDeContagemValido } from '../utils/contagem-agenda';

// ───────────────────────── peças comuns ─────────────────────────

const instante = z.string().describe('Data e hora em ISO 8601, UTC');
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');
const uf = z.string().length(2);

const base = {
  id: z.string(),
  criadoEm: instante,
  atualizadoEm: instante,
  versao: z.number().int().min(1),
};

const inativavel = {
  ativo: z.boolean(),
  inativadoEm: instante.optional(),
  motivoInativacao: z.string().optional(),
};

export const pendenciaModulo = z.object({
  tipo: z.enum(['internacao', 'atendimento']),
  id: z.string(),
  descricao: z.string(),
});

export const referenciaCadastro = z
  .object({ id: z.string(), nomeExibicao: z.string() })
  .nullable()
  .describe('Cadastro que já usa o documento, ou null');

// ───────────────────────── pacientes ─────────────────────────

const endereco = z.object({
  cep: z.string(),
  logradouro: z.string(),
  numero: z.string(),
  complemento: z.string().optional(),
  bairro: z.string(),
  cidade: z.string(),
  uf,
});

/** Fase 33 (BL-18): quem registrou e quando. */
const registroAlergias = z.object({
  em: z.string(),
  autor: z.string(),
  autorId: z.string().optional(),
});

export const alergiaPaciente = z.object({
  id: z.string(),
  substancia: z.object({ codigo: z.string().optional(), nome: z.string() }),
  tipo: z.enum(TIPOS_ALERGIA),
  reacao: z.string().optional(),
  gravidade: z.enum(GRAVIDADES_ALERGIA),
  origem: z.enum(ORIGENS_ALERGIA),
  situacao: z.enum(['ativa', 'inativa']),
  doTextoAntigo: z.boolean().optional(),
  registradaEm: z.string(),
  autor: z.string(),
  autorId: z.string().optional(),
  inativacao: registroAlergias.extend({ motivo: z.string() }).optional(),
});

/** BL-18.4: linha da lista "Pacientes com alergias a revisar". */
export const pacienteARevisar = z.object({
  id: z.string(),
  nomeExibicao: z.string(),
  texto: z.string(),
});

export const paciente = z.object({
  ...base,
  ...inativavel,
  nome: z.string(),
  nomeSocial: z.string().optional(),
  cpf: z.string().optional(),
  /** Fase 32 (D37): documento principal quando não é o CPF. */
  documento: z
    .object({
      tipo: z.enum(TIPOS_DOCUMENTO),
      numero: z.string(),
      paisEmissor: z.string().optional(),
    })
    .optional(),
  semDocumento: z
    .object({
      motivo: z.enum(MOTIVOS_SEM_DOCUMENTO),
      descricao: z.string().optional(),
      idadeEstimada: z.boolean().optional(),
      horaNascimento: z.string().optional(),
      atendimentoId: z.string().optional(),
    })
    .optional(),
  maeId: z.string().optional(),
  unidoA: z.object({ pacienteId: z.string(), em: instante }).optional(),
  dataNascimento: data,
  sexo: z.enum(['feminino', 'masculino', 'outro', 'nao_informado']),
  telefone: z.string(),
  email: z.string().optional(),
  endereco: endereco.optional(),
  convenio: z.union([
    z.object({ tipo: z.literal('particular') }),
    z.object({
      tipo: z.literal('convenio'),
      nome: z.string(),
      carteirinha: z.string(),
      validade: data.optional(),
      operadoraId: z.string().optional().describe('Fase 45: operadora cadastrada'),
      planoId: z.string().optional(),
    }),
  ]),
  responsavel: z
    .object({
      nome: z.string(),
      cpf: z.string().optional(),
      parentesco: z.string(),
      telefone: z.string(),
    })
    .optional(),
  tipoSanguineo: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).optional(),
  alergias: z.string().optional(),
  // Fase 33 (BL-18)
  alergiasLista: z.array(alergiaPaciente).optional(),
  semAlergiasConhecidas: registroAlergias.optional(),
  alergiasRevisadas: registroAlergias.optional(),
  contatoEmergencia: z
    .object({ nome: z.string(), telefone: z.string(), parentesco: z.string() })
    .optional(),
  observacoes: z.string().optional(),
  consentimentoLgpd: z.object({ aceito: z.literal(true), em: instante }).optional(),
  consentimentoContato: z
    .object({
      canais: z.array(z.enum(CANAIS_LEMBRETE)),
      em: instante,
      autor: z.string(),
      autorId: z.string().optional(),
    })
    .optional()
    .describe('Fase 46: canais aceitos para lembretes (vazio = revogado)'),
  obito: z
    .object({
      em: instante,
      referencia: z.object({ tipo: z.enum(['internacao', 'atendimento']), id: z.string() }),
    })
    .optional(),
});

export const pacienteResumo = z.object({
  id: z.string(),
  nomeExibicao: z.string(),
  cpfMascarado: z.string(),
  identificacao: z.enum(TIPOS_IDENTIFICACAO).optional(),
  idade: z.number().int(),
  telefone: z.string(),
  convenioNome: z.string(),
  temAlergias: z.boolean(),
  proximaConsulta: instante.optional(),
  ativo: z.boolean(),
});

export const filtrosPacientes = comOrdenacao(['nome', 'idade', 'proximaConsulta'] as const).extend({
  status: filtroStatus,
});

// ───────────────────────── médicos ─────────────────────────

/** Fase 31 (D36): janelas por dia da semana; `semana[0]` é o domingo. */
export const disponibilidade = z.object({
  semana: z.array(z.array(z.object({ inicio: z.string(), fim: z.string() }))).length(7),
  duracaoPadraoMin: z.number().int(),
});

export const medico = z.object({
  ...base,
  ...inativavel,
  nome: z.string(),
  tratamento: z.enum(['Dr.', 'Dra.']),
  crm: z.object({ numero: z.string(), uf }),
  departamentoId: z.string(),
  telefone: z.string(),
  email: z.string(),
  disponibilidade,
});

export const medicoResumo = z.object({
  id: z.string(),
  nomeExibicao: z.string(),
  crmFormatado: z.string(),
  departamentoId: z.string(),
  departamentoNome: z.string(),
  diasResumo: z.string(),
  consultasHoje: z.number().int(),
  ativo: z.boolean(),
});

export const filtrosMedicos = comOrdenacao(['nome', 'departamento'] as const).extend({
  status: filtroStatus,
  departamentoId: z.string().optional(),
});

export const departamento = z.object({ id: z.string(), nome: z.string() });

// ───────────────────────── consultas e agenda ─────────────────────────

const statusConsulta = z.enum(['agendada', 'concluida', 'cancelada', 'faltou']);

export const consulta = z.object({
  ...base,
  pacienteId: z.string(),
  medicoId: z.string(),
  departamentoId: z.string(),
  inicio: instante,
  duracaoMin: z.number().int(),
  tipo: z.string(),
  status: statusConsulta,
  motivo: z.string().optional(),
  motivoCancelamento: z.string().optional(),
  encaixe: z.object({ justificativa: z.string() }).optional().describe('Fase 44: fora da grade'),
  procedimento: z
    .object({ codigo: z.string(), descricao: z.string() })
    .optional()
    .describe('Fase 45: TUSS'),
  autorizacao: z
    .object({
      operadoraId: z.string(),
      planoId: z.string(),
      numero: z.string().optional(),
      informadaEm: instante.optional(),
      autor: z.string().optional(),
    })
    .optional()
    .describe('Fase 45: o plano exige autorização prévia para o procedimento'),
  confirmacao: z
    .object({
      em: instante,
      origem: z.enum(['mensagem', 'link']),
      canal: z.enum(CANAIS_LEMBRETE),
    })
    .optional()
    .describe('Fase 46: confirmada pelo paciente, pelo lembrete'),
  eventos: z.array(
    z.object({
      tipo: z.enum(['agendada', 'reagendada', 'concluida', 'faltou', 'cancelada']),
      em: instante,
      detalhe: z.string().optional(),
      de: instante.optional(),
      para: instante.optional(),
    }),
  ),
});

export const consultaDetalhada = consulta.extend({
  pacienteNome: z.string(),
  pacienteAlergias: z.string().optional(),
  pacienteSemAlergias: z.boolean().optional(),
  medicoNome: z.string(),
  departamentoNome: z.string(),
  fim: instante,
  atrasada: z.boolean(),
  emBloqueio: z.boolean().optional(),
});

/** A agenda é uma janela de datas (não paginada): até `LIMITE_AGENDA` consultas. */
export const LIMITE_AGENDA = 1000;

const booleanoDaQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const filtrosAgenda = z.object({
  data: data.optional(),
  de: data.optional(),
  ate: data.optional(),
  medicoId: z.string().optional(),
  pacienteId: z.string().optional(),
  departamentoId: z.string().optional(),
  status: statusConsulta.optional(),
  pendentes: booleanoDaQuery,
});

/**
 * Fase 43 (BL-11.2) — Visão do mês: contagem por dia (sem o limite da agenda). Até 42 dias, a
 * grade de 6 semanas.
 */
export const filtrosContagemAgenda = z
  .object({
    de: data,
    ate: data,
    medicoId: z.string().optional(),
    departamentoId: z.string().optional(),
  })
  .refine((f) => periodoDeContagemValido(f.de, f.ate), {
    message: MENSAGEM_PERIODO_CONTAGEM,
    path: ['ate'],
  });

export const contagemDia = z.object({
  data: z.string(),
  total: z.number().int(),
  agendadas: z.number().int(),
});

export const horarioAgenda = z.object({
  hora: z.string(),
  inicio: instante,
  livre: z.boolean(),
  motivo: z
    .enum(['passado', 'pausa', 'medico_ocupado', 'paciente_ocupado', 'fora_expediente', 'bloqueio'])
    .optional(),
});

export const consultaHorarios = z.object({
  medicoId: z.string(),
  data,
  duracaoMin: z.coerce.number().int().min(5).max(240),
  pacienteId: z.string().optional(),
  ignorarConsultaId: z.string().optional(),
});

// ───────────────────────── bloqueios de agenda (Fase 31) ─────────────────────────

export const bloqueioAgenda = z.object({
  ...base,
  medicoId: z.string().nullable().describe('null = o hospital todo'),
  inicio: instante,
  fim: instante.describe('Exclusivo'),
  motivo: z.enum(MOTIVOS_BLOQUEIO),
  observacao: z.string().optional(),
  autor: z.string(),
  autorId: z.string().optional(),
});

export const bloqueioDetalhado = bloqueioAgenda.extend({
  medicoNome: z.string().optional(),
  consultasAtingidas: z.number().int(),
});

export const resultadoBloqueio = z.object({
  bloqueio: bloqueioAgenda,
  consultasAtingidas: z.number().int(),
});

export const filtrosBloqueios = z.object({
  medicoId: z.string().optional(),
  vigentes: booleanoDaQuery,
});

export const filtrosAtingidas = z.object({
  bloqueioId: z.string().optional(),
  medicoId: z.string().optional(),
});

// ───────────────────────── convênios (Fase 45) ─────────────────────────

export const planoOperadora = z.object({
  id: z.string(),
  nome: z.string(),
  ativo: z.boolean(),
  exigemAutorizacao: z.array(z.string()),
});

export const operadora = z.object({
  ...base,
  nome: z.string(),
  registroAns: z.string(),
  ativa: z.boolean(),
  planos: z.array(planoOperadora),
});

export const operadoraDetalhada = operadora.extend({ pacientes: z.number().int() });

export const procedimentoTuss = z.object({ codigo: z.string(), descricao: z.string() });

export const versaoTuss = z.object({
  versao: z.string(),
  origem: z.string(),
  codigos: z.number().int(),
});

export const padroesProcedimento = z.object(
  Object.fromEntries(TIPOS_CONSULTA.map((tipo) => [tipo, z.string().nullable()])) as Record<
    (typeof TIPOS_CONSULTA)[number],
    z.ZodNullable<z.ZodString>
  >,
);

export const buscaTuss = z.object({ busca: z.string().optional() });

// ───────────────────────── lista de espera (Fase 44) ─────────────────────────

export const itemEspera = z.object({
  ...base,
  pacienteId: z.string(),
  medicoId: z.string().nullable().describe('null = qualquer médico do departamento'),
  departamentoId: z.string(),
  periodos: z.array(z.enum(PERIODOS_ESPERA)),
  prioridade: z.enum(PRIORIDADES_ESPERA),
  observacao: z.string().optional(),
  autor: z.string(),
  autorId: z.string().optional(),
  saida: z
    .object({
      motivo: z.enum(MOTIVOS_SAIDA_ESPERA),
      em: instante,
      detalhe: z.string().optional(),
      consultaId: z.string().optional(),
      autor: z.string(),
      autorId: z.string().optional(),
    })
    .optional(),
});

export const itemEsperaDetalhado = itemEspera.extend({
  pacienteNome: z.string(),
  medicoNome: z.string().optional(),
  departamentoNome: z.string(),
  situacao: z.enum(['aguardando', 'vencida', 'encerrada']),
  venceEm: data,
  diasEsperando: z.number().int(),
});

export const filtrosEspera = z.object({
  situacao: z.enum(['aguardando', 'encerradas', 'todas']).optional(),
  medicoId: z.string().optional(),
  departamentoId: z.string().optional(),
  pacienteId: z.string().optional(),
});

export const vagaComSugestoes = z.object({
  consultaId: z.string(),
  medicoId: z.string(),
  medicoNome: z.string(),
  departamentoId: z.string(),
  inicio: instante,
  duracaoMin: z.number().int(),
  causa: z.enum(['cancelada', 'reagendada']),
  em: instante,
  sugestoes: z.array(itemEsperaDetalhado),
  compativeis: z.number().int(),
});

export const filtrosVagas = z.object({
  consultaId: z.string().optional().describe('Só o horário liberado por esta consulta'),
  medicoId: z.string().optional(),
});

export const loteRegistro = z.object({
  ids: z.array(z.string()).min(1).max(100),
  acao: z.enum(['concluida', 'faltou']),
});

// ───────────────────────── atividades e Painel ─────────────────────────

export const atividade = z.object({
  id: z.string(),
  tipo: z.string(),
  descricao: z.string(),
  em: instante,
  referenciaId: z.string().optional(),
  autor: z.string().optional(),
  autorId: z.string().optional(),
});

export const indicadoresCadastros = z.object({
  pacientesAtivos: z.number().int(),
  medicosPlantao: z.number().int(),
});

// ───────────────────────── Fase 32 (BL-13) ─────────────────────────

export const duplicadoSugerido = z.object({
  pacienteId: z.string(),
  motivo: z.enum(['documento', 'nome_nascimento']),
  semelhanca: z.number(),
  nomeExibicao: z.string(),
  dataNascimento: data,
  documento: z.string(),
  ativo: z.boolean(),
});

const ladoUniao = z.enum(['manter', 'outro']);

export const previaUniao = z.object({
  manter: paciente,
  outro: paciente,
  divergentes: z.array(z.string()),
  padrao: z.record(z.string(), ladoUniao),
  resumo: z.object({
    consultas: z.number().int(),
    internacoes: z.number().int(),
    atendimentos: z.number().int(),
    dispensacoes: z.number().int(),
    solicitacoes: z.number().int(),
    filhos: z.number().int(),
  }),
  conflitos: z.array(z.object({ tipo: z.string(), manter: z.string(), outro: z.string() })),
});

// ─────────── lembretes (Fase 46, BL-15) ───────────

/** O lembrete como a tela da consulta vê (sem o token do link nem o destino). */
export const lembrete = z.object({
  ...base,
  consultaId: z.string(),
  pacienteId: z.string(),
  canal: z.enum(CANAIS_LEMBRETE),
  antecedenciaHoras: z.number().int(),
  inicioConsulta: instante,
  situacao: z.enum(SITUACOES_LEMBRETE),
  tentativas: z.number().int(),
  proximaTentativa: instante.optional(),
  enviadoEm: instante.optional(),
  situacaoEm: instante.optional(),
  erro: z.string().optional(),
  resposta: z
    .object({
      tipo: z.enum(RESPOSTAS_LEMBRETE),
      em: instante,
      origem: z.enum(['mensagem', 'link']),
    })
    .optional(),
});

/** A página pública do link (sem nome do paciente nem motivo). */
export const lembretePublico = z.object({
  medicoNome: z.string(),
  inicio: instante,
  situacaoConsulta: z.enum(['agendada', 'confirmada', 'encerrada']),
  resposta: z.enum(RESPOSTAS_LEMBRETE).optional(),
});

export const respostaLembretePublico = z.object({
  acao: z.enum(['confirmar', 'cancelar', 'sair']),
});

/**
 * O retorno do provedor (formato neutro; o adaptador do provedor contratado traduz para ele):
 * a situação da entrega (`status`) ou a resposta do paciente (`resposta`).
 */
export const retornoProvedor = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('status'),
    idProvedor: z.string().min(1).max(200),
    situacao: z.enum(['enviado', 'entregue', 'lido', 'falhou']),
    em: instante.optional(),
  }),
  z.object({
    tipo: z.literal('resposta'),
    idProvedor: z.string().min(1).max(200),
    texto: z.string().max(1000),
    em: instante.optional(),
  }),
]);
