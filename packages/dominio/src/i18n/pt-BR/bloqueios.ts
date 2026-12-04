/**
 * Fase 31 (BL-10.2–10.4) — Textos dos bloqueios de agenda: as telas, o período e as atividades.
 * Importado só pelas telas e pelos serviços dos bloqueios, para não entrar no pacote inicial
 * (`npm run pacote:medir`). O selo e o aviso da agenda ficam em `t.agenda` (pt-BR.ts).
 */
export const tbl = {
  titulo: 'Bloqueios da agenda',
  descricao:
    'Férias, congressos e feriados. Nenhuma consulta é cancelada sozinha: as que caem num bloqueio aparecem aqui para reagendar.',
  breadcrumb: 'Bloqueios',
  novo: 'Bloquear agenda',
  cards: { atingidas: 'Consultas a reagendar', vigentes: 'Bloqueios vigentes' },
  semAtingidas: 'Nenhuma consulta a reagendar.',
  semBloqueios: 'Nenhum bloqueio vigente.',
  filtroBloqueio: 'Bloqueio',
  todosBloqueios: 'Todos os bloqueios',
  colunas: {
    quem: 'Médico',
    periodo: 'Período',
    motivo: 'Motivo',
    atingidas: 'A reagendar',
    consulta: 'Consulta',
    paciente: 'Paciente',
  },
  motivos: { ferias: 'Férias', congresso: 'Congresso', feriado: 'Feriado', outro: 'Outro' },
  acoes: {
    editar: 'Encurtar ou corrigir',
    desfazer: 'Desfazer',
    reagendar: 'Reagendar',
    cancelar: 'Cancelar consulta',
  },
  dialogo: {
    tituloNovo: 'Bloquear agenda',
    tituloEditar: 'Encurtar ou corrigir o bloqueio',
    medico: 'Médico',
    hospitalTodoOpcao: 'Hospital todo (todos os médicos)',
    de: 'De',
    ate: 'Até',
    horaDe: 'A partir de',
    horaAte: 'Até as',
    dicaHora: 'Opcional. Sem hora, vale o dia inteiro.',
    motivo: 'Motivo',
    observacao: 'Observação',
    previa: (n: number) =>
      n === 0
        ? 'Nenhuma consulta agendada cai neste período.'
        : n === 1
          ? '1 consulta agendada cai neste período. Ela não será cancelada: vai para a lista de consultas a reagendar.'
          : `${n} consultas agendadas caem neste período. Elas não serão canceladas: vão para a lista de consultas a reagendar.`,
    bloquear: 'Bloquear',
    salvar: 'Salvar',
    cancelar: 'Cancelar',
  },
  bloqueado: (n: number) =>
    n === 0
      ? 'Agenda bloqueada.'
      : n === 1
        ? 'Agenda bloqueada. 1 consulta a reagendar.'
        : `Agenda bloqueada. ${n} consultas a reagendar.`,
  alterado: 'Bloqueio alterado.',
  desfazerTitulo: 'Desfazer o bloqueio?',
  desfazerTexto: (quem: string, periodo: string) =>
    `${quem}, ${periodo}. Os horários voltam a ficar livres e as consultas atingidas voltam ao normal.`,
  motivoDesfazer: 'Motivo (opcional)',
  confirmarDesfazer: 'Desfazer bloqueio',
  desfeito: 'Bloqueio desfeito.',
  doMedico: 'Bloqueios da agenda',
  semBloqueiosMedico: 'Nenhum bloqueio vigente para este médico.',
  verTodos: 'Ver bloqueios e consultas a reagendar',
  acoesDe: (quem: string, periodo: string) => `${quem}, ${periodo}`,
  /** Período de um bloqueio (dias inteiros, parte de um dia ou de um dia ao outro). */
  periodo: {
    dia: (data: string) => data,
    dias: (de: string, ate: string) => `${de} a ${ate}`,
    mesmoDia: (data: string, de: string, ate: string) => `${data}, ${de}–${ate}`,
    instantes: (de: string, ate: string) => `${de} a ${ate}`,
  },
  hospitalTodo: 'Hospital todo',
  /** Linha do tempo do Painel. */
  atividades: {
    agendaBloqueada: (quem: string, periodo: string, atingidas: number) =>
      `Agenda bloqueada: ${quem}, ${periodo}` +
      (atingidas > 0
        ? ` (${atingidas} ${atingidas === 1 ? 'consulta' : 'consultas'} a reagendar)`
        : ''),
    bloqueioDesfeito: (quem: string, periodo: string, motivo?: string) =>
      `Bloqueio desfeito: ${quem}, ${periodo}${motivo ? ` (${motivo})` : ''}`,
  },
};
