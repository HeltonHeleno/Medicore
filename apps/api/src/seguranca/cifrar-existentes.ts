/**
 * Fase 30 (BL-04.2, 30.2.2) — Cifra os dados que já existiam (homologação e demonstração) e
 * preenche os índices cegos. Roda depois das migrações (`migrar.js`), com a conexão do dono das
 * tabelas. Idempotente: o que já está cifrado e indexado fica como está.
 *
 * É uma mudança de formato, não de conteúdo: a auditoria fica desligada nesta transação (só o dono
 * consegue, ver `0005_auditoria.sql`).
 */
import { eq, getTableColumns, getTableName, isNull, or, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Banco } from '../banco/conexao';
import * as e from '../banco/esquema';
import { estaCifrado } from './cifra';
import { CAMPOS_CIFRADOS, cifrarLinha } from './campos';

const TABELAS: PgTable[] = [e.pacientes, e.medicos];
const LOTE = 500;

/** A linha precisa de cifra ou de índice? */
function pendente(tabela: string, linha: Record<string, unknown>): boolean {
  for (const [nome, campo] of Object.entries(CAMPOS_CIFRADOS[tabela]!)) {
    const v = linha[nome];
    if (campo.indice && typeof v === 'string' && !linha[campo.indice.coluna]) return true;
    if (campo.aninhados) {
      if (v && typeof v === 'object') {
        const obj = v as Record<string, unknown>;
        if (campo.aninhados.some((n) => typeof obj[n] === 'string' && !estaCifrado(obj[n]))) {
          return true;
        }
      }
    } else if (typeof v === 'string' && !estaCifrado(v)) {
      return true;
    }
  }
  return false;
}

export async function cifrarDadosExistentes(banco: Banco): Promise<Record<string, number>> {
  const resultado: Record<string, number> = {};
  for (const tabela of TABELAS) {
    const nome = getTableName(tabela);
    const colunas = getTableColumns(tabela) as Record<string, PgColumn>;
    const campos = Object.keys(CAMPOS_CIFRADOS[nome]!);
    const indices = Object.values(CAMPOS_CIFRADOS[nome]!).flatMap((c) =>
      c.indice ? [c.indice.coluna] : [],
    );
    let total = 0;
    // Candidatas: índice vazio ou algum campo sem o prefixo da cifra (o filtro fino é `pendente`).
    const candidatas = or(
      ...indices.map((c) => isNull(colunas[c]!)),
      ...campos.map((c) => sql`${colunas[c]!}::text not like '%enc:v1:%'`),
    );
    for (;;) {
      const linhas = (await banco.select().from(tabela).where(candidatas).limit(LOTE)) as Record<
        string,
        unknown
      >[];
      const pendentes = linhas.filter((l) => pendente(nome, l));
      if (pendentes.length === 0) break;
      await banco.transaction(async (tx) => {
        await tx.execute(sql.raw(`set local medicore.auditar = 'nao'`));
        for (const l of pendentes) {
          const atualizada = cifrarLinha(
            nome,
            Object.fromEntries([...campos, ...indices].map((c) => [c, l[c]])),
          );
          await tx
            .update(tabela)
            .set(atualizada as never)
            .where(eq(colunas.id!, l.id as string));
        }
      });
      total += pendentes.length;
      if (linhas.length < LOTE) break;
    }
    resultado[nome] = total;
  }
  return resultado;
}
