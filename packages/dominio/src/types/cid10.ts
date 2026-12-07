/**
 * Fase 35 (BL-23, D40) — CID-10 da tabela oficial do DATASUS.
 */

/** Um diagnóstico gravado: o código e a descrição da tabela no momento (o registro não muda se a tabela mudar). */
export interface DiagnosticoCid {
  /** Com ponto: `J18.9`; categoria sem subdivisão: `A33`. */
  codigo: string;
  descricao: string;
}

/** CID principal e secundários (D40: o texto livre continua como complemento, em outro campo). */
export interface Diagnostico {
  principal: DiagnosticoCid;
  secundarios: DiagnosticoCid[];
}

/** Entrada das telas: só os códigos (a descrição vem da tabela). */
export interface EntradaDiagnostico {
  principal?: string;
  secundarios?: string[];
}

export interface CapituloCid {
  numero: number;
  inicio: string;
  fim: string;
  descricao: string;
}

export interface GrupoCid {
  inicio: string;
  fim: string;
  descricao: string;
}

export interface CodigoCid {
  codigo: string;
  descricao: string;
  /** Os 3 primeiros caracteres (`J18`). */
  categoria: string;
  capitulo: number;
  /** Subcategoria, ou categoria sem subdivisão. A categoria com subcategorias não se usa sozinha. */
  escolhivel: boolean;
  /** RESTRSEXO do DATASUS. */
  sexo?: 'F' | 'M';
  /** Código asterisco (manifestação): não pode ser o CID principal. */
  asterisco?: boolean;
}

/** Resultado da busca e da consulta por código (o que as telas mostram). */
export type ResultadoCid = Pick<CodigoCid, 'codigo' | 'descricao' | 'escolhivel'> &
  Partial<Pick<CodigoCid, 'sexo' | 'asterisco'>>;

export interface VersaoCid {
  versao: string;
  codigos: number;
  importadaEm?: string;
}
