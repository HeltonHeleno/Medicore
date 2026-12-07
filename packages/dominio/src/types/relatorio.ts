/**
 * Fase 36 (BL-40, D41) — Relatórios gerenciais. Todo relatório tem a mesma forma (resumo + tabelas),
 * para a tela, a API e as três exportações (CSV, XLSX e PDF) lerem do mesmo lugar.
 */
import type { CorRisco } from './emergencia';
import type { ListaControlado } from './farmacia';

export const TIPOS_RELATORIO = [
  'leitos',
  'emergencia',
  'farmacia',
  'agenda',
  'diagnosticos',
] as const;
export type TipoRelatorio = (typeof TIPOS_RELATORIO)[number];

export const FORMATOS_EXPORTACAO = ['csv', 'xlsx', 'pdf'] as const;
export type FormatoExportacao = (typeof FORMATOS_EXPORTACAO)[number];

/** `controlados`: qualquer lista; uma lista: só ela. */
export type FiltroLista = ListaControlado | 'controlados';

/** Filtros de todos os relatórios; cada tipo usa os seus (`FILTROS_DO_TIPO`). Datas `AAAA-MM-DD`. */
export interface FiltrosRelatorio {
  de?: string;
  ate?: string;
  setorId?: string;
  cor?: CorRisco;
  medicamentoId?: string;
  lista?: FiltroLista;
  medicoId?: string;
  departamentoId?: string;
}

export type CampoFiltro = Exclude<keyof FiltrosRelatorio, 'de' | 'ate'>;

/** Como o valor é mostrado: na tela, no CSV (texto pt-BR) e no XLSX (número). */
export type TipoValor =
  | 'texto'
  | 'inteiro'
  /** Uma ou duas casas (permanência, giro). */
  | 'decimal'
  /** 0 a 100, com até uma casa. */
  | 'percentual'
  | 'minutos'
  /** `AAAA-MM-DD`. */
  | 'data';

export type ValorCelula = string | number | null;

export interface ColunaRelatorio {
  rotulo: string;
  tipo: TipoValor;
}

export interface SecaoRelatorio {
  id: string;
  titulo: string;
  colunas: ColunaRelatorio[];
  linhas: ValorCelula[][];
  /** Linha de total (mesmo número de colunas), quando faz sentido somar. */
  total?: ValorCelula[];
  /** Gráfico de barras simples: coluna do rótulo e coluna do valor. */
  grafico?: { rotulo: number; valor: number };
  nota?: string;
}

export interface IndicadorRelatorio {
  rotulo: string;
  valor: number | null;
  tipo: TipoValor;
  ajuda?: string;
}

export interface Relatorio {
  tipo: TipoRelatorio;
  titulo: string;
  /** Período resolvido (`AAAA-MM-DD`, inclusivo). */
  de: string;
  ate: string;
  /** Os filtros usados, já com os nomes (para o cabeçalho das exportações). */
  filtros: { rotulo: string; valor: string }[];
  geradoEm: string;
  resumo: IndicadorRelatorio[];
  secoes: SecaoRelatorio[];
}

/** Arquivo gerado (BL-40.6). */
export interface ArquivoRelatorio {
  nome: string;
  tipoMime: string;
  conteudo: Uint8Array;
}
