/**
 * Fase 32 (BL-13) — Textos dos documentos, do recém-nascido, do não identificado, dos
 * duplicados (A20) e da união de cadastros. Fora do pacote inicial: só as telas e serviços
 * dessas ações carregam.
 */
import type { ConflitoUniao } from '../../utils/uniao';

export const tdoc = {
  // Formulário (BL-13.1)
  form: {
    tipo: 'Documento principal',
    tipoAjuda: 'O CPF é o padrão. Use outro documento só quando o paciente não tiver CPF.',
    numero: {
      cns: 'Número do CNS',
      passaporte: 'Número do passaporte',
      rne: 'Número do RNE/CRNM',
    },
    ajudaNumero: {
      cns: '15 dígitos, como impresso no cartão',
      passaporte: 'Letras e números, sem espaços',
      rne: 'Começa com uma letra (ex.: V1234567)',
    },
    paisEmissor: 'País emissor',
    motivo: 'Motivo',
    descricao: 'Descrição',
    descricaoAjuda: 'Sinais, roupas, circunstância — o que ajude a identificar depois.',
    idadeEstimada: 'A data de nascimento é estimada',
    horaNascimento: 'Hora do nascimento',
    documentoExistente: (nome: string) => `Este documento já é de ${nome}.`,
    abrirExistente: 'Abrir cadastro existente',
    unirComExistente: 'Unir com o cadastro existente',
    consentimentoPendente:
      'Este cadastro ainda não tem o consentimento registrado. Peça o aceite ao completar os dados.',
  },

  // Detalhe e selos
  selo: {
    semDocumento: 'Sem documento',
    recemNascido: 'Recém-nascido',
    naoIdentificado: 'Não identificado',
    unido: 'Unido',
    idadeEstimada: 'idade estimada',
  },
  detalhe: {
    documento: 'Documento',
    pais: 'País',
    mae: 'Mãe',
    filhos: 'Recém-nascidos',
    unidoA: 'Este cadastro foi unido a outro.',
    abrirUnido: 'Abrir o cadastro que ficou',
    identificar: 'Identificar',
    identificarAjuda:
      'Quando souber quem é, complete o cadastro com o documento. Se ele já tiver cadastro, una os dois.',
    hora: (hora: string) => `às ${hora}`,
  },

  // Recém-nascido (BL-13.2)
  rn: {
    acao: 'Cadastrar recém-nascido',
    titulo: 'Cadastrar recém-nascido',
    descricao: (mae: string) =>
      `O cadastro usa os dados de ${mae}: responsável, telefone, convênio e endereço.`,
    nome: 'Nome',
    nomeAjuda: (padrao: string) => `Em branco, fica "${padrao}". Pode ser trocado depois.`,
    consentimento: 'A responsável autorizou o tratamento dos dados do recém-nascido (LGPD).',
    confirmar: 'Cadastrar',
    sucesso: (nome: string) => `${nome} cadastrado.`,
  },

  // Não identificado (BL-13.3)
  ni: {
    acao: 'Cadastrar como não identificado',
    titulo: 'Cadastrar como não identificado',
    descricao:
      'Cria um cadastro "Não identificado" com a descrição, o sexo e a idade aproximada deste atendimento, e liga os dois. Quando a pessoa for identificada, complete o cadastro.',
    confirmar: 'Cadastrar e vincular',
    sucesso: (nome: string) => `${nome} cadastrado e vinculado ao atendimento.`,
  },

  // Duplicados (A20)
  duplicados: {
    titulo: 'Possíveis duplicados',
    descricao: 'Cadastros com o mesmo documento ou com nome parecido e a mesma data de nascimento.',
    motivo: {
      documento: 'Mesmo documento',
      nome_nascimento: (pct: number) => `Nome ${pct}% parecido, mesmo nascimento`,
    },
    comparar: 'Comparar e unir',
    nenhum: 'Nenhum cadastro parecido.',
    inativo: 'inativo',
  },

  // União (BL-13.4)
  uniao: {
    titulo: 'Unir cadastros',
    link: 'Unir',
    descricao:
      'Os registros do outro cadastro passam para o que fica. O outro fica inativo, com o aviso de que foi unido. Alergias e observações dos dois são somadas.',
    fica: 'Fica',
    sai: 'Será unido',
    trocar: 'Trocar qual fica',
    campo: 'Escolha campo a campo',
    usar: 'Usar',
    iguais: (n: number) => (n === 1 ? '1 campo igual nos dois' : `${n} campos iguais nos dois`),
    vazio: '—',
    somados: 'Somados',
    resumoTitulo: 'O que passa para o cadastro que fica',
    resumo: {
      consultas: (n: number) => (n === 1 ? '1 consulta' : `${n} consultas`),
      internacoes: (n: number) => (n === 1 ? '1 internação' : `${n} internações`),
      atendimentos: (n: number) =>
        n === 1 ? '1 atendimento de emergência' : `${n} atendimentos de emergência`,
      dispensacoes: (n: number) => (n === 1 ? '1 dispensação' : `${n} dispensações`),
      solicitacoes: (n: number) => (n === 1 ? '1 pedido de leito' : `${n} pedidos de leito`),
      filhos: (n: number) => (n === 1 ? '1 recém-nascido' : `${n} recém-nascidos`),
    },
    nadaAMover: 'Nenhum registro a mover.',
    conflitosTitulo: 'A união não pode ser feita agora',
    conflito: {
      internacao_ativa: 'Os dois cadastros têm internação ativa. Dê alta em uma antes de unir.',
      atendimento_aberto:
        'Os dois cadastros têm atendimento aberto na emergência. Encerre um antes de unir.',
      solicitacao_aberta:
        'Os dois cadastros têm pedido de leito em aberto. Cancele um antes de unir.',
      consultas_sobrepostas:
        'Os dois cadastros têm consultas agendadas no mesmo horário. Reagende uma antes de unir.',
    } satisfies Record<ConflitoUniao['tipo'], string>,
    confirmar: 'Unir cadastros',
    confirmarTitulo: 'Unir os cadastros?',
    confirmarMensagem: (outro: string, manter: string) =>
      `O cadastro de ${outro} ficará inativo e tudo o que é dele passa para ${manter}. Esta ação não pode ser desfeita pela tela.`,
    sucesso: (manter: string) => `Cadastros unidos. O paciente continua em ${manter}.`,
    escolherOutro: 'Escolha o cadastro a unir',
    escolherOutroAjuda: 'Busque pelo nome ou documento.',
    erros: {
      mesmo: 'Escolha dois cadastros diferentes.',
      jaUnido: 'Um dos cadastros já foi unido a outro.',
    },
  },
};
