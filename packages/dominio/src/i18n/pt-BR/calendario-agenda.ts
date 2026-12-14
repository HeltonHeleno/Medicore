/** Fase 43 (BL-11, D46) — Textos das visões de semana e mês da agenda. */
import type { MotivoBloqueio } from '../../types/bloqueio';

const motivo: Record<MotivoBloqueio, string> = {
  ferias: 'Férias',
  congresso: 'Congresso',
  feriado: 'Feriado',
  outro: 'Bloqueio',
};

export const tca = {
  semana: 'Semana',
  mes: 'Mês',
  semanaAnterior: 'Semana anterior',
  proximaSemana: 'Próxima semana',
  mesAnterior: 'Mês anterior',
  proximoMes: 'Próximo mês',
  estaSemana: 'Esta semana',
  esteMes: 'Este mês',
  irParaData: 'Ir para a data',
  tituloSemana: (de: string, ate: string) => `Semana de ${de} a ${ate}`,
  legendaSemana: (de: string, ate: string, filtro: string) =>
    `Consultas da semana de ${de} a ${ate}${filtro}. Cada linha cobre 30 minutos.`,
  legendaMes: (mes: string, filtro: string) => `Consultas por dia em ${mes}${filtro}.`,
  doMedico: (nome: string) => `, de ${nome}`,
  doDepartamento: (nome: string) => `, de ${nome}`,
  horario: 'Horário',
  semConsultas: 'Sem consultas',
  limiteAtingido:
    'A semana tem mais de 1.000 consultas: só as primeiras aparecem. Filtre por médico ou departamento.',
  diasDaSemanaCurtos: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  diasDaSemana: ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'],
  hoje: 'hoje',
  motivo,
  bloqueioParcial: (m: string) => `${m} (parte do dia)`,
  /** Rótulo acessível do dia na visão do mês. */
  dia: (extenso: string, total: number, agendadas: number, bloqueio?: string) =>
    `${extenso}: ${
      total === 0
        ? 'sem consultas'
        : `${total} ${total === 1 ? 'consulta' : 'consultas'}${
            agendadas > 0 ? `, ${agendadas} ${agendadas === 1 ? 'agendada' : 'agendadas'}` : ''
          }`
    }${bloqueio ? `. ${bloqueio}` : ''}. Abrir o dia`,
  totalDia: (n: number) => (n === 1 ? '1 consulta' : `${n} consultas`),
  agendadasDia: (n: number) => (n === 1 ? '1 agendada' : `${n} agendadas`),
  diaNoCelular: 'Dia da semana',
  moverPara: 'Mover para…',
  arrastarDica:
    'Arraste uma consulta agendada para outro horário, ou use "Mover para…" no menu dela (teclado).',
  soltarAqui: 'Horário livre: solte aqui',
  semHorarioNaLinha: 'Nenhum horário livre neste intervalo para este médico. Escolha outro.',
  movida: (quando: string) => `Consulta movida para ${quando}.`,
  // Diálogo "Mover para…" (D46)
  moverTitulo: (paciente: string) => `Mover a consulta de ${paciente}`,
  moverDescricao: (atual: string, medico: string) =>
    `Hoje marcada para ${atual}, com ${medico}. Escolha o novo dia e horário; duração, tipo e motivo continuam os mesmos.`,
  novaData: 'Novo dia',
  novoHorario: 'Novo horário',
  confirmarMover: 'Mover consulta',
  escolhaHorario: 'Escolha um horário livre.',
};
