/** Fase 44 (BL-12, D47) — Textos do encaixe e da lista de espera. */
import type {
  MotivoSaidaEspera,
  PeriodoEspera,
  PrioridadeEspera,
  SituacaoEspera,
} from '../../types/espera';

import { t } from '../pt-BR';

const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);

export const tle = {
  // ─────────── encaixe (BL-12.1) ───────────
  encaixe: 'Encaixe',
  agendarComoEncaixe: 'Agendar como encaixe (fora da grade)',
  encaixeDica:
    'Para atender fora dos horários livres: pode sobrepor outra consulta ou ficar fora do expediente, nunca num bloqueio.',
  horaEncaixe: 'Horário do encaixe',
  justificativaEncaixe: 'Justificativa do encaixe',
  justificativaEncaixeDica: 'Por que fora da grade (ex.: pedido do médico, retorno de exame).',
  encaixesNoDia: (usados: number, limite: number) =>
    limite === 0
      ? 'Os encaixes estão desligados (Configurações → Parâmetros).'
      : `${usados} de ${limite} encaixes deste médico já usados neste dia.`,
  sobrepoe: (lista: string) => `Sobrepõe: ${lista}. As duas consultas ficam no mesmo horário.`,
  foraDoExpediente: 'Fora do expediente do médico neste dia.',
  seloEncaixe: 'Encaixe',
  encaixeJustificado: t.agenda.encaixeJustificado,

  // ─────────── conflitos ───────────
  conflitos: {
    limiteEncaixes: t.agenda.limiteEncaixes,
    esperaRepetida: 'Este paciente já está na lista de espera para o mesmo médico ou departamento.',
    esperaEncerrada: 'Este pedido já saiu da lista de espera.',
    esperaNaoEncontrada: 'Pedido da lista de espera não encontrado.',
  },

  // ─────────── atividades ───────────
  atividades: {
    encaixeAgendado: t.agenda.encaixeAgendado,
    esperaIncluida: (paciente: string, destino: string) =>
      `${paciente} entrou na lista de espera (${destino})`,
    esperaRetirada: (paciente: string, motivo: string) =>
      `${paciente} saiu da lista de espera (${motivo})`,
  },

  // ─────────── lista de espera (BL-12.2–12.4) ───────────
  titulo: 'Lista de espera',
  link: 'Lista de espera',
  descricao:
    'Pacientes aguardando um horário. Quando uma consulta é cancelada ou reagendada, os compatíveis aparecem aqui para a Recepção chamar.',
  incluir: 'Incluir na lista',
  incluirTitulo: 'Incluir na lista de espera',
  incluindo: 'Incluindo…',
  incluido: (paciente: string) => `${paciente} entrou na lista de espera.`,
  campos: {
    paciente: 'Paciente',
    medico: 'Médico',
    qualquerMedico: 'Qualquer médico do departamento',
    departamento: 'Departamento',
    periodos: 'Períodos aceitos',
    prioridade: 'Prioridade',
    observacao: 'Observação',
    observacaoDica: 'Sem dados clínicos: só o que ajuda a chamar (ex.: prefere ligação à tarde).',
  },
  periodos: { manha: 'Manhã', tarde: 'Tarde' } satisfies Record<PeriodoEspera, string>,
  prioridades: { urgente: 'Urgente', alta: 'Alta', normal: 'Normal' } satisfies Record<
    PrioridadeEspera,
    string
  >,
  situacoes: {
    aguardando: 'Aguardando',
    vencida: 'Vencida',
    encerrada: 'Saiu da lista',
  } satisfies Record<SituacaoEspera, string>,
  motivosSaida: {
    agendado: 'Agendado',
    desistiu: 'Desistiu',
    outro: 'Outro motivo',
  } satisfies Record<MotivoSaidaEspera, string>,
  filtros: {
    situacao: 'Situação',
    aguardando: 'Aguardando',
    encerradas: 'Saíram da lista',
    todas: 'Todas',
  },
  esperandoHa: (dias: number) => (dias === 0 ? 'Desde hoje' : `Há ${plural(dias, 'dia', 'dias')}`),
  venceEm: (data: string) => `Vence em ${data}`,
  vencidaEm: (data: string) => `Venceu em ${data}`,
  saiuEm: (data: string, motivo: string) => `Saiu em ${data}: ${motivo}`,
  vazio: 'Ninguém na lista de espera.',
  vazioFiltro: 'Nenhum pedido com estes filtros.',
  legenda: (total: number) => `Lista de espera: ${plural(total, 'pedido', 'pedidos')}.`,
  agendar: 'Agendar',
  agendarPaciente: (paciente: string) => `Agendar ${paciente}`,
  retirar: 'Retirar da lista',
  retirarTitulo: (paciente: string) => `Retirar ${paciente} da lista de espera`,
  retirarDescricao: 'O pedido sai da lista e fica no histórico.',
  motivoSaida: 'Motivo',
  detalheSaida: 'Detalhe',
  detalheObrigatorio: 'Descreva o motivo.',
  confirmarRetirar: 'Retirar',
  retirado: (paciente: string) => `${paciente} saiu da lista de espera.`,
  acoesDe: (paciente: string) => `Ações para ${paciente}`,

  // ─────────── horários liberados (BL-12.3) ───────────
  vagasTitulo: 'Horários liberados',
  vagasDescricao:
    'Consultas canceladas ou reagendadas deixaram estes horários livres. Ligue para o paciente e agende: nada é agendado sozinho.',
  vagasVazio: 'Nenhum horário liberado com pacientes compatíveis na lista.',
  vaga: (quando: string, medico: string) => `${quando} com ${medico}`,
  causa: { cancelada: 'liberado por cancelamento', reagendada: 'liberado por reagendamento' },
  compativeis: (n: number) => plural(n, 'compatível na lista', 'compatíveis na lista'),
  maisCompativeis: (n: number) => `e mais ${n}`,
  agendarNaVaga: (paciente: string, quando: string) => `Agendar ${paciente} em ${quando}`,
  sugestoesAposCancelar: (n: number) =>
    `${plural(n, 'paciente', 'pacientes')} na lista de espera para este horário.`,
  verSugestoes: 'Ver a lista de espera',

  // ─────────── notificação (BL-44, grupo agenda) ───────────
  avisoVaga: (n: number) =>
    `Horário liberado: ${plural(n, 'paciente', 'pacientes')} na lista de espera`,
};
