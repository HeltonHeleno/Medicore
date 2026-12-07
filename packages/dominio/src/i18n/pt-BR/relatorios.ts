/**
 * Fase 36 (BL-40, D41) — Textos dos relatórios gerenciais: catálogo, filtros, colunas, exportação e
 * erros. Importado só pela tela `/relatorios` e pela API (fora do pacote inicial).
 */
import type {
  CorRisco,
  ListaControlado,
  TipoAlta,
  TipoDesfecho,
  TipoHigienizacao,
  TipoMovimentacao,
} from '../../types';
import type { FormatoExportacao, TipoRelatorio } from '../../types/relatorio';

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export const trl = {
  titulo: 'Relatórios',
  descricao:
    'Indicadores por período, com os mesmos números do Painel, para ver na tela ou baixar em CSV, Excel ou PDF.',
  catalogoRotulo: 'Relatórios disponíveis',
  abrir: (nome: string) => `Abrir o relatório de ${nome.toLowerCase()}`,
  semPermissao: 'Seu perfil não permite ver relatórios. Fale com o administrador.',
  voltar: 'Todos os relatórios',

  tipos: {
    leitos: {
      nome: 'Leitos',
      descricao:
        'Ocupação por setor e por dia, permanência média, giro, altas por tipo e higienização.',
    },
    emergencia: {
      nome: 'Emergência',
      descricao: 'Atendimentos por cor e desfecho, tempo até o chamado, acima do prazo e evasões.',
    },
    farmacia: {
      nome: 'Farmácia',
      descricao:
        'Consumo por medicamento, dispensações por setor, perdas, descartes e controlados.',
    },
    agenda: {
      nome: 'Agenda',
      descricao: 'Consultas por médico e departamento, faltas e cancelamentos por motivo.',
    },
    diagnosticos: {
      nome: 'Diagnósticos',
      descricao: 'Internações e atendimentos por capítulo e categoria do CID-10.',
    },
  } satisfies Record<TipoRelatorio, { nome: string; descricao: string }>,
  tituloDo: (nome: string) => `Relatório de ${nome.toLowerCase()}`,

  filtros: {
    rotulo: 'Filtros do relatório',
    de: 'De',
    ate: 'Até',
    periodo: 'Período',
    setor: 'Setor',
    cor: 'Cor',
    medicamento: 'Medicamento',
    lista: 'Controlados',
    medico: 'Médico',
    departamento: 'Departamento',
    todos: 'Todos',
    todas: 'Todas',
    controlados: 'Só os controlados (todas as listas)',
    listaN: (l: string) => `Lista ${l}`,
    aplicar: 'Gerar relatório',
    limpar: 'Limpar filtros',
    atalhos: 'Períodos prontos',
    ultimos: (dias: number) => `Últimos ${dias} dias`,
    esteMes: 'Este mês',
    mesPassado: 'Mês passado',
    ultimos12: 'Últimos 12 meses',
    intervalo: (de: string, ate: string) => `${de} a ${ate}`,
  },

  erros: {
    periodoInvertido: 'A data inicial precisa ser igual ou anterior à final.',
    ateFuturo: 'A data final não pode ser depois de hoje.',
    periodoLongo: (meses: number) =>
      `O período vai até ${meses} meses por relatório (R-RL3). Divida em períodos menores.`,
    dataInvalida: 'Informe uma data válida.',
    tipoDesconhecido: 'Relatório não encontrado.',
    filtroNaoEncontrado: 'O item escolhido no filtro não existe mais.',
  },

  tela: {
    gerando: 'Gerando o relatório…',
    geradoEm: (quando: string) => `Gerado em ${quando}`,
    resumo: 'Resumo do período',
    grafico: (titulo: string) => `Gráfico: ${titulo}`,
    tabela: (titulo: string) => `Tabela: ${titulo}`,
    graficoDescricao: 'O gráfico repete a tabela ao lado, que tem os mesmos números.',
    total: 'Total',
    semDados: 'Nenhum registro no período com estes filtros.',
    baixar: 'Baixar',
    baixarComo: (formato: string) => `Baixar em ${formato}`,
    baixando: 'Gerando o arquivo…',
    baixado: (nome: string) => `Arquivo ${nome} gerado.`,
    baixadoAuditoria: (nome: string) =>
      `Arquivo ${nome} gerado. A exportação também fica registrada na auditoria.`,
    falhaArquivo: 'Não foi possível gerar o arquivo. Tente de novo.',
    imprimir: 'Imprimir',
  },

  formatos: {
    csv: {
      nome: 'CSV',
      descricao: 'Planilha simples (Excel em português, separador ponto e vírgula)',
    },
    xlsx: { nome: 'Excel', descricao: 'Pasta de trabalho do Excel (.xlsx), uma aba por tabela' },
    pdf: { nome: 'PDF', descricao: 'Documento para imprimir ou enviar' },
  } satisfies Record<FormatoExportacao, { nome: string; descricao: string }>,

  arquivo: {
    cabecalho: 'MediCore — Operações Hospitalares',
    periodo: 'Período',
    filtros: 'Filtros',
    geradoEm: 'Gerado em',
    pagina: (n: number, total: number) => `Página ${n} de ${total}`,
    semFiltros: 'Nenhum',
    resumo: 'Resumo',
    nomeAba: (n: number) => `Tabela ${n}`,
    sim: 'Sim',
    nao: 'Não',
  },

  // ─────────── leitos (BL-40.1) ───────────
  leitos: {
    ocupacaoAgora: 'Ocupação agora',
    ocupacaoAgoraAjuda: 'Leitos ocupados ÷ operacionais neste momento — o mesmo número do Painel.',
    ocupacaoMedia: 'Ocupação média no período',
    ocupacaoMediaAjuda:
      'Média, dia a dia, dos pacientes internados à meia-noite ÷ leitos operacionais de hoje.',
    internacoes: 'Internações no período',
    altas: 'Altas no período',
    permanencia: 'Permanência média (dias)',
    giro: 'Giro de leito',
    giroAjuda: 'Altas no período ÷ leitos operacionais.',
    porSetor: 'Ocupação por setor',
    porDia: 'Ocupação por dia',
    altasPorTipo: 'Altas por tipo',
    higienizacao: 'Higienização em andamento',
    higienizacaoNota:
      'O sistema ainda não guarda o histórico das higienizações concluídas (BL-37): esta tabela mostra as que estão em andamento agora.',
    colunas: {
      setor: 'Setor',
      operacionais: 'Leitos operacionais',
      ocupacaoAgora: 'Ocupação agora (%)',
      ocupacaoMedia: 'Ocupação média (%)',
      pico: 'Pico (%)',
      internacoes: 'Internações',
      altas: 'Altas',
      permanencia: 'Permanência média (dias)',
      giro: 'Giro',
      dia: 'Dia',
      ocupados: 'Internados à meia-noite',
      ocupacao: 'Ocupação (%)',
      tipo: 'Tipo de alta',
      quantidade: 'Quantidade',
      percentual: '% do total',
      leito: 'Leito',
      tipoHigienizacao: 'Tipo',
      minutos: 'Em higienização há (min)',
      referencia: 'Referência (min)',
      atrasada: 'Acima da referência',
    },
    tiposAlta: {
      melhorada: 'Melhorada',
      a_pedido: 'A pedido',
      transferencia: 'Transferência para outro hospital',
      obito: 'Óbito',
    } satisfies Record<TipoAlta, string>,
    tiposHigienizacao: {
      terminal: 'Terminal',
      isolamento: 'Isolamento',
    } satisfies Record<TipoHigienizacao, string>,
  },

  // ─────────── emergência (BL-40.2) ───────────
  emergencia: {
    atendimentos: 'Atendimentos',
    chamados: 'Chamados pelo médico',
    esperaMedia: 'Tempo médio até o chamado (min)',
    esperaMediaAjuda: 'Da chegada ao chamado, nos atendimentos chamados — a mesma conta do Painel.',
    acimaDoPrazo: 'Acima do prazo',
    acimaDoPrazoAjuda: 'Chamados (ou ainda esperando) depois do tempo-alvo da cor (R-E3).',
    evasoes: 'Evasões',
    porCor: 'Atendimentos por cor',
    porDesfecho: 'Atendimentos por desfecho',
    porDia: 'Atendimentos por dia',
    colunas: {
      cor: 'Cor',
      atendimentos: 'Atendimentos',
      chamados: 'Chamados',
      esperaMedia: 'Tempo médio até o chamado (min)',
      tempoAlvo: 'Tempo-alvo (min)',
      acimaDoPrazo: 'Acima do prazo',
      percentualAcima: '% acima do prazo',
      evasoes: 'Evasões',
      desfecho: 'Desfecho',
      quantidade: 'Quantidade',
      percentual: '% do total',
      dia: 'Dia',
      altaPrioridade: 'Vermelho e laranja',
    },
    cores: {
      vermelho: 'Vermelho',
      laranja: 'Laranja',
      amarelo: 'Amarelo',
      verde: 'Verde',
      azul: 'Azul',
    } satisfies Record<CorRisco, string>,
    semClassificacao: 'Sem classificação',
    desfechos: {
      alta: 'Alta',
      internacao: 'Internação',
      transferencia: 'Transferência',
      obito: 'Óbito',
      evasao: 'Evasão',
    } satisfies Record<TipoDesfecho, string>,
    emAberto: 'Em aberto',
  },

  // ─────────── farmácia (BL-40.3) ───────────
  farmacia: {
    dispensacoes: 'Dispensações',
    unidades: 'Unidades consumidas',
    unidadesAjuda: 'Dispensado − devolvido no período.',
    perdas: 'Perdas e descartes (unidades)',
    medicamentos: 'Medicamentos dispensados',
    consumo: 'Consumo por medicamento',
    porSetor: 'Dispensações por setor',
    perdasLista: 'Perdas e descartes',
    controlados: 'Controlados (livro resumido)',
    controladosNota:
      'Saldo de todos os lotes do medicamento. As movimentações de cada um estão no livro de controlados da Farmácia.',
    emergencia: 'Emergência',
    semSetor: 'Setor não identificado',
    colunas: {
      medicamento: 'Medicamento',
      lista: 'Lista',
      entradas: 'Entradas',
      dispensado: 'Dispensado',
      devolvido: 'Devolvido',
      consumo: 'Consumo',
      perdas: 'Perdas e descartes',
      setor: 'Setor',
      dispensacoes: 'Dispensações',
      unidades: 'Unidades',
      data: 'Data',
      lote: 'Lote',
      tipo: 'Tipo',
      quantidade: 'Quantidade',
      motivo: 'Motivo',
      saldoInicial: 'Saldo inicial',
      saidas: 'Saídas',
      saldoFinal: 'Saldo final',
    },
    tipos: {
      entrada: 'Entrada',
      dispensacao: 'Dispensação',
      devolucao: 'Devolução',
      ajuste_positivo: 'Ajuste positivo',
      ajuste_negativo: 'Ajuste negativo',
      perda: 'Perda/avaria',
      descarte_vencido: 'Descarte de vencido',
    } satisfies Record<TipoMovimentacao, string>,
    lista: (l: ListaControlado) => l,
  },

  // ─────────── agenda (BL-40.4) ───────────
  agenda: {
    consultas: 'Consultas',
    consultasAjuda: 'Agendadas no período, sem as canceladas.',
    realizadas: 'Realizadas',
    faltas: 'Faltas',
    taxaFaltas: 'Taxa de faltas',
    taxaFaltasAjuda: 'Faltas ÷ (realizadas + faltas) — a mesma conta do detalhe do médico.',
    cancelamentos: 'Cancelamentos',
    porMedico: 'Consultas por médico',
    porDepartamento: 'Consultas por departamento',
    porMotivo: 'Cancelamentos por motivo',
    outrosMotivos: (n: number) => plural(n, 'Outro motivo', `Outros ${n} motivos`),
    semMotivo: 'Sem motivo informado',
    colunas: {
      medico: 'Médico',
      departamento: 'Departamento',
      consultas: 'Consultas',
      realizadas: 'Realizadas',
      faltas: 'Faltas',
      taxaFaltas: 'Taxa de faltas (%)',
      cancelamentos: 'Cancelamentos',
      motivo: 'Motivo',
      quantidade: 'Quantidade',
      percentual: '% dos cancelamentos',
    },
  },

  // ─────────── diagnósticos (BL-40.5) ───────────
  diagnosticos: {
    internacoes: 'Internações',
    internacoesComCid: 'Internações com CID',
    atendimentos: 'Atendimentos da emergência',
    atendimentosComCid: 'Atendimentos com CID',
    codificadasAjuda: 'Só o CID principal entra na contagem.',
    porCapitulo: 'Por capítulo do CID-10',
    porCategoria: 'Por categoria do CID-10',
    semSetorNota: 'Com um setor escolhido, só as internações entram (a emergência não tem setor).',
    versao: (v: string) => `Tabela ${v}`,
    capitulo: (numero: string, descricao: string) => `${numero} — ${descricao}`,
    colunas: {
      capitulo: 'Capítulo',
      categoria: 'Categoria',
      internacoes: 'Internações',
      atendimentos: 'Atendimentos',
      total: 'Total',
    },
  },
};

export const contagem = {
  registros: (n: number) => plural(n, '1 registro', `${n} registros`),
};
