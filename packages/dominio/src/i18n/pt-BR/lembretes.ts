/** Fase 46 (BL-15, D49) — Textos dos lembretes de consulta e do consentimento de contato. */
import type { CanalLembrete, RespostaLembrete, SituacaoLembrete } from '../../types/lembrete';

export const tlb = {
  canais: {
    whatsapp: 'WhatsApp',
    sms: 'SMS',
    email: 'E-mail',
  } satisfies Record<CanalLembrete, string>,
  situacoes: {
    pendente: 'Na fila',
    enviando: 'Enviando',
    enviado: 'Enviado',
    entregue: 'Entregue',
    lido: 'Lido',
    falhou: 'Não entregue',
    cancelado: 'Cancelado',
  } satisfies Record<SituacaoLembrete, string>,
  respostas: {
    confirmou: 'Confirmou',
    cancelou: 'Cancelou',
    sair: 'Pediu para não receber mais',
  } satisfies Record<RespostaLembrete, string>,
  origens: { mensagem: 'por mensagem', link: 'pelo link' },

  // ─────────── consentimento (BL-15.1) ───────────
  consentimento: 'Lembretes de consulta',
  consentimentoDica:
    'Só com o aceite do paciente. Ele pode pedir para sair a qualquer momento (responder SAIR ou pelo link).',
  aceitaPor: (canal: string) => `Aceita receber por ${canal}`,
  semEmail: 'Para lembrar por e-mail, informe o e-mail do paciente.',
  semTelefone: 'Para lembrar por WhatsApp ou SMS, informe o telefone do paciente.',
  aceitou: (canais: string, data: string, autor: string) =>
    `Aceita por ${canais} — registrado em ${data} por ${autor}`,
  revogado: (data: string, autor: string) => `Não aceita lembretes — desde ${data} (${autor})`,
  naoInformado: 'Não aceita lembretes (nenhum canal marcado)',
  autorPaciente: 'Paciente (lembrete)',
  autorRotina: 'Lembretes (rotina do servidor)',
  consultaNaoEncontrada: 'Consulta não encontrada',

  // ─────────── mensagem (BL-15.2) ───────────
  assunto: (data: string, hora: string) => `Lembrete da sua consulta em ${data} às ${hora}`,
  mensagem: (medico: string, data: string, hora: string, endereco: string) =>
    `MediCore: lembrete da sua consulta com ${medico} em ${data} às ${hora}, ${endereco}.`,
  instrucoesResposta:
    'Responda 1 para confirmar, 2 para cancelar ou SAIR para não receber mais lembretes.',
  instrucoesLink: (link: string) => `Para confirmar ou cancelar: ${link}`,
  enderecoDemonstracao: 'endereço do hospital (demonstração)',

  // ─────────── consulta (BL-15.3, BL-15.4) ───────────
  cardTitulo: 'Lembretes',
  vazio:
    'Nenhum lembrete ainda. Eles saem 48 h e 24 h antes, das 8h às 20h, se o paciente aceitar (cadastro → Contato).',
  soModoApi: 'Os lembretes são enviados pelo servidor.',
  antecedencia: (h: number) => `${h} h antes`,
  colunas: {
    antecedencia: 'Quando',
    canal: 'Canal',
    situacao: 'Situação',
    em: 'Última mudança',
    resposta: 'Resposta',
  },
  legenda: (n: number) => (n === 1 ? 'Lembretes: 1.' : `Lembretes: ${n}.`),
  confirmada: 'Confirmada pelo paciente',
  confirmacao: 'Confirmação',
  confirmadaEm: (data: string, origem: string) => `Pelo paciente em ${data}, ${origem}`,
  motivoCancelamento: 'Cancelada pelo paciente (lembrete)',
  atividades: {
    confirmada: (paciente: string) => `${paciente} confirmou a consulta pelo lembrete`,
    cancelada: (paciente: string) => `${paciente} cancelou a consulta pelo lembrete`,
    revogado: (paciente: string) => `${paciente} pediu para não receber lembretes`,
  },
  avisoFalha: 'Lembrete não entregue: ligar para o paciente',

  // ─────────── página pública (BL-15.3) ───────────
  publico: {
    titulo: 'Sua consulta',
    descricao: (medico: string, data: string, hora: string) =>
      `Consulta com ${medico} em ${data} às ${hora}.`,
    confirmar: 'Confirmar presença',
    cancelar: 'Cancelar a consulta',
    sair: 'Não quero mais receber lembretes',
    confirmarCancelar: 'Cancelar mesmo? O horário fica livre para outra pessoa.',
    voltar: 'Voltar',
    respondido: {
      confirmou: 'Presença confirmada. Obrigado!',
      cancelou: 'Consulta cancelada. Se precisar, ligue para remarcar.',
      sair: 'Pronto: você não vai mais receber lembretes.',
    } satisfies Record<RespostaLembrete, string>,
    encerrada: 'Esta consulta não está mais agendada.',
    invalido: 'Este link não vale mais. Se precisar, ligue para o hospital.',
    indisponivel: 'Os lembretes só funcionam com o servidor do hospital.',
    carregando: 'Carregando…',
  },

  // ─────────── relatório (46.4.1) ───────────
  relatorio: {
    secao: 'Faltas com e sem lembrete',
    grupo: 'Grupo',
    comLembrete: 'Com lembrete enviado',
    semLembrete: 'Sem lembrete',
    confirmadas: 'Confirmadas pelo paciente',
    consultas: 'Consultas (realizadas e faltas)',
    faltas: 'Faltas',
    taxa: 'Taxa de faltas (%)',
  },
};
