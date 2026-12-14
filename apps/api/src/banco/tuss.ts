/**
 * Fase 45 (BL-14.3, D48) — A tabela TUSS no banco, como a CID-10 (`cid10.ts`): importar
 * (idempotente), garantir a amostra num banco sem nenhuma versão e carregar para a memória.
 */
import { TUSS_AMOSTRA, VERSAO_TUSS_AMOSTRA } from '@medicore/dominio/dados/tuss-amostra';
import type { ProcedimentoTuss } from '@medicore/dominio/types';
import { montarTabelaTuss, type TabelaTuss } from '@medicore/dominio/utils/tuss';
import { desc, eq, sql } from 'drizzle-orm';
import type { Banco } from './conexao';
import * as e from './esquema';

export interface ResultadoImportacaoTuss {
  versao: string;
  codigos: number;
  /** Códigos que estavam no banco e não vieram nesta versão (ficam `vigente = false`). */
  fora: number;
}

/** Grava a versão numa transação; rodar de novo com os mesmos dados não muda nada. */
export async function importarTuss(
  banco: Banco,
  versao: string,
  codigos: readonly ProcedimentoTuss[],
  origem: string,
): Promise<ResultadoImportacaoTuss> {
  return banco.transaction(async (tx) => {
    await tx.execute(sql`
      insert into tuss (codigo, descricao, vigente, versao)
      select x.codigo, x.descricao, true, ${versao}
      from json_to_recordset(${JSON.stringify(codigos)}::json) as x(codigo text, descricao text)
      on conflict (codigo) do update set
        descricao = excluded.descricao, vigente = true, versao = excluded.versao`);
    const fora = await tx.execute(
      sql`update tuss set vigente = false where vigente and versao <> ${versao}`,
    );
    const agora = new Date().toISOString();
    await tx
      .insert(e.tussVersoes)
      .values({ versao, importadaEm: agora, codigos: codigos.length, origem })
      .onConflictDoUpdate({
        target: e.tussVersoes.versao,
        set: { importadaEm: agora, codigos: codigos.length, origem },
      });
    return { versao, codigos: codigos.length, fora: fora.rowCount ?? 0 };
  });
}

/** Num banco sem nenhuma versão, importa a amostra que vem com o sistema; senão, não mexe. */
export async function garantirTuss(banco: Banco): Promise<ResultadoImportacaoTuss | undefined> {
  const [versao] = await banco.select().from(e.tussVersoes).limit(1);
  if (versao) return undefined;
  return importarTuss(banco, VERSAO_TUSS_AMOSTRA, TUSS_AMOSTRA, VERSAO_TUSS_AMOSTRA);
}

/** A tabela vigente na memória (undefined: banco sem TUSS). */
export async function carregarTuss(banco: Banco): Promise<TabelaTuss | undefined> {
  const [v] = await banco
    .select()
    .from(e.tussVersoes)
    .orderBy(desc(e.tussVersoes.importadaEm))
    .limit(1);
  if (!v) return undefined;
  const codigos = await banco
    .select({ codigo: e.tuss.codigo, descricao: e.tuss.descricao })
    .from(e.tuss)
    .where(eq(e.tuss.vigente, true));
  return montarTabelaTuss(v.versao, v.origem, codigos);
}
