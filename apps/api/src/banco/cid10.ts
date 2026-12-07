/**
 * Fase 35 (BL-23.1, D40) — A tabela CID-10 no banco: importar (idempotente), garantir a versão
 * que vem com o sistema num banco sem nenhuma, e carregar para a memória da API (a busca e a
 * conferência dos diagnósticos usam as mesmas funções do domínio que o navegador).
 */
import { CID10_EMBUTIDA } from '@medicore/dominio/dados/cid10';
import type { CodigoCid } from '@medicore/dominio/types';
import {
  montarTabelaCid,
  tabelaDoCompacto,
  type TabelaCid,
  type TabelaCidCompacta,
} from '@medicore/dominio/utils/cid10';
import { desc, eq, sql } from 'drizzle-orm';
import type { Banco } from './conexao';
import * as e from './esquema';

export interface ResultadoImportacao {
  versao: string;
  codigos: number;
  /** Códigos que estavam no banco e não vieram nesta versão (ficam `vigente = false`). */
  fora: number;
}

/**
 * BL-23.1: grava a versão numa transação. Rodar de novo com os mesmos dados não muda nada além
 * da data da importação. Código que não veio na versão não é apagado: fica fora de uso.
 */
export async function importarCid10(
  banco: Banco,
  compacta: TabelaCidCompacta,
  origem: string,
): Promise<ResultadoImportacao> {
  const tabela = tabelaDoCompacto(compacta);
  const linhas = tabela.codigos.map((c) => ({
    codigo: c.codigo,
    descricao: c.descricao,
    categoria: c.categoria,
    capitulo: c.capitulo,
    escolhivel: c.escolhivel,
    sexo: c.sexo ?? null,
    asterisco: c.asterisco ?? false,
  }));
  return banco.transaction(async (tx) => {
    await tx.delete(e.cid10Capitulos);
    await tx.insert(e.cid10Capitulos).values(tabela.capitulos);
    await tx.delete(e.cid10Grupos);
    await tx.insert(e.cid10Grupos).values(tabela.grupos);
    // Uma instrução só para os ~14 mil códigos (o JSON vira linhas no próprio banco).
    await tx.execute(sql`
      insert into cid10 (codigo, descricao, categoria, capitulo, escolhivel, sexo, asterisco, vigente, versao)
      select x.codigo, x.descricao, x.categoria, x.capitulo, x.escolhivel, x.sexo, x.asterisco, true, ${tabela.versao}
      from json_to_recordset(${JSON.stringify(linhas)}::json) as x(
        codigo text, descricao text, categoria text, capitulo int, escolhivel boolean, sexo text, asterisco boolean
      )
      on conflict (codigo) do update set
        descricao = excluded.descricao, categoria = excluded.categoria, capitulo = excluded.capitulo,
        escolhivel = excluded.escolhivel, sexo = excluded.sexo, asterisco = excluded.asterisco,
        vigente = true, versao = excluded.versao`);
    const fora = await tx.execute(
      sql`update cid10 set vigente = false where vigente and versao <> ${tabela.versao}`,
    );
    const agora = new Date().toISOString();
    await tx
      .insert(e.cid10Versoes)
      .values({ versao: tabela.versao, importadaEm: agora, codigos: linhas.length, origem })
      .onConflictDoUpdate({
        target: e.cid10Versoes.versao,
        set: { importadaEm: agora, codigos: linhas.length, origem },
      });
    return { versao: tabela.versao, codigos: linhas.length, fora: fora.rowCount ?? 0 };
  });
}

/** Num banco sem nenhuma versão, importa a que vem com o sistema; senão, não mexe. */
export async function garantirCid10(banco: Banco): Promise<ResultadoImportacao | undefined> {
  const [versao] = await banco.select().from(e.cid10Versoes).limit(1);
  if (versao) return undefined;
  return importarCid10(banco, CID10_EMBUTIDA, 'embutida');
}

/** A versão vigente (a importada por último). */
export async function versaoCid10(banco: Banco) {
  const [v] = await banco
    .select()
    .from(e.cid10Versoes)
    .orderBy(desc(e.cid10Versoes.importadaEm))
    .limit(1);
  return v;
}

/** A tabela vigente na memória, para a busca e a conferência (undefined: banco sem CID). */
export async function carregarCid10(banco: Banco): Promise<TabelaCid | undefined> {
  const v = await versaoCid10(banco);
  if (!v) return undefined;
  const [codigos, capitulos, grupos] = await Promise.all([
    banco.select().from(e.cid10).where(eq(e.cid10.vigente, true)).orderBy(e.cid10.codigo),
    banco.select().from(e.cid10Capitulos).orderBy(e.cid10Capitulos.numero),
    banco.select().from(e.cid10Grupos).orderBy(e.cid10Grupos.inicio),
  ]);
  return montarTabelaCid(
    v.versao,
    capitulos,
    grupos,
    codigos.map((c): CodigoCid => ({
      codigo: c.codigo,
      descricao: c.descricao,
      categoria: c.categoria,
      capitulo: c.capitulo,
      escolhivel: c.escolhivel,
      ...(c.sexo ? { sexo: c.sexo as 'F' | 'M' } : {}),
      ...(c.asterisco ? { asterisco: true } : {}),
    })),
  );
}
