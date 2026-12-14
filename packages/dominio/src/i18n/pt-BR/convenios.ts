/** Fase 45 (BL-14, D48) — Textos dos convênios, procedimentos (TUSS) e autorizações. */
import type { TipoConsulta } from '../../types/consulta';

const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);

export const tcv = {
  // ─────────── operadoras e planos (BL-14.1) ───────────
  aba: 'Convênios',
  titulo: 'Convênios',
  descricao:
    'Operadoras com o registro na ANS e os planos. Em cada plano, os procedimentos que exigem autorização prévia.',
  nova: 'Nova operadora',
  editar: 'Editar operadora',
  desativar: 'Desativar',
  reativar: 'Reativar',
  novoPlano: 'Novo plano',
  editarPlano: 'Editar plano',
  campos: {
    nome: 'Nome',
    registroAns: 'Registro na ANS',
    registroAnsDica: '6 dígitos, como na ANS.',
    planos: 'Planos',
    situacao: 'Situação',
    plano: 'Plano',
    planoAtivo: 'Plano ativo',
    exigemAutorizacao: 'Procedimentos que exigem autorização prévia',
    exigemAutorizacaoDica: 'Códigos TUSS, um por linha ou separados por vírgula.',
    pacientes: 'Pacientes',
    codigo: 'Código',
    descricao: 'Descrição',
  },
  ativa: 'Ativa',
  inativa: 'Desativada',
  ativo: 'Ativo',
  inativo: 'Desativado',
  semPlanos: 'Nenhum plano cadastrado.',
  vazio: 'Nenhuma operadora cadastrada.',
  legenda: (n: number) => `Operadoras: ${plural(n, 'cadastrada', 'cadastradas')}.`,
  legendaPlanos: (operadora: string) => `Planos de ${operadora}`,
  exigem: (n: number) =>
    n === 0 ? 'Nenhum exige autorização' : `${plural(n, 'exige', 'exigem')} autorização`,
  salva: (nome: string) => `Operadora ${nome} salva.`,
  planoSalvo: (nome: string) => `Plano ${nome} salvo.`,
  desativada: (nome: string) => `Operadora ${nome} desativada.`,
  reativada: (nome: string) => `Operadora ${nome} reativada.`,
  desativarTitulo: (nome: string) => `Desativar ${nome}?`,
  editarPlanoDe: (plano: string) => `Editar plano ${plano}`,
  desativarDescricao:
    'Os pacientes que já têm a carteirinha continuam com ela; a operadora não aparece para cadastros novos.',
  salvando: 'Salvando…',
  salvar: 'Salvar',

  // ─────────── conflitos e validação ───────────
  conflitos: {
    registroRepetido: 'Já existe uma operadora com este registro na ANS.',
    planoRepetido: 'Esta operadora já tem um plano com este nome.',
    operadoraInativa: 'Esta operadora está desativada. Escolha outra.',
    planoInativo: 'Este plano está desativado. Escolha outro.',
    operadoraNaoEncontrada: 'Operadora não encontrada.',
    planoNaoEncontrado: 'Plano não encontrado nesta operadora.',
    procedimentoInvalido: 'Código fora da tabela TUSS em vigor.',
    codigosInvalidos: (lista: string) => `Fora da tabela TUSS em vigor: ${lista}.`,
    codigosMalFormados: (lista: string) => `Códigos TUSS têm 8 dígitos: ${lista}.`,
    autorizacaoNaoExigida: 'Esta consulta não aguarda autorização.',
  },
  registroAnsInvalido: 'Informe os 6 dígitos do registro na ANS.',

  // ─────────── atividades ───────────
  atividades: {
    operadoraSalva: (nome: string) => `Convênio ${nome} atualizado`,
    autorizacaoInformada: (paciente: string) => `Autorização do convênio de ${paciente} informada`,
  },

  // ─────────── procedimentos (BL-14.3) ───────────
  abaProcedimentos: 'Procedimentos',
  procedimentosTitulo: 'Procedimentos (TUSS)',
  procedimentosDescricao:
    'A tabela de procedimentos da ANS e o procedimento que entra sozinho em cada tipo de consulta.',
  versaoTabela: (versao: string, n: number) =>
    `Tabela em vigor: ${versao} (${plural(n, 'código', 'códigos')}).`,
  amostraAviso:
    'Esta é a amostra que vem com o sistema (só consultas). O faturamento importa a tabela oficial da ANS com o comando tuss:importar.',
  consultarTabela: 'Consultar a tabela',
  buscar: 'Buscar procedimento',
  buscarDica: 'Código ou parte da descrição.',
  semResultado: 'Nenhum procedimento encontrado.',
  resultados: (n: number) => plural(n, 'procedimento encontrado', 'procedimentos encontrados'),
  padroesTitulo: 'Procedimento padrão por tipo de consulta',
  padraoDe: (tipo: string) => `Padrão para ${tipo}`,
  semPadrao: 'Sem padrão (escolher na consulta)',
  padroesSalvos: 'Procedimentos padrão salvos.',

  // ─────────── paciente (BL-14.2) ───────────
  operadora: 'Operadora',
  operadoraNaoCadastrada: 'Outra (não cadastrada)',
  nomeConvenioLivre: 'Nome do convênio',
  plano: 'Plano',
  semPlano: 'Sem plano',
  aRevisar: 'Convênio a revisar',
  aRevisarDica: (texto: string) =>
    `O convênio está como texto livre ("${texto}"). Escolha a operadora cadastrada.`,
  sugestao: (nome: string) => `Sugestão: ${nome}`,
  usarSugestao: (nome: string) => `Usar ${nome}`,
  carteirinha: 'Carteirinha',
  validade: 'Validade',
  vencidaEm: (data: string) => `Vencida em ${data}`,

  // ─────────── consulta (BL-14.3, BL-14.4) ───────────
  secaoConsulta: 'Convênio e procedimento',
  procedimento: 'Procedimento (TUSS)',
  vemPadrao: (codigo: string) => `Se ficar vazio: ${codigo} —`,
  procedimentoDica: 'Código de 8 dígitos. Vem o padrão do tipo de consulta.',
  procedimentoDesconhecido: 'Código fora da tabela em vigor.',
  carteirinhaVencida: (data: string) =>
    `A carteirinha do convênio vence em ${data}, antes desta consulta. Confira com o paciente.`,
  requerAutorizacao: (operadora: string, plano: string) =>
    `Requer autorização do convênio (${operadora}, ${plano}).`,
  numeroAutorizacao: 'Número da autorização',
  numeroAutorizacaoDica: 'Se ainda não tiver, a consulta fica "aguardando autorização".',
  aguardando: 'Aguardando autorização',
  autorizada: (numero: string) => `Autorização ${numero}`,
  informarAutorizacao: 'Informar autorização',
  informarTitulo: (paciente: string) => `Autorização do convênio de ${paciente}`,
  informada: 'Autorização informada.',
  autorizacaoCampo: 'Autorização',

  tipos: {
    primeira_vez: 'primeira vez',
    retorno: 'retorno',
    exame: 'exame',
    teleconsulta: 'teleconsulta',
  } satisfies Record<TipoConsulta, string>,
};
