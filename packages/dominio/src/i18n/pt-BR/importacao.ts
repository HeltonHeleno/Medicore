/** Fase 47 (BL-16, D50) — Textos da importação e da exportação em CSV. */
import type { ListaExportacao, TipoImportacao } from '../../types/importacao';

const n = (q: number, um: string, varios: string) =>
  `${q.toLocaleString('pt-BR')} ${q === 1 ? um : varios}`;

export const tim = {
  aba: 'Importação',
  titulo: 'Importar cadastros',
  descricao:
    'Baixe o modelo, preencha no Excel (ou outra planilha) e envie o arquivo em CSV. Antes de gravar, cada linha é conferida com as mesmas regras do formulário; só as linhas sem erro são gravadas.',
  tipos: {
    pacientes: 'Pacientes',
    medicos: 'Médicos',
  } satisfies Record<TipoImportacao, string>,
  tipo: 'O que importar',
  baixarModelo: 'Baixar o modelo',
  modeloBaixado: (nome: string) => `Modelo baixado: ${nome}`,
  arquivo: 'Arquivo CSV',
  arquivoDica: (max: number) =>
    `Até ${max.toLocaleString('pt-BR')} linhas. Separado por ponto e vírgula ou vírgula; UTF-8 ou o CSV do Excel.`,
  conferindo: 'Conferindo o arquivo…',
  trocarArquivo: 'Escolher outro arquivo',

  // ─────────── pré-visualização ───────────
  previa: 'Pré-visualização',
  resultado: 'Resultado da importação',
  resumo: (total: number, validas: number, invalidas: number) =>
    `${n(total, 'linha', 'linhas')}: ${n(validas, 'válida', 'válidas')} e ${n(invalidas, 'com erro', 'com erro')}.`,
  colunasIgnoradas: (cols: string[]) =>
    `Colunas que não estão no modelo e ficam de fora: ${cols.join(', ')}.`,
  soProblemas: (mostradas: number, total: number) =>
    `Mostrando ${n(mostradas, 'linha', 'linhas')} com erro ou aviso de ${total.toLocaleString('pt-BR')}. O relatório traz todas.`,
  semProblemas: 'Nenhuma linha com erro ou aviso.',
  colunas: {
    linha: 'Linha',
    nome: 'Nome',
    situacao: 'Situação',
    problemas: 'Erros',
    avisos: 'Avisos',
  },
  situacoes: {
    valida: 'Válida',
    invalida: 'Com erro',
    importada: 'Importada',
    recusada: 'Não importada',
  },
  importar: (q: number) => `Importar ${n(q, 'linha válida', 'linhas válidas')}`,
  nadaParaImportar: 'Nenhuma linha válida para importar.',
  confirmarTitulo: 'Importar os cadastros?',
  confirmarTexto: (q: number, tipo: TipoImportacao) =>
    `${n(q, 'cadastro', 'cadastros')} de ${tim.tipos[tipo].toLowerCase()} ${q === 1 ? 'será gravado' : 'serão gravados'} de uma vez. As linhas com erro ficam de fora. A importação fica na auditoria.`,
  importando: 'Importando…',
  importadas: (q: number) => `${n(q, 'cadastro importado', 'cadastros importados')}.`,
  importadasComFalha: (q: number, falhas: number) =>
    `${n(q, 'cadastro importado', 'cadastros importados')}; ${n(falhas, 'linha não pôde', 'linhas não puderam')} ser gravada${falhas === 1 ? '' : 's'} (veja o relatório).`,
  baixarRelatorio: 'Baixar o relatório',
  relatorioBaixado: (nome: string) => `Relatório baixado: ${nome}`,
  falhaLeitura: 'Não foi possível ler o arquivo. Confira se é um CSV.',

  // ─────────── problemas do arquivo ───────────
  arquivoVazio: 'O arquivo está vazio.',
  semDados: 'O arquivo só tem o cabeçalho. Preencha as linhas abaixo dele.',
  faltamColunas: (cols: string[]) =>
    `Faltam as colunas ${cols.join(', ')}. Use o cabeçalho do modelo.`,
  linhasDemais: (max: number, total: number) =>
    `O arquivo tem ${total.toLocaleString('pt-BR')} linhas; o limite é ${max.toLocaleString('pt-BR')}. Divida em mais de um arquivo.`,
  grandeDemais: 'O arquivo é grande demais. Divida em mais de um arquivo.',

  // ─────────── problemas da linha ───────────
  semDocumento: 'Informe o CPF ou outro documento (CNS, passaporte ou RNE).',
  tipoDocumentoInvalido: 'Use CNS, Passaporte ou RNE.',
  sexoInvalido: 'Use Feminino, Masculino, Outro ou Prefere não informar.',
  tratamentoInvalido: 'Use Dr. ou Dra.',
  departamentoInvalido: (opcoes: string) => `Departamento não encontrado. Use: ${opcoes}.`,
  duracaoInvalida: (opcoes: string) => `Use ${opcoes} minutos.`,
  horarioInvalido: 'Use o formato 08:00-12:00 (mais de um horário separado por espaço).',
  planoNaoEncontrado: (operadora: string) =>
    `Plano não encontrado na operadora ${operadora}. Confira o nome do plano em Configurações › Convênios.`,
  planoObrigatorio: (operadora: string) => `Informe o plano da operadora ${operadora}.`,
  operadoraNaoCadastrada:
    'Operadora não cadastrada: o convênio fica "a revisar" até ser ligado a uma operadora.',
  documentoJaCadastrado: (nome: string) => `Já existe um cadastro com este documento (${nome}).`,
  documentoRepetido: (linha: number) => `O documento repete o da linha ${linha}.`,
  possivelDuplicado: (nome: string) =>
    `Pode ser o mesmo paciente que ${nome} (nome parecido e mesma data de nascimento).`,
  possivelDuplicadoLinha: (linha: number) =>
    `Pode ser o mesmo paciente da linha ${linha} (nome parecido e mesma data de nascimento).`,
  crmJaCadastrado: 'Já existe um médico com este CRM.',
  crmRepetido: (linha: number) => `O CRM repete o da linha ${linha}.`,
  emailJaCadastrado: 'Já existe um médico com este e-mail.',
  emailRepetido: (linha: number) => `O e-mail repete o da linha ${linha}.`,
  disponibilidade: 'Dias e horários',

  // ─────────── atividade ───────────
  atividade: (q: number, tipo: TipoImportacao) =>
    `${n(q, 'cadastro', 'cadastros')} de ${tim.tipos[tipo].toLowerCase()} importado${q === 1 ? '' : 's'} (CSV)`,

  // ─────────── exportação (BL-16.3) ───────────
  exportar: 'Exportar',
  exportarDica: 'Baixa a lista em CSV, com os filtros da tela.',
  exportando: 'Exportando…',
  exportado: (nome: string) => `Lista baixada: ${nome}`,
  exportadoAuditoria: (nome: string) => `Lista baixada: ${nome}. A exportação fica na auditoria.`,
  falhaExportar: 'Não foi possível exportar a lista. Tente de novo.',
  arquivos: {
    pacientes: 'pacientes',
    medicos: 'medicos',
    consultas: 'consultas',
  } satisfies Record<ListaExportacao, string>,
  colunasPaciente: {
    nome: 'Nome',
    nomeSocial: 'Nome social',
    documento: 'Documento',
    dataNascimento: 'Data de nascimento',
    sexo: 'Sexo',
    telefone: 'Telefone',
    email: 'E-mail',
    cidade: 'Cidade',
    uf: 'UF',
    convenio: 'Convênio',
  },
  colunasConsulta: {
    data: 'Data',
    inicio: 'Início',
    fim: 'Fim',
    paciente: 'Paciente',
    medico: 'Médico',
    departamento: 'Departamento',
    tipo: 'Tipo',
    procedimento: 'Procedimento',
    situacao: 'Situação',
    encaixe: 'Encaixe',
    confirmada: 'Confirmada pelo paciente',
  },
  sim: 'Sim',
  nao: 'Não',
  ativo: 'Ativo',
  inativo: 'Inativo',
  particular: 'Particular',
} as const;
