/**
 * Fase 24 — Linha do banco → objeto do domínio.
 *
 * - `null` vira campo ausente (o domínio usa campos opcionais, nunca `null`).
 * - `timestamptz` volta como ISO em UTC (`2026-11-16T11:00:00.000Z`), como o domínio grava.
 * - Colunas que só existem no banco (o `fim` da consulta, o `dia` do atendimento) saem.
 * - Fase 30: os campos cifrados (CPF, telefone, e-mail…) voltam decifrados, e os índices cegos
 *   saem. Na gravação, `paraGravar` faz o caminho contrário.
 */
import { getTableColumns, getTableName } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { cifrarLinha, COLUNAS_DE_INDICE, decifrarLinha } from '../seguranca/campos';

/** Colunas que existem só no banco, por tabela. */
const SO_NO_BANCO: Record<string, readonly string[]> = {
  consultas: ['fim'],
  atendimentos: ['dia'],
  ...COLUNAS_DE_INDICE,
};

const cacheInstantes = new WeakMap<PgTable, Set<string>>();

function colunasDeInstante(tabela: PgTable): Set<string> {
  let conjunto = cacheInstantes.get(tabela);
  if (!conjunto) {
    conjunto = new Set(
      Object.entries(getTableColumns(tabela))
        .filter(([, coluna]) => coluna.columnType === 'PgTimestampString')
        .map(([chave]) => chave),
    );
    cacheInstantes.set(tabela, conjunto);
  }
  return conjunto;
}

/** `2026-11-16 11:00:00+00` → `2026-11-16T11:00:00.000Z`. */
export const instanteIso = (valor: string) => new Date(valor).toISOString();

export function deLinha<D>(tabela: PgTable, linha: Record<string, unknown>): D {
  const instantes = colunasDeInstante(tabela);
  const nome = getTableName(tabela);
  const omitir = new Set(SO_NO_BANCO[nome] ?? []);
  const objeto: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(decifrarLinha(nome, linha))) {
    if (valor === null || valor === undefined || omitir.has(chave)) continue;
    objeto[chave] = instantes.has(chave) && typeof valor === 'string' ? instanteIso(valor) : valor;
  }
  return objeto as D;
}

/** Fase 30 — Domínio → banco: cifra os campos sensíveis e preenche os índices cegos. */
export const paraGravar = <T extends Record<string, unknown>>(tabela: PgTable, linha: T): T =>
  cifrarLinha(getTableName(tabela), linha);
