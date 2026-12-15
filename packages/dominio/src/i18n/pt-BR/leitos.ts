/**
 * Textos da Gestão de leitos (D16). Importado só pelas páginas e serviços do módulo,
 * para não entrar no pacote inicial (verificado por `npm run pacote:medir`).
 */
import type {
  MotivoIncompatibilidade,
  OrigemInternacao,
  PerfilLeito,
  Precaucao,
  StatusLeito,
  StatusSolicitacao,
  TipoAlta,
  TipoEventoInternacao,
  TipoHigienizacao,
} from '../../types';

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export const tl = {
  titulo: 'Gestão de leitos',
  abas: { mapa: 'Mapa', internacoes: 'Internações', aprazamento: 'Plano de cuidados' },
  internarPaciente: 'Internar paciente',
  /** Fase 34: link para a estrutura hospitalar. */
  estrutura: 'Estrutura',
  internarNesteLeito: 'Internar neste leito',

  status: {
    livre: 'Livre',
    ocupado: 'Ocupado',
    reservado: 'Reservado',
    higienizacao: 'Em higienização',
    bloqueado: 'Bloqueado',
    desativado: 'Desativado',
  } satisfies Record<StatusLeito, string>,

  perfis: { adulto: 'Adulto', pediatrico: 'Pediátrico' } satisfies Record<PerfilLeito, string>,

  precaucoes: {
    padrao: 'Padrão',
    contato: 'Contato',
    goticulas: 'Gotículas',
    aerossois: 'Aerossóis',
  } satisfies Record<Precaucao, string>,

  higienizacao: {
    terminal: 'Higienização terminal',
    isolamento: 'Higienização de isolamento',
  } satisfies Record<TipoHigienizacao, string>,

  origens: {
    emergencia: 'Emergência',
    eletiva: 'Eletiva',
    transferencia_externa: 'Transferência de outro hospital',
  } satisfies Record<OrigemInternacao, string>,

  tiposAlta: {
    melhorada: 'melhorada',
    a_pedido: 'a pedido',
    transferencia: 'transferência para outro hospital',
    obito: 'óbito',
  } satisfies Record<TipoAlta, string>,

  statusSolicitacao: {
    pendente: 'Pendente',
    reservada: 'Leito reservado',
    atendida: 'Atendida',
    cancelada: 'Cancelada',
  } satisfies Record<StatusSolicitacao, string>,

  eventos: {
    internada: 'Internação',
    transferida: 'Transferência',
    responsavel_alterado: 'Médico responsável alterado',
    previsao_alterada: 'Previsão de alta alterada',
    precaucao_alterada: 'Precaução alterada',
    motivo_alterado: 'Motivo alterado',
    diagnostico_alterado: 'CID alterado',
    alta: 'Alta',
    alta_desfeita: 'Alta desfeita',
  } satisfies Record<TipoEventoInternacao, string>,

  incompatibilidade: {
    situacao: 'Leito não está livre',
    perfil: 'Perfil do leito diferente da idade do paciente',
    isolamento: 'Leito sem isolamento',
    setor: 'Fora do setor desejado',
  } satisfies Record<MotivoIncompatibilidade, string>,

  motivosTransferencia: [
    'Piora clínica (UTI)',
    'Melhora (sai da UTI)',
    'Isolamento',
    'Pedido do paciente',
  ],
  motivosBloqueio: ['Manutenção', 'Equipamento com defeito', 'Reforma'],

  /** Mensagens das regras verificadas pelo serviço (R-L). */
  regras: {
    leitoNaoLivre: 'O leito escolhido não está livre.',
    leitoReservadoOutra: 'Este leito está reservado para outro pedido.',
    perfilIncompativel:
      'O perfil do leito não combina com a idade do paciente. Para usar mesmo assim, escreva a justificativa.',
    semIsolamento:
      'A precaução exige leito de isolamento. Para usar mesmo assim, escreva a justificativa.',
    observacaoSoEmergencia: 'Leitos de observação são usados só pela emergência.',
    /** Fase 34: o setor escolhido não existe, está desativado ou não é de internação. */
    setorNaoInternacao: 'Escolha um setor de internação ativo.',
    internacaoEncerrada: 'Esta internação já foi encerrada.',
    internacaoAtiva: 'Esta internação ainda está ativa.',
    emAtendimentoUsePedido:
      'O paciente está em atendimento na emergência: interne pelo pedido de leito do atendimento.',
    inicioFuturo: 'O início não pode estar no futuro.',
    inicioMuitoAntigo: (horas: number) => `O início pode ser no máximo ${horas} h antes de agora.`,
    altaAntesInicio: 'A alta não pode ser antes do início da internação.',
    altaFutura: 'A alta não pode estar no futuro.',
    previsaoAntesInicio: 'A previsão de alta não pode ser antes do início.',
    bloquearSoLivre: 'Só é possível bloquear um leito livre ou em higienização.',
    leitoOriginalOcupado:
      'O leito original já foi ocupado. Transfira o paciente para outro leito com "Internar novamente".',
    mesmoLeito: 'Escolha um leito diferente do atual.',
    solicitacaoFechada: 'Este pedido de leito não está mais em aberto.',
    precaucaoSemIsolamento:
      'O leito atual não tem isolamento. Transfira o paciente ou escreva a justificativa.',
    dataPrevistaInvalida: (dias: number) => `A data prevista deve ser de hoje até ${dias} dias.`,
  },

  /** Textos usados na tela e nos avisos (Fase 17). */
  avisos: {
    internado: (nome: string, leito: string) => `${nome} internado(a) no leito ${leito}`,
    transferido: (de: string, para: string) => `Transferido de ${de} para ${para}`,
    altaRegistrada: (leito: string) => `Alta registrada. Leito ${leito} em higienização`,
    altaDesfeita: 'Alta desfeita. O paciente voltou ao leito.',
    podeDesfazerAte: (hora: string) => `Pode ser desfeita até ${hora}`,
    higienizacaoConcluida: (n: number) => plural(n, '1 leito liberado', `${n} leitos liberados`),
    leitosQueMudaram: (n: number) =>
      plural(
        n,
        '1 leito mudou de situação e foi ignorado',
        `${n} leitos mudaram de situação e foram ignorados`,
      ),
    previsaoLeitos: (n: number) => `Previsão: +${n} ${plural(n, 'leito', 'leitos')} em 24 h`,
    diaInternacao: (n: number) => `Dia ${n} de internação`,
    permanencia: (n: number) => `Permanência: ${n} ${plural(n, 'dia', 'dias')}`,
    altaPrevistaVencida: 'Alta prevista vencida',
    altaPrevistaHoje: 'Alta prevista para hoje',
    liberacaoVencida: 'Liberação prevista vencida',
    consultasDuranteInternacao: (n: number) =>
      plural(
        n,
        '1 consulta agendada durante a internação',
        `${n} consultas agendadas durante a internação`,
      ),
    registroArquivado: 'Registro arquivado',
  },

  /** Cartão do leito no mapa (16.7). */
  cartao: {
    /** Nome acessível do link: "UTI-03, em higienização há 40 min". */
    nome: (codigo: string, situacao: string, detalhe?: string) =>
      [codigo, situacao, detalhe].filter(Boolean).join(', '),
    ha: (tempo: string) => `há ${tempo}`,
    alergia: 'Alergia',
    alergiaLeitor: 'com alergia registrada',
    precaucao: (p: string) => `Precaução: ${p}`,
    reservadoPara: (nome: string) => `Reservado para ${nome}`,
    pacienteLeitor: (nome: string, idade?: number) =>
      idade === undefined ? nome : `${nome}, ${idade} anos`,
    concluir: 'Concluir',
    concluirLeitor: (codigo: string) => `Concluir higienização do leito ${codigo}`,
    internar: 'Internar',
    internarLeitor: (codigo: string) => `Internar no leito ${codigo}`,
    verDetalhe: 'Ver detalhe do leito',
    bloquear: 'Bloquear',
    desbloquear: 'Desbloquear',
    transferir: 'Transferir',
    darAlta: 'Dar alta',
    cancelarReserva: 'Cancelar reserva',
  },

  /** Destaques de tempo (R-L9, R-L13, R-L14). */
  destaques: {
    higienizacaoDestaque: 'Acima do tempo de referência',
    higienizacaoAlerta: 'Higienização atrasada',
    reservaLonga: 'Reserva há mais de 2 h',
  },

  /** Seletor de leito (16.8, A11). */
  seletor: {
    rotulo: 'Leito',
    sugerido: 'Sugerido',
    livres: (n: number) => plural(n, '1 leito compatível', `${n} leitos compatíveis`),
    usarMesmoAssim: 'Usar mesmo assim (leito de perfil ou isolamento diferente)',
    usarMesmoAssimDica: 'Mostra os leitos livres que só não combinam por perfil ou isolamento.',
    justificativa: 'Justificativa da exceção',
    justificativaDica: 'De 10 a 300 caracteres. Fica registrada no histórico da internação.',
    nenhumCompativel: 'Nenhum leito livre compatível com o paciente.',
    excecao: 'Exceção',
    opcaoLeitor: (codigo: string, extras: string[]) => [codigo, ...extras].join(', '),
  },

  /** Telas da Fase 17. */
  abasRotulo: 'Seções da Gestão de leitos',
  setor: 'Setor',
  situacao: 'Situação',
  perfil: 'Perfil',
  todos: 'Todos',
  todas: 'Todas',
  qualquerSetor: 'Qualquer setor',
  soIsolamento: 'Só leitos de isolamento',
  isolamento: 'Isolamento',
  sim: 'Sim',
  nao: 'Não',
  quarto: (q: string) => `Quarto ${q}`,
  voltarMapa: 'Voltar para o mapa',
  voltarInternacoes: 'Voltar para as internações',
  verMapa: 'Ver mapa',
  verPaciente: 'Ver paciente',
  verNaAgenda: 'Ver na agenda',
  desfazer: 'Desfazer',
  cancelar: 'Cancelar',
  voltar: 'Voltar',
  salvando: 'Salvando…',

  mapa: {
    descricao: 'Ocupação, higienização, bloqueios e pedidos de leito.',
    resumoRotulo: 'Resumo dos leitos',
    ocupados: (total: number, p: number) => `/${total} (${p}%)`,
    livres: 'Livres',
    higienizacao: 'Em higienização',
    bloqueados: 'Bloqueados',
    reservados: 'Reservados',
    previsao: 'Previsão em 24 h',
    previsaoComplemento: 'leitos',
    buscarPaciente: 'Buscar paciente no mapa',
    buscarPacientePlaceholder: 'Nome do paciente internado',
    achados: (n: number) =>
      plural(n, '1 leito encontrado e destacado', `${n} leitos encontrados e destacados`),
    naoInternado: (termo: string) => `"${termo}" não está internado em nenhum leito.`,
    nenhumComFiltros: 'Nenhum leito com esses filtros.',
    setorTitulo: (setor: string, ocupados: number, operacionais: number) =>
      `${setor} — ${ocupados} de ${operacionais} ocupados`,
    concluirSetor: (n: number) => `Concluir todas do setor (${n})`,
    concluirSetorTitulo: (setor: string) =>
      `Concluir a higienização de todos os leitos de ${setor}?`,
    concluirSetorMensagem: (codigos: string) => `Leitos: ${codigos}.`,
    concluir: 'Concluir',
  },

  solicitacoes: {
    titulo: 'Pedidos de leito',
    tituloContagem: (n: number) => `Pedidos de leito (${n})`,
    nova: 'Nova solicitação',
    vazio: 'Nenhum pedido de leito em aberto.',
    emergencia: (numero: string) => `Emergência ${numero}`,
    eletiva: (data: string) => `Eletiva para ${data}`,
    destino: (setor: string, precaucao: string) => `${setor} · ${precaucao}`,
    leitoReservado: (codigo: string) => `Leito ${codigo} reservado`,
    pendente: 'Aguardando leito',
    esperaLonga: 'Aguardando há mais de 4 h',
    reservar: 'Reservar',
    trocarLeito: 'Trocar leito',
    internar: 'Internar',
    cancelarReserva: 'Cancelar reserva',
    cancelarPedido: 'Cancelar pedido',
    acoesDe: (nome: string) => `Ações do pedido de ${nome}`,
    anuncioNova: (nome: string, setor: string) => `Novo pedido de leito: ${nome}, ${setor}`,
    reservarTitulo: (nome: string) => `Reservar leito para ${nome}`,
    reservado: (codigo: string) => `Leito ${codigo} reservado`,
    reservaCancelada: 'Reserva cancelada. O leito voltou a ficar livre.',
    cancelarTitulo: (nome: string) => `Cancelar o pedido de leito de ${nome}?`,
    cancelarDescricao:
      'Se o pedido veio da emergência, o atendimento volta para a situação anterior.',
    motivoCancelamento: 'Motivo do cancelamento',
    pedidoCancelado: 'Pedido de leito cancelado',
    cancelarReservaTitulo: (codigo: string) => `Cancelar a reserva do leito ${codigo}?`,
    cancelarReservaMensagem: 'O pedido continua em aberto, aguardando outro leito.',
    eletivaTitulo: 'Pedir leito (internação eletiva)',
    eletivaDescricao: 'O pedido entra no painel de pedidos do mapa, com prioridade verde.',
    dataPrevista: 'Data prevista',
    prioridade: 'Prioridade',
    prioridadeVerde: 'Verde — pouco urgente',
    prioridadeAmarelo: 'Amarelo — urgente (exige justificativa)',
    justificativaPrioridade: 'Justificativa da prioridade',
    pedir: 'Pedir leito',
    pedido: (nome: string) => `Pedido de leito registrado para ${nome}`,
  },

  internar: {
    descricao: 'Internação eletiva, por transferência de outro hospital ou pelo pedido de leito.',
    secoes: {
      paciente: 'Paciente',
      origem: 'Origem e precaução',
      leito: 'Leito',
      responsavel: 'Responsável e motivo',
    },
    campos: {
      paciente: 'Paciente',
      origem: 'Origem',
      hospitalOrigem: 'Hospital de origem',
      precaucao: 'Precaução',
      setorDesejado: 'Setor desejado',
      medico: 'Médico responsável',
      motivo: 'Motivo da internação',
      motivoDica: 'Diagnóstico ou motivo de entrada (3 a 300 caracteres).',
      inicio: 'Início',
      inicioDica: 'Pode ser registrado até 24 h depois.',
      previsaoAlta: 'Previsão de alta',
    },
    pelaSolicitacao: (origem: string) => `Pelo pedido de leito: ${origem}`,
    escolhaPaciente: 'Escolha o paciente para ver os leitos compatíveis.',
    consultasProximas: (n: number) =>
      plural(
        n,
        '1 consulta agendada nos próximos 7 dias',
        `${n} consultas agendadas nos próximos 7 dias`,
      ),
    jaInternado: (leito: string) => `Este paciente já está internado no leito ${leito}.`,
    emAtendimento: (numero: string) =>
      `Este paciente está em atendimento na emergência (${numero}). Interne pelo pedido de leito do atendimento.`,
    abrir: 'Abrir',
    leitoDaUrlIncompativel: (codigo: string) =>
      `O leito ${codigo} não serve para este paciente e foi desmarcado. Escolha outro.`,
    leitoOcupado: 'Este leito acabou de ser ocupado. Os leitos foram atualizados; escolha outro.',
    pedirLeito: 'Pedir leito (eletiva)',
    internar: 'Internar',
    copiadoDe: 'Dados copiados da internação anterior. Confira antes de salvar.',
  },

  lista: {
    descricao: 'Internações ativas e encerradas nos últimos 30 dias.',
    legenda: 'Internações',
    buscar: 'Buscar por paciente ou leito',
    ativas: 'Ativas',
    encerradas: 'Encerradas (30 dias)',
    medico: 'Médico',
    altaPrevista: 'Alta prevista',
    altaHoje: 'Para hoje',
    altaVencida: 'Vencida',
    colunas: {
      paciente: 'Paciente',
      leito: 'Leito',
      setor: 'Setor',
      medico: 'Médico',
      dia: 'Permanência',
      previsao: 'Previsão de alta',
      alta: 'Alta',
      precaucao: 'Precaução',
    },
    vencida: 'Vencida',
    hoje: 'Hoje',
    nenhuma: 'Nenhuma internação encontrada.',
    nenhumaAtiva: 'Nenhum paciente internado.',
  },

  detalhe: {
    titulo: (nome: string) => `Internação de ${nome}`,
    ativa: 'Ativa',
    encerrada: 'Encerrada',
    resumo: (leito: string, setor: string, dia: string) => `Leito ${leito} · ${setor} · ${dia}`,
    naoEncontradaDescricao: 'A internação pode ter sido arquivada ou o link está incorreto.',
    cards: {
      dados: 'Dados da internação',
      acoes: 'Ações',
      consultas: 'Consultas agendadas',
      historico: 'Histórico',
    },
    campos: {
      paciente: 'Paciente',
      idade: 'Idade',
      leito: 'Leito',
      setor: 'Setor',
      medico: 'Médico responsável',
      origem: 'Origem',
      hospitalOrigem: 'Hospital de origem',
      motivo: 'Motivo',
      precaucao: 'Precaução',
      inicio: 'Início',
      previsaoAlta: 'Previsão de alta',
      alta: 'Alta',
      hospitalDestino: 'Hospital de destino',
      observacao: 'Observação',
    },
    anos: (n: number) => plural(n, '1 ano', `${n} anos`),
    altaResumo: (tipo: string, quando: string) => `${tipo} em ${quando}`,
    semConsultas: 'Nenhuma consulta agendada durante a internação.',
    transferir: 'Transferir',
    darAlta: 'Dar alta',
    editar: 'Editar',
    desfazerAlta: 'Desfazer alta',
    internarNovamente: 'Internar novamente',
    desfazerAte: (hora: string) => `A alta pode ser desfeita até ${hora}.`,
    eventoDetalhe: {
      leito: (codigo: string) => `Leito ${codigo}`,
      deParaLeito: (de: string, para: string) => `${de} → ${para}`,
      dePara: (de: string, para: string) => `${de} → ${para}`,
      motivo: (m: string) => `Motivo: ${m}`,
      justificativa: (j: string) => `Justificativa: ${j}`,
    },
  },

  dialogos: {
    transferirTitulo: (nome: string) => `Transferir ${nome}`,
    transferirDescricao: (leito: string) => `Leito atual: ${leito}`,
    destino: 'Leito de destino',
    motivoTransferencia: 'Motivo da transferência',
    sugestoes: 'Sugestões',
    transferir: 'Transferir',
    altaTitulo: (nome: string) => `Dar alta a ${nome}`,
    altaResumo: (leito: string, dias: string) => `Leito ${leito} · ${dias}`,
    tipoAlta: 'Tipo de alta',
    tiposAltaRotulo: {
      melhorada: 'Melhorada',
      a_pedido: 'A pedido',
      transferencia: 'Transferência para outro hospital',
      obito: 'Óbito',
    } satisfies Record<TipoAlta, string>,
    dataHora: 'Data e hora',
    hospitalDestino: 'Hospital de destino',
    observacao: 'Observação',
    registrarAlta: 'Registrar alta',
    obitoTitulo: (nome: string) => `Registrar óbito de ${nome}?`,
    obitoMensagem:
      'O cadastro do paciente será inativado e as consultas futuras serão canceladas. Desfazer a alta reativa o cadastro, mas as consultas canceladas não voltam.',
    registrarObito: 'Registrar óbito',
    consultasCanceladas: (n: number) =>
      plural(n, '1 consulta futura cancelada.', `${n} consultas futuras canceladas.`),
    desfazerTitulo: (nome: string) => `Desfazer a alta de ${nome}?`,
    desfazerDescricao: 'A alta continua no histórico, com o motivo da correção.',
    motivoCorrecao: 'Motivo da correção',
    desfazer: 'Desfazer alta',
    consultasNaoVoltam: 'O cadastro foi reativado. As consultas canceladas pelo óbito não voltam.',
    bloquearTitulo: (codigo: string) => `Bloquear o leito ${codigo}`,
    bloquearDescricao: 'O leito sai dos leitos operacionais até ser desbloqueado.',
    motivoBloqueio: 'Motivo do bloqueio',
    previsaoLiberacao: 'Previsão de liberação',
    bloquear: 'Bloquear',
    bloqueado: (codigo: string) => `Leito ${codigo} bloqueado`,
    desbloquearTitulo: (codigo: string) => `Desbloquear o leito ${codigo}?`,
    desbloquearMensagem: 'O leito volta a ficar livre.',
    desbloquear: 'Desbloquear',
    desbloqueado: (codigo: string) => `Leito ${codigo} liberado`,
    mudouSituacao: 'Este leito mudou de situação. A tela foi atualizada.',
  },

  editar: {
    descricao: (nome: string, leito: string) => `${nome} · leito ${leito}`,
    salvar: 'Salvar alterações',
    salvo: 'Internação atualizada',
    precaucaoSemIsolamento:
      'O leito atual não tem isolamento. Transfira o paciente ou escreva a justificativa para salvar.',
    transferirAgora: 'Transferir agora',
    justificativa: 'Justificativa',
    concorrenciaTitulo: 'Esta internação foi alterada em outra aba',
    recarregar: 'Recarregar',
    continuar: 'Continuar editando',
  },

  leito: {
    titulo: (codigo: string) => `Leito ${codigo}`,
    naoEncontradoDescricao: 'O endereço pode estar incorreto.',
    cards: {
      dados: 'Dados do leito',
      situacao: 'Situação atual',
      acoes: 'Ações',
      historico: 'Ocupação nos últimos 30 dias',
    },
    desde: 'Desde',
    ocupante: 'Ocupante',
    reservadoPara: 'Reservado para',
    motivoBloqueio: 'Motivo do bloqueio',
    previsaoLiberacao: 'Previsão de liberação',
    tipoHigienizacao: 'Tipo de higienização',
    semHistorico: 'Nenhuma internação neste leito nos últimos 30 dias.',
    periodo: (inicio: string, fim?: string) => (fim ? `${inicio} a ${fim}` : `${inicio} até agora`),
    atendimento: (numero: string) => `Atendimento ${numero} (observação)`,
    semAcoes: 'Nenhuma ação disponível para esta situação.',
  },
};
