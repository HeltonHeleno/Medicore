import type { EntidadeBase } from './comuns';
import type { TipoConsulta } from './consulta';

/**
 * Fase 45 (BL-14, D48) — Convênios: operadoras com o registro na ANS e os planos, cada plano com
 * os procedimentos (TUSS) que exigem autorização prévia. A guia TISS fica para depois (D48).
 */
export interface PlanoOperadora {
  id: string;
  nome: string;
  ativo: boolean;
  /** BL-14.4: códigos TUSS que exigem autorização prévia neste plano. */
  exigemAutorizacao: string[];
}

export interface Operadora extends EntidadeBase {
  nome: string;
  /** Registro na ANS: 6 dígitos (R-CV1: único). */
  registroAns: string;
  ativa: boolean;
  planos: PlanoOperadora[];
}

/** Para as listas: quantos pacientes têm a carteirinha desta operadora. */
export interface OperadoraDetalhada extends Operadora {
  pacientes: number;
}

/** BL-14.3: um código da tabela TUSS (terminologia de procedimentos da ANS). */
export interface ProcedimentoTuss {
  codigo: string;
  descricao: string;
}

export interface VersaoTuss {
  versao: string;
  /** `amostra`: a que vem com o sistema; `ans:…`: importada pelo comando `tuss:importar`. */
  origem: string;
  codigos: number;
}

/** BL-14.3: o procedimento que entra sozinho em cada tipo de consulta (sem padrão: nenhum). */
export type PadroesProcedimento = Record<TipoConsulta, string | null>;

/** O que a tela envia para criar ou editar uma operadora. */
export interface EntradaOperadora {
  nome: string;
  registroAns: string;
}

/** O que a tela envia para criar ou editar um plano (BL-14.1, BL-14.4). */
export interface EntradaPlano {
  nome: string;
  /** Um código por linha (ou separados por vírgula). */
  exigemAutorizacao: string;
  ativo?: boolean;
}
