/**
 * Fase 30 (BL-04.4) — Conferência de um banco restaurado (o teste de restauração mensal, D33).
 *
 * Contra o banco restaurado, num ambiente isolado:
 * 1. **contagens** de todas as tabelas, comparadas às gravadas no momento da cópia
 *    (`--salvar` na origem, `--esperado` na restauração);
 * 2. **invariantes A17** (as mesmas da rotina do dia);
 * 3. **cadeia de hash da auditoria** (BL-03.5): nada alterado ou faltando nos dias selados;
 * 4. **a chave abre os campos cifrados** (BL-04.2): uma restauração sem a chave não serve.
 *
 * Cada etapa é cronometrada; o relatório vai para o `docs/OPERACAO.md` do mês.
 */
import { getTableName, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { conferirIntegridade } from '../auditoria/servico';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import * as e from '../banco/esquema';
import { verificarInvariantes } from '../rotinas/agendador';

/** Todas as tabelas com dados (as 13 do domínio, acesso, rotinas e auditoria). */
export const TABELAS_CONFERIDAS: PgTable[] = [
  ...Object.values(e.TABELAS),
  e.rotinas,
  e.usuarios,
  e.perfisUsuario,
  e.sessoes,
  e.convites,
  e.codigosRecuperacao,
  e.tentativasLogin,
  e.auditoria,
  e.auditoriaSelos,
];

export type Contagens = Record<string, number>;

export async function contarTabelas(banco: Banco): Promise<Contagens> {
  const contagens: Contagens = {};
  for (const t of TABELAS_CONFERIDAS) {
    const nome = getTableName(t);
    const r = await banco.execute<{ n: number }>(sql`select count(*)::int as n from ${t}`);
    contagens[nome] = r.rows[0]!.n;
  }
  return contagens;
}

export interface ResultadoConferencia {
  ok: boolean;
  contagens: Contagens;
  diferencas: { tabela: string; esperado: number; encontrado: number }[];
  invariantes: { violacoes: number; ids: string[] };
  auditoria: { diasConferidos: number; violacoes: string[] };
  cifra: { conferidos: number; erro?: string };
  /** Segundos de cada etapa e do total. */
  tempos: Record<'contagens' | 'invariantes' | 'auditoria' | 'cifra' | 'total', number>;
}

const segundos = (inicio: number) => Math.round((performance.now() - inicio) / 100) / 10;

export async function conferirRestauracao(
  banco: Banco,
  esperado?: Contagens,
): Promise<ResultadoConferencia> {
  const inicio = performance.now();

  let t = performance.now();
  const contagens = await contarTabelas(banco);
  const diferencas = Object.entries(esperado ?? {})
    .filter(([tabela, n]) => contagens[tabela] !== n)
    .map(([tabela, n]) => ({ tabela, esperado: n, encontrado: contagens[tabela] ?? 0 }));
  const tContagens = segundos(t);

  // A chave abre os campos cifrados? (Antes das invariantes, que leem os pacientes.)
  t = performance.now();
  let conferidos = 0;
  let erroCifra: string | undefined;
  try {
    for (const tabela of [e.pacientes, e.medicos]) {
      const linhas = (await banco.select().from(tabela).limit(50)) as Record<string, unknown>[];
      for (const l of linhas) deLinha(tabela, l);
      conferidos += linhas.length;
    }
  } catch (erro) {
    erroCifra = (erro as Error).message;
  }
  const tCifra = segundos(t);

  // Invariantes A17 (precisam da chave: sem ela, a etapa fica marcada como não conferida).
  t = performance.now();
  const violacoes = erroCifra
    ? [{ inv: 'chave', ids: [], descricao: erroCifra }]
    : await verificarInvariantes(banco, () => 'restauracao');
  const tInvariantes = segundos(t);

  t = performance.now();
  const integridade = await conferirIntegridade(banco);
  const tAuditoria = segundos(t);

  return {
    ok:
      diferencas.length === 0 &&
      violacoes.length === 0 &&
      integridade.violacoes.length === 0 &&
      !erroCifra,
    contagens,
    diferencas,
    invariantes: { violacoes: violacoes.length, ids: violacoes.flatMap((v) => v.ids).slice(0, 20) },
    auditoria: {
      diasConferidos: integridade.diasConferidos,
      violacoes: integridade.violacoes.map((v) => v.dia),
    },
    cifra: { conferidos, ...(erroCifra ? { erro: erroCifra } : {}) },
    tempos: {
      contagens: tContagens,
      invariantes: tInvariantes,
      auditoria: tAuditoria,
      cifra: tCifra,
      total: segundos(inicio),
    },
  };
}
