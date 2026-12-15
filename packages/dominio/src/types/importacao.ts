/**
 * Fase 47 (BL-16, D50) — Importação e exportação de cadastros em CSV.
 *
 * A importação tem duas etapas com o mesmo arquivo: a **pré-visualização** (cada linha validada
 * com os esquemas do formulário, duplicados pela A20) e a **gravação** (só as linhas válidas, numa
 * transação). Nada é gravado sem a pessoa ver o resultado.
 */

export const TIPOS_IMPORTACAO = ['pacientes', 'medicos'] as const;
export type TipoImportacao = (typeof TIPOS_IMPORTACAO)[number];

/** As listas com "Exportar" (BL-16.3). */
export const LISTAS_EXPORTACAO = ['pacientes', 'medicos', 'consultas'] as const;
export type ListaExportacao = (typeof LISTAS_EXPORTACAO)[number];

/** Um problema de uma linha: a coluna (rótulo do modelo) e a mensagem. */
export interface ProblemaLinha {
  coluna?: string;
  mensagem: string;
}

/** Uma linha do arquivo, como a pré-visualização mostra. */
export interface LinhaImportacao {
  /** Número da linha no arquivo (o cabeçalho é a linha 1). */
  linha: number;
  /** Nome que a linha traz (para a pessoa achar o cadastro na planilha). */
  nome: string;
  valida: boolean;
  erros: ProblemaLinha[];
  /** Não impedem a gravação (ex.: pode ser o mesmo paciente de outro cadastro, A20). */
  avisos: ProblemaLinha[];
}

/** O resultado da pré-visualização (o que a tela e a API mostram). */
export interface PreviaImportacao {
  tipo: TipoImportacao;
  /** Linhas com dados (sem o cabeçalho e as linhas vazias). */
  total: number;
  validas: number;
  invalidas: number;
  /** O arquivo inteiro foi recusado (vazio, sem as colunas, linhas demais). */
  problemaArquivo?: string;
  /** Colunas do arquivo que o modelo não tem (ficam de fora). */
  colunasIgnoradas: string[];
  linhas: LinhaImportacao[];
}

/** Depois de gravar: as linhas com a situação final. */
export interface ResultadoImportacao extends PreviaImportacao {
  importadas: number;
}

/** O arquivo gerado (modelo, exportação, relatório), pronto para baixar. */
export interface ArquivoCsv {
  nome: string;
  tipoMime: string;
  conteudo: Uint8Array;
}
