/**
 * Todos os textos da interface do MediCore, em português do Brasil.
 * Nenhum texto visível deve ficar escrito diretamente nos componentes.
 */
export const t = {
  app: {
    nome: 'MediCore',
    subtitulo: 'Operações Hospitalares',
    tituloPagina: (pagina: string) => `MediCore — ${pagina}`,
    pularParaConteudo: 'Pular para o conteúdo',
    /** R-X9: o autor sem login (Fase 44: aqui, para o `utils/autor` não puxar os textos dos módulos). */
    autorDemonstracao: 'Usuário de demonstração',
  },

  menu: {
    rotuloNavegacao: 'Navegação principal',
    painel: 'Painel',
    pacientes: 'Pacientes',
    medicos: 'Médicos',
    consultas: 'Consultas',
    leitos: 'Gestão de leitos',
    emergencia: 'Emergência',
    farmacia: 'Farmácia',
    relatorios: 'Relatórios',
    analises: 'Análises',
    configuracoes: 'Configurações',
    abrirMenu: 'Abrir menu',
    fecharMenu: 'Fechar menu',
  },

  header: {
    pesquisarPlaceholder: 'Pesquisar...',
    pesquisarRotulo: 'Pesquisar no sistema',
    alternarTema: 'Alternar modo escuro',
    temaClaro: 'Ativar modo claro',
    temaEscuro: 'Ativar modo escuro',
    notificacoes: 'Notificações',
    mensagens: 'Mensagens',
    haNovidades: 'há novidades',
    menuUsuario: 'Menu do usuário',
  },

  userMenu: {
    meuPerfil: 'Meu perfil',
    configuracoes: 'Configurações',
    sair: 'Sair',
  },

  suporte: {
    titulo: 'Precisa de ajuda?',
    descricao: 'Estamos disponíveis 24h para qualquer urgência.',
    botao: 'Falar com o suporte',
  },

  saudacao: {
    manha: 'Bom dia',
    tarde: 'Boa tarde',
    noite: 'Boa noite',
  },

  boasVindas: {
    titulo: (tratamento: string) => `Veja como está o hospital hoje, ${tratamento}.`,
    tituloSemNome: 'Veja como está o hospital hoje.',
    resumo: (consultas: number, previsaoUti: number, medicamentos: number) =>
      `${consultas} ${consultas === 1 ? 'consulta' : 'consultas'} hoje · ` +
      `UTI tendendo a ${previsaoUti}% até a noite · ` +
      `${medicamentos} ${medicamentos === 1 ? 'medicamento' : 'medicamentos'} com estoque baixo.`,
    verAgenda: 'Ver agenda',
    revisarUti: 'Revisar status da UTI',
  },

  kpisRegiao: 'Indicadores do dia',

  ia: {
    titulo: 'Assistente hospitalar com IA',
    insightsHoje: 'Insights de hoje',
    verTodos: 'Ver todos os insights',
    /** Os 3 textos calculados a partir dos módulos (20.5.2). */
    textos: {
      previsaoUti: (p: number) => `A ocupação da UTI pode chegar a ${p}% até a noite.`,
      estoqueBaixo: (n: number) =>
        n === 1
          ? '1 medicamento está com estoque baixo.'
          : `${n} medicamentos estão com estoque baixo.`,
      altasHoje: (n: number) =>
        n === 1 ? '1 alta prevista para hoje.' : `${n} altas previstas para hoje.`,
    },
  },

  kpis: {
    totalPacientes: 'Total de pacientes',
    variacao: (percentual: string) => `${percentual} em relação a ontem`,
    leitosDisponiveis: 'Leitos disponíveis',
    deTotalLeitos: (total: string) => `de ${total} leitos no total`,
    medicosPlantao: 'Médicos de plantão',
    escaladosHoje: 'Escalados para hoje',
    casosEmergencia: 'Casos de emergência',
    altaPrioridade: (n: number) => `${n} em alta prioridade`,
  },

  departamentos: {
    titulo: 'Desempenho por departamento',
  },

  internacoes: {
    titulo: 'Tendência de internações',
    rotuloPeriodo: 'Período',
    periodos: {
      semana: 'Esta semana',
      mes: 'Este mês',
      ano: 'Este ano',
    },
    tooltip: (n: number) => `${n} ${n === 1 ? 'internação' : 'internações'}`,
    resumoGrafico: (minRotulo: string, min: number, maxRotulo: string, max: number) =>
      `Internações no período: mínimo de ${min} em ${minRotulo} e máximo de ${max} em ${maxRotulo}`,
    tabelaLegenda: 'Internações por período',
    colunaPeriodo: 'Período',
    colunaInternacoes: 'Internações',
  },

  leitos: {
    titulo: 'Ocupação de leitos',
    ocupadosCentro: 'ocupados',
    ocupados: 'Ocupados',
    disponiveis: 'Não ocupados',
    leitos: (n: number) => `${n} ${n === 1 ? 'leito' : 'leitos'}`,
    resumoGrafico: (percentual: number, ocupados: number, total: number) =>
      `${percentual}% dos leitos ocupados: ${ocupados} de ${total}`,
    setores: 'Ocupação por setor',
    setorResumo: (nome: string, ocupados: number, total: number) =>
      `${nome}: ${ocupados} de ${total} leitos ocupados`,
  },

  alertas: {
    titulo: 'Alertas de emergência',
    verTodos: 'Ver todos',
  },

  consultas: {
    titulo: 'Consultas de hoje',
    verTodas: 'Ver todas',
    legendaTabela: 'Consultas agendadas para hoje',
    aguardandoRegistro: (n: number) =>
      n === 1 ? '1 consulta aguardando registro' : `${n} consultas aguardando registro`,
    colunas: {
      horario: 'Horário',
      paciente: 'Paciente',
      departamento: 'Departamento',
      status: 'Status',
    },
  },

  atividades: {
    titulo: 'Linha do tempo de atividades',
    ontem: (hora: string) => `Ontem, ${hora}`,
  },

  status: {
    concluida: 'Concluída',
    agendada: 'Agendada',
    cancelada: 'Cancelada',
    faltou: 'Faltou',
  },

  prioridade: {
    alta: 'Alta',
    media: 'Média',
    baixa: 'Baixa',
  },

  vazio: {
    insights: 'Nenhum insight disponível no momento.',
    departamentos: 'Nenhum dado de desempenho disponível.',
    internacoes: 'Nenhuma internação registrada no período.',
    leitos: 'Nenhum setor de leitos cadastrado.',
    alertas: 'Nenhum alerta ativo.',
    consultas: 'Nenhuma consulta para hoje.',
    atividades: 'Nenhuma atividade registrada ainda.',
  },

  /** Mensagens de validação de formulários (E-01). */
  validacao: {
    obrigatorio: 'Campo obrigatório',
    selecione: 'Selecione uma opção',
    minimo: (n: number) => `Use pelo menos ${n} caracteres`,
    maximo: (n: number) => `Use no máximo ${n} caracteres`,
    nomeCompleto: 'Informe nome e sobrenome',
    cpfInvalido: 'Informe um CPF válido',
    // Fase 32 (D37): outros documentos.
    documentoInvalido: {
      cns: 'Informe um CNS válido (15 dígitos)',
      passaporte: 'Informe o número do passaporte (5 a 12 letras e números)',
      rne: 'Informe um RNE/CRNM válido (começa com uma letra)',
    },
    telefoneInvalido: 'Informe um telefone válido com DDD',
    emailInvalido: 'Informe um e-mail válido',
    cepInvalido: 'Informe um CEP com 8 dígitos',
    ufInvalida: 'Selecione um estado (UF) válido',
    dataInvalida: 'Informe uma data válida',
    dataFutura: 'A data não pode estar no futuro',
    idadeMaxima: 'Verifique a data de nascimento (idade acima de 130 anos)',
    horaInvalida: 'Informe um horário válido (HH:mm)',
    horaMultipla5: 'Use horários em intervalos de 5 minutos',
    horarioObrigatorio: 'Escolha um horário',
    crmInvalido: 'Informe um CRM com 4 a 7 dígitos',
    consentimento: 'É preciso autorizar o uso dos dados para salvar',
    responsavelObrigatorio: 'Paciente menor de 18 anos: informe o responsável legal',
    responsavelCpfIgual: 'O CPF do responsável deve ser diferente do CPF do paciente',
    enderecoIncompleto: 'Preencha o endereço completo ou deixe todos os campos em branco',
    diasObrigatorio: 'Selecione pelo menos um dia de atendimento',
    fimAntesInicio: 'O fim do expediente deve ser depois do início',
    pausaInvalida: 'O fim da pausa deve ser depois do início',
    pausaForaExpediente: 'A pausa deve estar dentro do expediente',
    expedienteCurto: 'O expediente é menor que a duração de uma consulta',
    // Fase 31 (R-AG1): janelas por dia da semana e bloqueios.
    janelaFimAntesInicio: 'O fim deve ser depois do início',
    janelaCurta: 'A janela é menor que a duração de uma consulta',
    janelasSobrepostas: 'Esta janela se sobrepõe à anterior',
    maxJanelas: (n: number) => `No máximo ${n} janelas por dia`,
    bloqueioFimAntesInicio: 'O fim do bloqueio deve ser depois do início',
    bloqueioNoPassado: 'O bloqueio precisa terminar depois de agora',
    bloqueioLongo: (dias: number) => `Um bloqueio pode ter no máximo ${dias} dias`,
    duracaoInvalida: 'A duração deve ser de 5 a 120 minutos, em múltiplos de 5',
    // Módulos operacionais (Fase 15)
    instanteInvalido: 'Informe data e hora válidas',
    foraDaFaixa: (min: number, max: number, unidade: string) =>
      `Valor fora da faixa possível (${min} a ${max}${unidade ? ` ${unidade}` : ''})`,
    pasMenorQuePad: 'A pressão sistólica deve ser maior que a diastólica',
    numeroInvalido: 'Informe um número (use vírgula para decimais)',
    inteiroPositivo: 'Informe um número inteiro maior que zero',
    inteiroNaoNegativo: 'Informe um número inteiro igual ou maior que zero',
    idadeAproximada: 'Informe uma idade de 0 a 120 anos',
    justificativaObrigatoria: 'Escreva a justificativa',
    hospitalObrigatorio: 'Informe o hospital',
    itensMinimo: 'Inclua pelo menos um item',
    itensMaximo: (n: number) => `Inclua no máximo ${n} itens`,
    validadeVencida: 'A validade não pode estar vencida',
  },

  /** Mensagens de erro dos cadastros (E-01 a E-10 da especificação). */
  erros: {
    resumoValidacao: (n: number) =>
      n === 1 ? '1 campo precisa de correção' : `${n} campos precisam de correção`,
    cpfDuplicado: 'Já existe um paciente com este CPF',
    documentoDuplicado: 'Já existe um paciente com este documento',
    crmDuplicado: 'Já existe um médico com este CRM',
    emailDuplicado: 'Já existe um médico com este e-mail',
    abrirExistente: 'Abrir cadastro existente',
    medicoInativo: 'Este médico foi inativado',
    pacienteInativo: 'Este paciente foi inativado',
    horarioOcupado: 'Este horário acabou de ser ocupado',
    concorrencia:
      'Este registro foi alterado em outra aba ou por outra pessoa. Recarregue para ver a versão atual.',
    armazenamentoCheio:
      'Não há espaço para salvar. Exclua dados antigos ou restaure os dados de exemplo.',
    armazenamentoQuaseCheio: 'O armazenamento local está quase cheio.',
    dadosCorrompidos: 'Alguns dados não puderam ser lidos e foram restaurados.',
    pacienteNaoEncontrado: 'Paciente não encontrado',
    medicoNaoEncontrado: 'Médico não encontrado',
    consultaNaoEncontrada: 'Consulta não encontrada',
    bloqueioNaoEncontrado: 'Bloqueio não encontrado',
    internacaoNaoEncontrada: 'Internação não encontrada',
    leitoNaoEncontrado: 'Leito não encontrado',
    atendimentoNaoEncontrado: 'Atendimento não encontrado',
    medicamentoNaoEncontrado: 'Medicamento não encontrado',
    loteNaoEncontrado: 'Lote não encontrado',
    dispensacaoNaoEncontrada: 'Dispensação não encontrada',
    inesperadoTitulo: 'Algo deu errado nesta tela.',
    inesperadoDescricao:
      'O restante do sistema continua funcionando. Tente novamente ou volte para o Painel.',
    /** Fase 23: código do evento no monitoramento, para informar ao suporte. */
    codigoDoErro: 'Código do erro para o suporte:',
    // Fase 24: contrato da API (E-19 a E-22) e restrições do banco.
    sessao: 'Sua sessão terminou. Entre de novo para continuar.',
    permissao: (acao: string) => `Seu perfil não permite ${acao}. Fale com o administrador.`,
    limite: (minutos: number) =>
      `Muitas tentativas. Tente de novo em ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
    rede: 'Sem conexão com o servidor. Suas alterações não foram salvas.',
    versaoObrigatoria: 'Recarregue o registro antes de salvar.',
    conflitoDados:
      'Os dados mudaram enquanto você salvava. Recarregue a tela e confira antes de tentar de novo.',
    pacienteJaInternado: 'Este paciente já tem uma internação ativa.',
    pacienteJaEmAtendimento: 'Este paciente já tem um atendimento aberto na emergência.',
    cepFalhou: 'Não foi possível buscar o CEP. Preencha o endereço manualmente.',
    cepNaoEncontrado: 'CEP não encontrado',
  },

  /** Mensagens das regras de negócio verificadas pelos serviços. */
  conflitos: {
    horarioPassado: 'Escolha um horário que ainda não passou',
    foraExpediente: 'Fora do horário de atendimento do médico',
    pausa: 'Este horário cruza a pausa do médico',
    bloqueio: 'A agenda do médico está bloqueada neste horário',
    antecedenciaMaxima: (dias: number) => `Agendamentos só até ${dias} dias à frente`,
    medicoOcupado: 'O médico já tem consulta neste horário',
    pacienteOcupado: 'O paciente já tem consulta neste horário',
    transicaoInvalida: 'Esta consulta não pode mais ser alterada',
    antesDoInicio: 'Só é possível registrar a partir do horário de início',
    consultasFuturas: (n: number) =>
      n === 1
        ? 'O médico tem 1 consulta futura agendada. Reagende ou cancele antes de inativar.'
        : `O médico tem ${n} consultas futuras agendadas. Reagende ou cancele antes de inativar.`,
    temHistorico:
      'Este paciente tem consultas registradas e não pode ser excluído. Inative o cadastro.',
    motivoPacienteInativado: 'Paciente inativado',
  },

  /** Textos da linha do tempo, gerados pelos serviços. */
  textosAtividade: {
    pacienteCadastrado: (nome: string) => `Paciente ${nome} cadastrado`,
    // Fase 32 (BL-13)
    recemNascidoCadastrado: (nome: string, mae: string) => `${nome} cadastrado (mãe: ${mae})`,
    pacienteIdentificado: (nome: string) => `Paciente ${nome} identificado`,
    pacientesUnidos: (outro: string, manter: string) => `Cadastro ${outro} unido a ${manter}`,
    pacienteInativado: (nome: string) => `Cadastro de ${nome} inativado`,
    medicoCadastrado: (nome: string, departamento: string) =>
      `${nome} entrou na equipe de ${departamento}`,
    consultaAgendada: (paciente: string, medico: string) =>
      `Consulta agendada: ${paciente} com ${medico}`,
    consultaReagendada: (paciente: string, medico: string) =>
      `Consulta reagendada: ${paciente} com ${medico}`,
    consultaConcluida: (paciente: string) => `Consulta concluída com ${paciente}`,
    consultaCancelada: (paciente: string) => `Consulta de ${paciente} cancelada`,
    consultaFaltou: (paciente: string) => `${paciente} faltou à consulta`,
    // Módulos operacionais (Fase 15)
    pacienteInternado: (nome: string, leito: string) =>
      `Paciente ${nome} internado no leito ${leito}`,
    pacienteTransferido: (nome: string, de: string, para: string) =>
      `${nome} transferido de ${de} para ${para}`,
    altaRegistrada: (nome: string, tipo: string) => `Alta de ${nome} (${tipo})`,
    altaDesfeita: (nome: string, motivo: string) => `Alta de ${nome} desfeita: ${motivo}`,
    obitoRegistrado: (nome: string) => `Óbito registrado: ${nome}`,
    emergenciaVermelho: (numero: string) =>
      `Emergência: paciente classificado como vermelho (${numero})`,
    emergenciaDesfecho: (numero: string, desfecho: string) =>
      `Atendimento ${numero} encerrado: ${desfecho}`,
    atendimentoReaberto: (numero: string) => `Atendimento ${numero} reaberto`,
    leitoBloqueado: (leito: string, motivo: string) => `Leito ${leito} bloqueado: ${motivo}`,
    leitoDesbloqueado: (leito: string) => `Leito ${leito} liberado`,
    loteRecebido: (qtd: number, unidade: string, medicamento: string) =>
      `Entrada de ${qtd} ${unidade} de ${medicamento}`,
    loteBloqueado: (lote: string, medicamento: string, motivo: string) =>
      `Lote ${lote} de ${medicamento} bloqueado: ${motivo}`,
    loteVencido: (lote: string, medicamento: string, qtd: number, unidade: string) =>
      `Lote ${lote} de ${medicamento} venceu (${qtd} ${unidade})`,
    estoqueBaixo: (medicamento: string) => `${medicamento} abaixo do estoque mínimo`,
    dispensacaoEstornada: (nome: string) => `Dispensação para ${nome} estornada`,
  },

  /** Tempos decorridos, prazos e validades (utils/tempos.ts). */
  tempo: {
    minutos: (m: number) => `${m} min`,
    horasMinutos: (h: number, m: number) => `${h} h ${String(m).padStart(2, '0')} min`,
    dias: (d: number) => (d === 1 ? '1 dia' : `${d} dias`),
    ha: (duracao: string) => `há ${duracao}`,
    ate: (hora: string) => `até ${hora}`,
    venceHoje: 'Vence hoje',
    venceEm: (d: number) => (d === 1 ? 'Vence amanhã' : `Vence em ${d} dias`),
    venceuHa: (d: number) => (d === 1 ? 'Venceu ontem' : `Venceu há ${d} dias`),
    /** Variante de prazo do `TempoDecorrido`: "até 10:28 (+15 min)". */
    passou: (min: number) => `+${min} min`,
    prazoPassou: (prazo: string, min: number) => `${prazo}, passou ${min} min`,
  },

  /**
   * Textos dos módulos usados também pelos cadastros (pendências R-X2 a R-X4). O restante fica
   * em `i18n/pt-BR/leitos.ts`, `emergencia.ts`, `farmacia.ts` e `operacoes.ts` (D16).
   */
  operacoes: {
    pendenciasInativarPaciente: (n: number) =>
      n === 1
        ? 'Não é possível inativar: há 1 pendência nos módulos de leitos e emergência.'
        : `Não é possível inativar: há ${n} pendências nos módulos de leitos e emergência.`,
    pendenciasExcluirPaciente:
      'Este paciente tem internações, atendimentos ou dispensações registrados e não pode ser excluído. Inative o cadastro.',
    pendenciasInativarMedico: (n: number) =>
      n === 1
        ? 'Não é possível inativar: o médico tem 1 pendência em internações ou na emergência.'
        : `Não é possível inativar: o médico tem ${n} pendências em internações ou na emergência.`,
    pendenciasTitulo: 'Pendências em leitos e emergência',
    entendi: 'Entendi',
  },

  convenio: {
    particular: 'Particular',
  },

  diasSemanaCurto: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  diasSemanaLongo: [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ],
  /** Nome acessível que começa pelo texto visível (WCAG 2.5.3): "Seg, segunda-feira". */
  diaBotao: (curto: string, longo: string) => `${curto}, ${longo}`,
  diasAte: (de: string, ate: string) => `${de} a ${ate}`,
  horarioVariaPorDia: 'horário varia por dia',
  naoAtende: 'Não atende',

  erro: {
    carregar: 'Não foi possível carregar os dados.',
    /** E-22 ao carregar (modo API, Fase 27). */
    carregarSemConexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
    tentarNovamente: 'Tentar novamente',
    /** E-22 ao gravar: o botão do aviso reenvia a gravação. */
    tentarDeNovo: 'Tentar de novo',
    reenviado: 'Alterações salvas.',
    simulado: 'Erro simulado (VITE_SIMULAR_ERRO ativo).',
  },

  formulario: {
    obrigatorio: 'obrigatório',
    opcional: '(opcional)',
    diminuirQuantidade: 'Diminuir quantidade',
    aumentarQuantidade: 'Aumentar quantidade',
    contador: (atual: number, maximo: number) => `${atual}/${maximo}`,
    contadorLeitor: (atual: number, maximo: number) => `${atual} de ${maximo} caracteres`,
    selecione: 'Selecione…',
    salvar: 'Salvar',
    salvando: 'Salvando…',
    cancelar: 'Cancelar',
    descartarTitulo: 'Descartar alterações?',
    descartarMensagem:
      'As alterações feitas neste formulário ainda não foram salvas e serão perdidas.',
    descartar: 'Descartar',
    continuarEditando: 'Continuar editando',
    buscando: 'Buscando…',
    nenhumResultado: 'Nenhum resultado',
    resultados: (n: number) =>
      n === 0 ? 'Nenhum resultado' : n === 1 ? '1 resultado' : `${n} resultados`,
    limparSelecao: 'Limpar seleção',
    digiteParaBuscar: 'Digite para buscar',
  },

  lista: {
    buscar: 'Buscar',
    limparFiltros: 'Limpar filtros',
    filtros: 'Filtros',
    mostrando: (de: number, ate: number, total: number) =>
      total === 0 ? 'Nenhum registro' : `Mostrando ${de}–${ate} de ${total}`,
    nenhumRegistro: 'Nenhum registro encontrado.',
    paginacao: 'Paginação',
    anterior: 'Página anterior',
    proxima: 'Próxima página',
    pagina: (n: number) => `Página ${n}`,
    selecionarTodos: 'Selecionar todos desta página',
    selecionarLinha: (nome: string) => `Selecionar ${nome}`,
    selecionados: (n: number) => (n === 1 ? '1 selecionado' : `${n} selecionados`),
    acoes: 'Ações',
    maisAcoes: (nome: string) => `Mais ações para ${nome}`,
    ordenarPor: (coluna: string) => `Ordenar por ${coluna}`,
    breadcrumb: 'Você está em',
    inicio: 'Painel',
    carregando: 'Carregando lista…',
    carregandoPagina: 'Carregando página…',
  },

  confirmacao: {
    confirmar: 'Confirmar',
    cancelar: 'Cancelar',
    digiteParaConfirmar: (texto: string) => `Para confirmar, digite "${texto}"`,
    fecharJanela: 'Fechar janela',
  },

  toast: {
    regiao: 'Notificações',
    fechar: 'Fechar notificação',
  },

  demo: {
    aviso: 'Ambiente de demonstração — use apenas dados fictícios.',
    dadosTitulo: 'Dados de exemplo',
    dadosDescricao:
      'Apaga pacientes, médicos, consultas e atividades gravados neste navegador e volta aos dados de exemplo. As outras abas abertas são atualizadas.',
    restaurar: 'Restaurar dados de exemplo',
    restaurarTitulo: 'Restaurar dados de exemplo?',
    restaurarMensagem:
      'Todos os cadastros e consultas feitos neste navegador serão apagados. Esta ação não pode ser desfeita.',
    restaurarConfirmar: 'Apagar e restaurar',
    restaurados: 'Dados de exemplo restaurados',
    /** Fase 27 (27.2.2): com a API, quem restaura é a rotina da demonstração. */
    restaurarNoServidor:
      'Os dados de exemplo ficam no servidor e são restaurados todo dia, de madrugada, no ambiente de demonstração.',
    /** Fase 27 (27.2.3, D27): aviso único no primeiro acesso depois da troca. */
    servidorTitulo: 'Os dados de exemplo agora ficam no servidor',
    servidorMensagem:
      'O que estava salvo só neste navegador não foi levado (eram dados fictícios). As mudanças agora aparecem para todas as pessoas que usam a demonstração.',
    servidorEntendi: 'Entendi',
  },

  rota: {
    anuncio: (titulo: string) => `Página: ${titulo}`,
  },

  /** Fase 32 (BL-13, D37): rótulos curtos do documento (listas, selos, detalhe). */
  identificacao: {
    tipos: {
      cpf: 'CPF',
      cns: 'CNS',
      passaporte: 'Passaporte',
      rne: 'RNE/CRNM',
      sem_documento: 'Sem documento',
    },
    motivos: {
      recem_nascido: 'Recém-nascido',
      nao_identificado: 'Não identificado',
      outro: 'Sem documento',
    },
    nomeRecemNascido: (mae: string) => `RN de ${mae}`,
    nomeNaoIdentificado: (numero: string) => `Não identificado ${numero}`,
    parentescoMae: 'Mãe',
    /** Título e trilha da página de união (a rota fica no pacote inicial). */
    unirTitulo: 'Unir cadastros',
    unirLink: 'Unir',
  },
  pacientes: {
    titulo: 'Pacientes',
    descricaoLista: 'Cadastro de pacientes do hospital.',
    novo: 'Novo paciente',
    editar: 'Editar paciente',
    detalhe: 'Paciente',
    editarBreadcrumb: 'Editar',
    /** Fase 29: título da rota do relatório ao titular (BL-03.4). */
    titular: 'Relatório ao titular dos dados',
    buscar: 'Buscar por nome, CPF ou telefone',
    status: 'Situação',
    ativos: 'Ativos',
    inativos: 'Inativos',
    todos: 'Todos',
    ativo: 'Ativo',
    inativo: 'Inativo',
    legendaTabela: 'Lista de pacientes',
    colunas: {
      nome: 'Nome',
      cpf: 'Documento',
      idade: 'Idade',
      telefone: 'Telefone',
      convenio: 'Convênio',
      proximaConsulta: 'Próxima consulta',
      status: 'Situação',
    },
    anos: (n: number) => (n === 1 ? '1 ano' : `${n} anos`),
    possuiAlergias: 'Possui alergias',
    semConsulta: '—',
    nenhumCadastrado: 'Nenhum paciente cadastrado.',
    nenhumEncontrado: (termo: string) =>
      termo
        ? `Nenhum paciente encontrado para "${termo}".`
        : 'Nenhum paciente encontrado com estes filtros.',
    naoEncontradoDescricao: 'O cadastro pode ter sido excluído ou o endereço está incorreto.',
    voltarLista: 'Voltar para a lista de pacientes',
    acoes: {
      ver: 'Ver cadastro',
      editar: 'Editar',
      agendar: 'Agendar consulta',
      inativar: 'Inativar',
      reativar: 'Reativar',
      excluir: 'Excluir definitivamente',
    },
    // Formulário
    secoes: {
      dadosPessoais: 'Dados pessoais',
      responsavel: 'Responsável legal',
      responsavelDescricao: 'Obrigatório para menores de 18 anos.',
      contato: 'Contato',
      endereco: 'Endereço',
      enderecoDescricao: 'Opcional. Ao digitar o CEP, o endereço é preenchido automaticamente.',
      convenio: 'Convênio',
      clinicas: 'Informações clínicas',
      emergencia: 'Contato de emergência',
      emergenciaDescricao: 'Opcional.',
      consentimento: 'Consentimento (LGPD)',
    },
    campos: {
      nome: 'Nome completo',
      nomeSocial: 'Nome social',
      nomeSocialDica: 'Se preenchido, é o nome usado em listas, agenda e avisos.',
      cpf: 'CPF',
      dataNascimento: 'Data de nascimento',
      sexo: 'Sexo',
      telefone: 'Telefone',
      email: 'E-mail',
      cep: 'CEP',
      logradouro: 'Logradouro',
      numero: 'Número',
      complemento: 'Complemento',
      bairro: 'Bairro',
      cidade: 'Cidade',
      uf: 'UF',
      tipoConvenio: 'Tipo de atendimento',
      particular: 'Particular',
      convenio: 'Convênio',
      convenioNome: 'Nome do convênio',
      carteirinha: 'Número da carteirinha',
      validade: 'Validade da carteirinha',
      tipoSanguineo: 'Tipo sanguíneo',
      alergias: 'Alergias',
      /** Fase 33: as alergias saíram do formulário (lista estruturada no detalhe). */
      alergiasDica:
        'As alergias são registradas no detalhe do paciente, uma a uma, depois de salvar o cadastro.',
      observacoes: 'Observações',
      responsavelNome: 'Nome do responsável',
      responsavelCpf: 'CPF do responsável',
      parentesco: 'Parentesco',
      responsavelTelefone: 'Telefone do responsável',
      emergenciaNome: 'Nome',
      emergenciaTelefone: 'Telefone',
      emergenciaParentesco: 'Parentesco',
      consentimento:
        'O paciente (ou responsável) autoriza o uso dos dados para o atendimento, conforme a LGPD.',
      consentimentoRegistrado: (data: string) => `Consentimento registrado em ${data}.`,
    },
    sexos: {
      feminino: 'Feminino',
      masculino: 'Masculino',
      outro: 'Outro',
      nao_informado: 'Prefere não informar',
    },
    idadeCalculada: (n: number) => (n === 1 ? '1 ano' : `${n} anos`),
    menorDeIdade: 'Menor de idade: preencha o responsável legal.',
    convenioVencido: 'A validade da carteirinha já passou. Confira com o paciente.',
    cpfVerificando: 'Verificando CPF…',
    cep: {
      buscando: 'Buscando endereço…',
      encontrado: 'Endereço preenchido pelo CEP.',
    },
    salvar: 'Salvar',
    salvando: 'Salvando…',
    cancelar: 'Cancelar',
    cadastrado: 'Paciente cadastrado.',
    alteracoesSalvas: 'Alterações salvas.',
    avisoInativo: 'Este paciente está inativo. Você pode corrigir os dados normalmente.',
    alterarCpfTitulo: 'Alterar o CPF deste paciente?',
    alterarCpfMensagem: (de: string, para: string) => `O CPF será trocado de ${de} para ${para}.`,
    alterarCpf: 'Alterar CPF',
    concorrenciaTitulo: 'Cadastro alterado em outro lugar',
    recarregarDados: 'Recarregar dados',
    continuarEditando: 'Continuar editando',
    alteradoOutraAba:
      'Este cadastro foi alterado em outra aba. Recarregue para ver a versão atual antes de salvar.',
    // Detalhe
    nomeCivil: 'Nome civil',
    mostrarCpf: 'Mostrar CPF',
    ocultarCpf: 'Ocultar CPF',
    alergiasTitulo: 'Alergias',
    /** R-F15: campo vazio não é o mesmo que "sem alergias". */
    alergiasNaoInformadas: 'Alergias não informadas — confirme com a equipe',
    /** Fase 33 (R-AL2): registrado de propósito, diferente de "não informadas". */
    semAlergiasConhecidas: 'Sem alergias conhecidas (registrado)',
    /** Fase 33 (BL-18.4): o texto antigo ainda não revisado. */
    alergiasARevisar: 'Alergia não revisada',
    /** Título e trilha da lista "Pacientes com alergias a revisar" (a rota fica no pacote inicial). */
    alergiasARevisarTitulo: 'Pacientes com alergias a revisar',
    alergiasARevisarLink: 'Alergias a revisar',
    gravidadeAlergia: {
      leve: 'leve',
      moderada: 'moderada',
      grave: 'grave',
      anafilaxia: 'anafilaxia',
    },
    inativoDesde: (data: string, motivo?: string) =>
      motivo
        ? `Paciente inativo desde ${data} — motivo: ${motivo}`
        : `Paciente inativo desde ${data}`,
    cards: {
      dadosPessoais: 'Dados pessoais',
      responsavel: 'Responsável legal',
      contato: 'Contato e endereço',
      convenio: 'Convênio',
      clinicas: 'Informações clínicas',
      emergencia: 'Contato de emergência',
      proximas: 'Próximas consultas',
      historico: 'Histórico de consultas',
    },
    enderecoFormatado: (e: {
      logradouro: string;
      numero: string;
      complemento?: string;
      bairro: string;
      cidade: string;
      uf: string;
      cep: string;
    }) =>
      `${e.logradouro}, ${e.numero}${e.complemento ? ` — ${e.complemento}` : ''} · ${e.bairro} · ${e.cidade}/${e.uf} · CEP ${e.cep}`,
    semProximas: 'Nenhuma consulta agendada.',
    semHistorico: 'Nenhuma consulta anterior.',
    consultaCom: (medico: string, departamento: string) => `${medico} · ${departamento}`,
    // Inativar / reativar / excluir
    inativarTitulo: (nome: string) => `Inativar ${nome}?`,
    inativarMensagem: (n: number) =>
      n === 0
        ? 'O paciente não aparecerá nas listas nem no agendamento. O histórico é mantido.'
        : n === 1
          ? '1 consulta futura será cancelada automaticamente.'
          : `${n} consultas futuras serão canceladas automaticamente.`,
    motivoInativacao: 'Motivo da inativação (opcional)',
    inativado: (n: number) =>
      n === 0
        ? 'Paciente inativado.'
        : n === 1
          ? 'Paciente inativado. 1 consulta cancelada.'
          : `Paciente inativado. ${n} consultas canceladas.`,
    verCanceladas: 'Ver consultas canceladas',
    reativarTitulo: (nome: string) => `Reativar ${nome}?`,
    reativarMensagem: 'O paciente volta a aparecer nas listas e no agendamento.',
    reativado: 'Paciente reativado. As consultas canceladas não foram restauradas.',
    excluirTitulo: 'Excluir o cadastro definitivamente?',
    excluirMensagem:
      'Esta ação não pode ser desfeita. Só é possível porque o paciente nunca teve consultas.',
    excluido: 'Cadastro excluído.',
  },

  medicos: {
    titulo: 'Médicos',
    descricaoLista: 'Corpo clínico, lotação e horários de atendimento.',
    novo: 'Novo médico',
    editar: 'Editar médico',
    detalhe: 'Médico',
    editarBreadcrumb: 'Editar',
    buscar: 'Buscar por nome ou CRM',
    departamento: 'Departamento',
    todosDepartamentos: 'Todos',
    legendaTabela: 'Lista de médicos',
    visualizacao: 'Visualização',
    tabela: 'Tabela',
    cartoes: 'Cartões',
    colunas: {
      nome: 'Nome',
      crm: 'CRM',
      departamento: 'Departamento',
      dias: 'Atendimento',
      consultasHoje: 'Consultas hoje',
      status: 'Situação',
    },
    nenhumCadastrado: 'Nenhum médico cadastrado.',
    nenhumEncontrado: (termo: string) =>
      termo
        ? `Nenhum médico encontrado para "${termo}".`
        : 'Nenhum médico encontrado com estes filtros.',
    naoEncontradoDescricao: 'O cadastro pode ter sido removido ou o endereço está incorreto.',
    voltarLista: 'Voltar para a lista de médicos',
    acoes: {
      ver: 'Ver cadastro',
      editar: 'Editar',
      verAgenda: 'Ver agenda',
      agendar: 'Agendar consulta',
      inativar: 'Inativar',
      reativar: 'Reativar',
    },
    tratamentos: { 'Dr.': 'Dr.', 'Dra.': 'Dra.' },
    secoes: {
      identificacao: 'Identificação',
      contato: 'Contato',
      lotacao: 'Lotação',
      disponibilidade: 'Disponibilidade',
      disponibilidadeDescricao:
        'Horários de atendimento em cada dia da semana (até 3 por dia). Definem os horários oferecidos no agendamento.',
    },
    campos: {
      tratamento: 'Tratamento',
      nome: 'Nome completo',
      nomeDica: 'Sem o "Dr." ou "Dra.", que vem do campo Tratamento.',
      crmNumero: 'Número do CRM',
      crmUf: 'UF do CRM',
      telefone: 'Telefone',
      email: 'E-mail',
      departamento: 'Departamento',
      dias: 'Dias de atendimento',
      inicio: 'Início do expediente',
      fim: 'Fim do expediente',
      temPausa: 'Tem pausa (ex.: almoço)',
      pausaInicio: 'Início da pausa',
      pausaFim: 'Fim da pausa',
      // Fase 31 (D36): janelas por dia da semana.
      horariosPorDia: 'Horários por dia',
      atende: 'Atende',
      inicioJanela: 'Início',
      fimJanela: 'Fim',
      janela: (dia: string, n: number, campo: string) => `${dia}, horário ${n}: ${campo}`,
      adicionarJanela: 'Adicionar horário',
      adicionarJanelaEm: (dia: string) => `Adicionar horário, ${dia}`,
      removerJanela: (dia: string, n: number) => `Remover o horário ${n}, ${dia}`,
      copiarDiasUteis: 'Copiar para terça a sexta',
      copiados: 'Horários da segunda copiados para terça a sexta.',
      duracao: 'Duração padrão da consulta',
      minutos: (n: number) => `${n} minutos`,
    },
    previa: {
      titulo: 'Prévia',
      semDias: 'Selecione os dias e os horários para ver a prévia.',
      pausa: (inicio: string, fim: string) => `pausa ${inicio}–${fim}`,
      horarios: (n: number, duracao: number) =>
        n === 1
          ? `1 horário de ${duracao} min por semana`
          : `${n} horários de ${duracao} min por semana`,
    },
    salvar: 'Salvar',
    salvando: 'Salvando…',
    cancelar: 'Cancelar',
    cadastrado: 'Médico cadastrado.',
    alteracoesSalvas: 'Alterações salvas.',
    avisoInativo: 'Este médico está inativo. Você pode corrigir os dados normalmente.',
    afetadasTitulo: 'Consultas fora do novo horário',
    afetadasMensagem: (n: number) =>
      n === 1
        ? '1 consulta futura ficará fora do novo horário. Ela não será alterada automaticamente.'
        : `${n} consultas futuras ficarão fora do novo horário. Elas não serão alteradas automaticamente.`,
    salvarMesmoAssim: 'Salvar mesmo assim',
    revisar: 'Revisar',
    salvasComAfetadas: (n: number) =>
      n === 1
        ? 'Alterações salvas. 1 consulta ficou fora do horário.'
        : `Alterações salvas. ${n} consultas ficaram fora do horário.`,
    verAfetadas: 'Ver consultas afetadas',
    concorrenciaTitulo: 'Cadastro alterado em outro lugar',
    recarregarDados: 'Recarregar dados',
    continuarEditando: 'Continuar editando',
    alteradoOutraAba:
      'Este cadastro foi alterado em outra aba. Recarregue para ver a versão atual antes de salvar.',
    // Detalhe
    cards: {
      contato: 'Contato',
      disponibilidade: 'Disponibilidade semanal',
      hoje: 'Agenda de hoje',
      semana: 'Próximos 7 dias',
      indicadores: 'Indicadores do mês',
    },
    gradeLegenda: 'Horário de atendimento por dia da semana',
    naoAtende: 'Não atende',
    naoAtendeHoje: 'Não atende hoje.',
    livresHoje: (n: number) => (n === 1 ? '1 horário livre' : `${n} horários livres`),
    semConsultasHoje: 'Nenhuma consulta hoje.',
    consultasNoDia: (n: number) => (n === 1 ? '1 consulta' : `${n} consultas`),
    indicadores: {
      consultas: 'Consultas no mês',
      taxaFaltas: 'Taxa de faltas',
      taxaFaltasDica: 'Faltas ÷ (concluídas + faltas)',
      cancelamentos: 'Cancelamentos',
    },
    inativoDesde: (data: string, motivo?: string) =>
      motivo ? `Médico inativo desde ${data} — motivo: ${motivo}` : `Médico inativo desde ${data}`,
    // Inativar / reativar
    inativarTitulo: (nome: string) => `Inativar ${nome}?`,
    inativarBloqueado: (n: number) =>
      n === 1
        ? 'Há 1 consulta futura agendada. Reagende ou cancele antes de inativar.'
        : `Há ${n} consultas futuras agendadas. Reagende ou cancele cada uma antes de inativar.`,
    inativarLiberado: 'Não há consultas futuras. O médico deixará de aparecer no agendamento.',
    consultasPendentes: 'Consultas futuras',
    reagendar: 'Reagendar',
    cancelarConsulta: 'Cancelar',
    // Nomes acessíveis completos dos botões de cada linha (começam pelo texto visível).
    reagendarRotulo: (paciente: string, quando: string) =>
      `Reagendar consulta de ${paciente} em ${quando}`,
    cancelarRotulo: (paciente: string, quando: string) =>
      `Cancelar consulta de ${paciente} em ${quando}`,
    motivoCancelamento: 'Motivo do cancelamento',
    confirmarCancelamento: 'Confirmar cancelamento',
    voltar: 'Voltar',
    consultaCancelada: 'Consulta cancelada.',
    motivoInativacao: 'Motivo da inativação (opcional)',
    inativado: 'Médico inativado.',
    reativarTitulo: (nome: string) => `Reativar ${nome}?`,
    reativarMensagem: 'O médico volta a aparecer nas listas e no agendamento.',
    reativado: 'Médico reativado.',
  },

  agenda: {
    titulo: 'Agenda',
    nova: 'Agendar consulta',
    detalhe: 'Consulta',
    editar: 'Reagendar consulta',
    editarBreadcrumb: 'Reagendar',
    hoje: 'Hoje',
    diaAnterior: 'Dia anterior',
    proximoDia: 'Próximo dia',
    escolherData: 'Data',
    todasAsDatas: 'Todas as datas',
    aPartirDeHoje: 'De hoje em diante',
    periodo: 'Período',
    periodos: { dia: 'Dia', futuras: 'Próximas', todas: 'Todas as datas' },
    medico: 'Médico',
    todosMedicos: 'Todos',
    departamento: 'Departamento',
    todosDepartamentos: 'Todos',
    status: 'Situação',
    todosStatus: 'Todas',
    pendentes: 'Pendentes de registro',
    filtroPaciente: (nome: string) => `Paciente: ${nome}`,
    removerFiltroPaciente: 'Remover filtro de paciente',
    visao: 'Organizar',
    porHorario: 'Por horário',
    porMedico: 'Por médico',
    resumo: {
      titulo: 'Resumo',
      total: 'Total',
      agendadas: 'Agendadas',
      concluidas: 'Concluídas',
      canceladas: 'Canceladas',
      faltas: 'Faltas',
      pendentes: 'Pendentes',
    },
    vazioDia: (data: string) => `Nenhuma consulta em ${data}.`,
    vazioFiltros: 'Nenhuma consulta com estes filtros.',
    legendaLista: 'Consultas',
    aguardandoRegistro: 'Aguardando registro',
    // Fase 31 (BL-10.3)
    emBloqueio: 'Em bloqueio: reagendar',
    emBloqueioDetalhe:
      'A agenda do médico está bloqueada neste horário. Reagende ou cancele esta consulta.',
    atingidasAviso: (n: number) =>
      n === 1 ? '1 consulta em período bloqueado' : `${n} consultas em período bloqueado`,
    verAtingidas: 'Ver e reagendar',
    bloqueiosLink: 'Bloqueios',
    /** Fase 44 (BL-12): o resto dos textos fica em `pt-BR/espera.ts` (sob demanda). */
    esperaTitulo: 'Lista de espera',
    /** Fase 44 (BL-12.1): o que o agendamento usa (no pacote inicial). */
    encaixeJustificado: (j: string) => `Encaixe: ${j}`,
    limiteEncaixes: (limite: number) =>
      limite === 0
        ? 'Os encaixes estão desligados. Escolha um horário livre.'
        : `O médico já tem ${limite === 1 ? '1 encaixe' : `${limite} encaixes`} neste dia. Escolha um horário livre ou outro dia.`,
    encaixeAgendado: (paciente: string, medico: string) => `Encaixe de ${paciente} com ${medico}`,
    bloqueiosTitulo: 'Bloqueios da agenda',
    possuiAlergias: 'Possui alergias',
    tipos: {
      primeira_vez: 'Primeira vez',
      retorno: 'Retorno',
      exame: 'Exame',
      teleconsulta: 'Teleconsulta',
    },
    acoes: {
      ver: 'Ver consulta',
      reagendar: 'Reagendar',
      cancelar: 'Cancelar consulta',
      concluir: 'Concluir',
      faltou: 'Faltou',
      agendarNovamente: 'Agendar novamente',
    },
    disponivelAPartir: (hora: string) => `Disponível a partir das ${hora}`,
    concluirTitulo: (paciente: string) => `Concluir a consulta de ${paciente}?`,
    faltouTitulo: (paciente: string) => `Registrar falta de ${paciente}?`,
    concluida: 'Consulta concluída.',
    faltaRegistrada: 'Falta registrada.',
    selecionarConsulta: (texto: string) => `Selecionar ${texto}`,
    selecionarTodas: 'Selecionar todas',
    lote: {
      selecionadas: (n: number) => (n === 1 ? '1 selecionada' : `${n} selecionadas`),
      concluir: 'Marcar como concluídas',
      faltou: 'Marcar falta',
      concluirTitulo: (n: number) =>
        n === 1 ? 'Marcar 1 consulta como concluída?' : `Marcar ${n} consultas como concluídas?`,
      faltouTitulo: (n: number) =>
        n === 1 ? 'Registrar falta em 1 consulta?' : `Registrar falta em ${n} consultas?`,
      concluidas: (n: number) =>
        n === 1 ? '1 consulta marcada como concluída.' : `${n} consultas marcadas como concluídas.`,
      faltas: (n: number) =>
        n === 1 ? 'Falta registrada em 1 consulta.' : `Falta registrada em ${n} consultas.`,
    },
    // Cancelamento (P11)
    cancelarTitulo: 'Cancelar consulta',
    motivoCancelamento: 'Motivo do cancelamento',
    sugestoesMotivo: [
      'Paciente desmarcou',
      'Médico indisponível',
      'Remarcação solicitada',
      'Agenda bloqueada',
      'Outro',
    ],
    sugestoes: 'Sugestões',
    confirmarCancelamento: 'Cancelar consulta',
    voltar: 'Voltar',
    cancelada: 'Consulta cancelada.',
    // Formulário (P9/P10)
    secoes: {
      paciente: 'Paciente',
      profissional: 'Médico e data',
      horario: 'Horário',
      detalhes: 'Detalhes',
    },
    campos: {
      paciente: 'Paciente',
      pacienteDica: 'Busque por nome, nome social ou CPF. Só pacientes ativos.',
      departamento: 'Departamento',
      departamentoDica: 'Opcional: filtra a lista de médicos.',
      medico: 'Médico',
      data: 'Data',
      tipo: 'Tipo de consulta',
      duracao: 'Duração',
      hora: 'Horário',
      motivo: 'Motivo da consulta',
    },
    cadastrarPaciente: 'Cadastrar novo paciente',
    resumoPaciente: (idade: string, convenio: string) => `${idade} · ${convenio}`,
    opcaoMedico: (nome: string, dias: string) => `${nome} — ${dias}`,
    naoAtendeNoDia: (medico: string, dia: string) => `${medico} não atende ${dia}.`,
    diasNaPreposicao: [
      'aos domingos',
      'às segundas',
      'às terças',
      'às quartas',
      'às quintas',
      'às sextas',
      'aos sábados',
    ],
    proximoAtendimento: (data: string) => `Próximo dia de atendimento: ${data}`,
    usarData: 'Usar esta data',
    sugestaoRetorno:
      'Sugerido "Retorno": o paciente teve consulta concluída com este médico nos últimos 30 dias.',
    minutos: (n: number) => `${n} min`,
    escolhaMedicoData: 'Escolha o médico e a data para ver os horários.',
    horariosDisponiveis: (n: number) => (n === 1 ? '1 horário livre' : `${n} horários livres`),
    semHorarios: 'Nenhum horário livre neste dia.',
    proximoDiaLivre: 'Próximo dia com horário livre',
    semProximoDia: 'Nenhum dia com horário livre nos próximos 60 dias.',
    horarioAtual: 'Horário atual',
    horarioInvalidado: (hora: string) =>
      `O horário ${hora} não está mais disponível. Escolha outro.`,
    motivosIndisponivel: {
      passado: 'Horário passado',
      pausa: 'Pausa',
      medico_ocupado: 'Ocupado',
      paciente_ocupado: 'Paciente já tem consulta',
      fora_expediente: 'Fora do expediente',
      bloqueio: 'Agenda bloqueada',
    },
    agendar: 'Agendar',
    salvarReagendamento: 'Salvar novo horário',
    salvando: 'Salvando…',
    cancelar: 'Cancelar',
    agendada: (quando: string, hora: string, medico: string) =>
      `Consulta agendada: ${quando} às ${hora} com ${medico}`,
    reagendada: (quando: string, hora: string) => `Consulta reagendada para ${quando} às ${hora}`,
    naoPodeAlterar: 'Esta consulta não pode mais ser reagendada.',
    semPacientes: 'Não há pacientes ativos. Cadastre um paciente para agendar.',
    semMedicos: 'Não há médicos ativos. Cadastre um médico para agendar.',
    cadastrarMedico: 'Cadastrar médico',
    pacienteFixo: 'O paciente não muda no reagendamento.',
    // Detalhe
    naoEncontradaDescricao: 'A consulta pode ter sido removida ou o endereço está incorreto.',
    voltarAgenda: 'Voltar para a agenda',
    tituloDetalhe: (paciente: string) => `Consulta de ${paciente}`,
    cards: {
      dados: 'Dados da consulta',
      historico: 'Histórico',
      paciente: 'Paciente',
      acoes: 'Ações',
    },
    campoData: 'Data',
    campoHorario: 'Horário',
    campoMedico: 'Médico',
    campoDepartamento: 'Departamento',
    campoTipo: 'Tipo',
    campoMotivo: 'Motivo',
    campoSituacao: 'Situação',
    campoMotivoCancelamento: 'Motivo do cancelamento',
    eventos: {
      agendada: 'Consulta agendada',
      reagendada: (de: string, para: string) => `Reagendada de ${de} para ${para}`,
      cancelada: 'Consulta cancelada',
      concluida: 'Consulta concluída',
      faltou: 'Falta registrada',
    },
    situacaoFinal: 'Consulta finalizada: não há ações disponíveis.',
  },

  /** Página interna /ui (somente em desenvolvimento) que mostra os componentes base. */
  vitrine: {
    titulo: 'Componentes de UI',
    descricao: 'Página interna de desenvolvimento com todas as variantes dos componentes base.',
    botoes: 'Botões',
    primario: 'Primário',
    contorno: 'Contorno',
    suave: 'Suave',
    pequeno: 'Pequeno',
    desabilitado: 'Desabilitado',
    cards: 'Cards',
    cardPadrao: 'Card padrão',
    cardPerigo: 'Card de perigo',
    conteudoCard: 'Conteúdo do card.',
    progresso: 'Barras de progresso',
    badges: 'Badges',
    estados: 'Estados',
    carregando: 'Carregando',
    vazio: 'Vazio',
    erro: 'Erro',
    // Fase 9
    formulario: 'Campos de formulário',
    formularioDescricao: 'Estados: normal, erro, desabilitado e somente leitura.',
    mascaras: 'Campos com máscara',
    escolhas: 'Seleção',
    combobox: 'Busca com sugestões (combobox)',
    pacienteRotulo: 'Paciente',
    pacienteDica: 'Digite parte do nome ou do CPF.',
    nome: 'Nome completo',
    nomeDica: 'Como está no documento.',
    nomeErro: 'Informe nome e sobrenome',
    desabilitadoValor: 'Campo desabilitado',
    somenteLeitura: 'Somente leitura',
    somenteLeituraValor: 'Valor que não pode ser alterado',
    observacoes: 'Observações',
    uf: 'UF',
    cpf: 'CPF',
    telefone: 'Telefone',
    cep: 'CEP',
    aceite: 'Li e aceito o termo de consentimento (LGPD)',
    aceiteDescricao: 'Obrigatório para o cadastro.',
    convenio: 'Convênio',
    particular: 'Particular',
    convenioPlano: 'Plano de saúde',
    resumoErros: 'Resumo de erros',
    listagem: 'Listagem',
    buscarPacientes: 'Buscar por nome, CPF ou telefone',
    status: 'Situação',
    ativos: 'Ativos',
    inativos: 'Inativos',
    todos: 'Todos',
    colunaNome: 'Nome',
    colunaCpf: 'CPF',
    colunaIdade: 'Idade',
    colunaConvenio: 'Convênio',
    anos: (n: number) => `${n} anos`,
    acaoVer: 'Ver detalhes',
    acaoEditar: 'Editar',
    acaoInativar: 'Inativar',
    estadosTabela: 'Estados da tabela',
    descricaoLista: 'Lista de descrição',
    feedback: 'Modal, confirmação e notificações',
    abrirModal: 'Abrir modal',
    modalTitulo: 'Exemplo de janela',
    modalTexto: 'O foco fica preso aqui dentro até a janela ser fechada.',
    confirmarSimples: 'Confirmação simples',
    confirmarPerigo: 'Confirmação de perigo',
    confirmarTexto: 'Confirmação digitando texto',
    confirmacaoTitulo: 'Inativar paciente?',
    confirmacaoMensagem: '2 consultas futuras serão canceladas.',
    exclusaoTitulo: 'Excluir paciente definitivamente?',
    respostaConfirmou: 'Confirmou',
    respostaCancelou: 'Cancelou',
    toastSucesso: 'Notificação de sucesso',
    toastAviso: 'Notificação de aviso',
    toastErro: 'Notificação de erro',
    toastSucessoTexto: 'Paciente cadastrado com sucesso.',
    toastAvisoTexto: '2 consultas ficaram fora do novo horário.',
    toastErroTexto: 'Não foi possível salvar. Tente novamente.',
    verConsultas: 'Ver consultas',
    excluir: 'Excluir',
    textoExclusao: 'EXCLUIR',
  },

  /**
   * Títulos e breadcrumbs das rotas da farmácia (o roteador fica no pacote inicial).
   * "Controlados" e não o nome completo do livro: o nome completo é marcador do D16.
   */
  rotasFarmacia: {
    novoMedicamento: 'Novo medicamento',
    medicamento: 'Medicamento',
    editar: 'Editar',
    entrada: 'Entrada de lote',
    dispensar: 'Dispensar',
    dispensacao: 'Dispensação',
    movimentacoes: 'Movimentações',
    vencimentos: 'Vencimentos',
    controlados: 'Controlados',
  },

  /** Títulos e breadcrumbs das rotas da emergência (o roteador fica no pacote inicial). */
  /** Fase 36: título da aba do relatório aberto. */
  rotasRelatorios: { relatorio: 'Relatório' },
  rotasEmergencia: {
    chegada: 'Registrar chegada',
    historico: 'Histórico',
    atendimento: 'Atendimento',
    triagem: 'Triagem',
  },

  /** Títulos e breadcrumbs das rotas de leitos (o roteador fica no pacote inicial). */
  rotasLeitos: {
    internar: 'Internar paciente',
    internacoes: 'Internações',
    internacao: 'Internação',
    editar: 'Editar internação',
    editarBreadcrumb: 'Editar',
    leito: 'Leito',
    /** Fase 34 (BL-30). */
    estrutura: 'Estrutura hospitalar',
    estruturaBreadcrumb: 'Estrutura',
    /** Fase 48 (BL-21.3). */
    aprazamento: 'Plano de cuidados',
  },

  paginas: {
    emConstrucao: 'Esta página será implementada em breve.',
    emConstrucaoDetalhe:
      'Por enquanto, apenas o Painel está disponível. Use o menu para voltar a ele.',
    naoEncontrada: 'Página não encontrada',
    voltarPainel: 'Voltar para o Painel',
  },
} as const;

export type Textos = typeof t;
