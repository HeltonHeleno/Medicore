/**
 * Fase 38 (BL-50, D43) — Textos da tela de Configurações: os parâmetros por grupo, a confirmação
 * com o efeito, o histórico e as abas. Fora do pacote inicial (a página é carregada sob demanda).
 */
import {
  PARAMETROS,
  type ChaveParametro,
  type FalhaParametro,
  type GrupoParametro,
  type UnidadeParametro,
} from '../../config/parametros';

const unidades: Record<UnidadeParametro, (n: number) => string> = {
  min: (n) => `${n} min`,
  h: (n) => (n === 1 ? '1 hora' : `${n} horas`),
  dias: (n) => (n === 1 ? '1 dia' : `${n} dias`),
  porcento: (n) => `${n}%`,
  unidades: (n) => (n === 1 ? '1 unidade' : `${n} unidades`),
};

export const tcf = {
  titulo: 'Configurações',
  abas: {
    parametros: 'Parâmetros',
    historico: 'Histórico',
    feriados: 'Feriados',
    usuarios: 'Usuários',
    auditoria: 'Auditoria',
    estrutura: 'Estrutura hospitalar',
  },
  semPermissao: 'O seu perfil não tem acesso às configurações do sistema.',

  parametros: {
    descricao:
      'Prazos e limites usados pelas regras do sistema. Uma mudança vale a partir da próxima operação: o que já foi feito não é recalculado.',
    somenteLeitura: 'Você pode ver os parâmetros, mas só o Administrador altera.',
    editar: 'Alterar',
    salvar: 'Revisar e salvar',
    descartar: 'Descartar',
    padrao: (valor: string) => `Padrão: ${valor}`,
    faixa: (min: string, max: string) => `De ${min} a ${max}`,
    mudado: 'Alterado',
    nenhumaMudanca: 'Nenhum valor foi alterado.',
    carregando: 'Carregando os parâmetros…',
    falha: 'Não foi possível carregar os parâmetros.',
    atualizadoEm: (quando: string) => `Última alteração em ${quando}.`,
    todosNoPadrao: 'Todos os parâmetros estão no valor padrão.',
    confirmarTitulo: 'Confirmar a alteração dos parâmetros',
    confirmarTexto:
      'As mudanças valem a partir da próxima operação. O que já foi registrado continua como está.',
    confirmar: 'Salvar parâmetros',
    salvo: (n: number) => (n === 1 ? 'Parâmetro alterado.' : `${n} parâmetros alterados.`),
    conflito:
      'Outra pessoa alterou um destes parâmetros enquanto você editava. Os valores atuais foram carregados; revise e salve de novo.',
    corrija: 'Corrija os valores destacados.',
  },

  grupos: {
    agenda: 'Agenda',
    emergencia: 'Emergência',
    leitos: 'Leitos',
    farmacia: 'Farmácia',
  } satisfies Record<GrupoParametro, string>,

  /** O nome de cada parâmetro e uma linha do que ele controla. */
  itens: {
    'agenda.antecedenciaMaxDias': {
      nome: 'Antecedência máxima para agendar',
      ajuda: 'Até quantos dias à frente uma consulta pode ser marcada.',
    },
    'agenda.toleranciaPassadoMin': {
      nome: 'Tolerância para horário passado',
      ajuda: 'Quantos minutos depois do início uma consulta de hoje ainda pode ser marcada.',
    },
    'agenda.encaixesPorDia': {
      nome: 'Encaixes por médico e dia',
      ajuda:
        'Quantas consultas fora da grade cada médico pode ter num dia (0 desliga os encaixes).',
    },
    'agenda.esperaValidadeDias': {
      nome: 'Validade da lista de espera',
      ajuda: 'Depois de quantos dias um pedido na lista de espera vence e deixa de ser sugerido.',
    },
    'emergencia.tempoAlvo.vermelho': {
      nome: 'Tempo-alvo do vermelho',
      ajuda: 'Prazo para o atendimento médico depois da classificação (emergência).',
    },
    'emergencia.tempoAlvo.laranja': {
      nome: 'Tempo-alvo do laranja',
      ajuda: 'Prazo para o atendimento médico depois da classificação (muito urgente).',
    },
    'emergencia.tempoAlvo.amarelo': {
      nome: 'Tempo-alvo do amarelo',
      ajuda: 'Prazo para o atendimento médico depois da classificação (urgente).',
    },
    'emergencia.tempoAlvo.verde': {
      nome: 'Tempo-alvo do verde',
      ajuda: 'Prazo para o atendimento médico depois da classificação (pouco urgente).',
    },
    'emergencia.tempoAlvo.azul': {
      nome: 'Tempo-alvo do azul',
      ajuda: 'Prazo para o atendimento médico depois da classificação (não urgente).',
    },
    'emergencia.semTriagemAlertaMin': {
      nome: 'Alerta de espera pela triagem',
      ajuda: 'Depois de quanto tempo sem triagem o paciente gera alerta.',
    },
    'emergencia.evasaoMin': {
      nome: 'Espera mínima para registrar evasão',
      ajuda: 'Quanto tempo depois da chegada a evasão pode ser registrada.',
    },
    'emergencia.observacaoAlertaH': {
      nome: 'Alerta de observação prolongada',
      ajuda: 'Depois de quanto tempo em observação o atendimento gera alerta.',
    },
    'leitos.higienizacaoTerminalMin': {
      nome: 'Referência da higienização terminal',
      ajuda: 'Tempo esperado; o dobro gera alerta e o relatório marca o que passou.',
    },
    'leitos.higienizacaoIsolamentoMin': {
      nome: 'Referência da higienização de isolamento',
      ajuda: 'Tempo esperado; o dobro gera alerta e o relatório marca o que passou.',
    },
    'leitos.reservaDestaqueH': {
      nome: 'Destaque de reserva longa',
      ajuda: 'Depois de quanto tempo um leito reservado fica em destaque.',
    },
    'leitos.aguardandoLeitoAlertaH': {
      nome: 'Alerta de espera por leito',
      ajuda: 'Depois de quanto tempo o paciente da emergência à espera de leito gera alerta.',
    },
    'leitos.utiAlertaOcupacao': {
      nome: 'Alerta de ocupação da UTI',
      ajuda: 'A partir de qual ocupação a UTI gera alerta.',
    },
    'farmacia.vencendoDias': {
      nome: 'Aviso de lote vencendo',
      ajuda: 'Quantos dias antes da validade o lote aparece como "vencendo".',
    },
    'farmacia.validadeCurtaDias': {
      nome: 'Validade curta na entrada',
      ajuda: 'Lote com validade menor que isto pede confirmação na entrada.',
    },
    'farmacia.quantidadeAlta': {
      nome: 'Quantidade alta na dispensação',
      ajuda: 'Acima desta quantidade, o item pede confirmação.',
    },
  } satisfies Record<ChaveParametro, { nome: string; ajuda: string }>,

  unidades,
  /** O que fica ao lado do campo. */
  sufixos: {
    min: 'min',
    h: 'horas',
    dias: 'dias',
    porcento: '%',
    unidades: 'unidades',
  } satisfies Record<UnidadeParametro, string>,
  /** "10 min", "4 horas", "90%"… */
  valor: (unidade: UnidadeParametro, n: number) => unidades[unidade](n),
  /** BL-50.2: "O tempo-alvo do laranja passa de 10 min para 15 min". */
  efeito: (nome: string, de: string, para: string) => `${nome}: passa de ${de} para ${para}.`,

  falhas: {
    parametro_inteiro: 'Use um número inteiro.',
    parametro_faixa: (min: string, max: string) => `Use um valor de ${min} a ${max}.`,
    parametro_ordem_cores:
      'O tempo-alvo de uma cor não pode ser menor que o da cor mais grave (vermelho → azul).',
  } satisfies Record<FalhaParametro, unknown>,
  desconhecido: 'Parâmetro desconhecido.',

  historico: {
    titulo: 'Histórico das alterações',
    descricao: 'Quem mudou cada parâmetro, de quanto para quanto e quando.',
    filtro: 'Parâmetro',
    todos: 'Todos os parâmetros',
    colunas: { em: 'Quando', parametro: 'Parâmetro', de: 'De', para: 'Para', quem: 'Quem' },
    vazio: 'Nenhum parâmetro foi alterado ainda.',
    carregando: 'Carregando o histórico…',
    falha: 'Não foi possível carregar o histórico.',
    /** Modo navegador (sem login): quem mudou foi "este navegador". */
    semLogin: 'Este navegador',
  },

  feriados: {
    titulo: 'Feriados e fechamentos',
    descricao:
      'Bloqueios da agenda do hospital todo (feriados, recessos). As consultas já marcadas não são canceladas: aparecem em "Agenda › Bloqueios" para reagendar.',
    novo: 'Novo feriado',
    vazio: 'Nenhum bloqueio do hospital todo vigente ou futuro.',
    verAtingidas: 'Ver as consultas atingidas',
  },

  estrutura: {
    titulo: 'Estrutura hospitalar',
    descricao: 'Setores, quartos e leitos ficam na tela própria da estrutura.',
    abrir: 'Abrir a estrutura hospitalar',
  },
};

/** O valor com a unidade do parâmetro ("15 min"). */
export const valorDoParametro = (chave: ChaveParametro, n: number) =>
  tcf.valor(PARAMETROS[chave].unidade, n);

/** A mensagem de uma falha de R-CF1, com a faixa do parâmetro. */
export function mensagemDaFalha(chave: ChaveParametro, falha: FalhaParametro): string {
  if (falha !== 'parametro_faixa') return tcf.falhas[falha];
  const d = PARAMETROS[chave];
  return tcf.falhas.parametro_faixa(valorDoParametro(chave, d.min), valorDoParametro(chave, d.max));
}

/** BL-50.2: a linha da confirmação ("Tempo-alvo do laranja: passa de 10 min para 15 min."). */
export const efeitoDaMudanca = (chave: ChaveParametro, de: number, para: number) =>
  tcf.efeito(tcf.itens[chave].nome, valorDoParametro(chave, de), valorDoParametro(chave, para));
