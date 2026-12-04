/**
 * Fase 30 (30.4.1, BL-04.4) — Ensaio de restauração: cópia com `pg_dump`, restauração com
 * `pg_restore` num banco isolado e a conferência (contagens, invariantes A17, cadeia da auditoria,
 * chave dos campos cifrados), cronometrada. É o mesmo roteiro do `docs/OPERACAO.md`, em escala de
 * teste; no Cloud SQL, a cópia vem do backup (PITR ou exportação diária).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { registrarAcesso, selarDias } from '../../src/auditoria/servico';
import { conectar, desconectar, type Banco } from '../../src/banco/conexao';
import { semear } from '../../src/banco/semear';
import { definirChaveMestra, usarChaveDeDesenvolvimento } from '../../src/seguranca/cifra';
import { conferirRestauracao, contarTabelas } from '../../src/seguranca/conferir-restauracao';
import { criarBancoDeTeste, type BancoDeTeste } from '../apoio/banco';

/**
 * O `pg_dump` precisa ser da versão do servidor (16), de preferência. Ordem: `PG_BIN`, as pastas
 * do Debian/Ubuntu (da 16 para as mais novas) e, por fim, o `PATH`. Na CI, o passo "Cliente do
 * PostgreSQL 16" instala o pacote (o runner não traz).
 */
function pastaDosBinarios(): string {
  const candidatas = [
    process.env.PG_BIN,
    // Da versão do servidor (16) para cima: um `pg_dump` mais novo grava comandos que o 16 recusa.
    ...[16, 17, 18].map((v) => `/usr/lib/postgresql/${v}/bin`),
  ].filter((p): p is string => Boolean(p));
  const achada = candidatas.find((p) => existsSync(join(p, 'pg_dump')));
  if (achada) return achada;
  const versao = execFileSync('pg_dump', ['--version'], { encoding: 'utf8' });
  const maior = Number(/(\d+)(?:\.\d+)?/.exec(versao)?.[1] ?? 0);
  if (maior < 16) {
    throw new Error(`pg_dump ${maior} no PATH: o ensaio precisa do cliente 16+ (defina PG_BIN)`);
  }
  return '';
}
const BIN = pastaDosBinarios();
const programa = (nome: string) => (BIN ? join(BIN, nome) : nome);
const pasta = mkdtempSync(join(tmpdir(), 'medicore-restauracao-'));
const NOME_RESTAURADO = `medicore_restaurado_${process.pid}`;

let b: BancoDeTeste;
let restaurado: Banco;
let servidor: string;

async function administrar(comando: string) {
  const c = new pg.Client({ connectionString: servidor });
  await c.connect();
  try {
    await c.query(comando);
  } finally {
    await c.end();
  }
}

const urlDe = (nome: string) => {
  const u = new URL(servidor);
  u.pathname = `/${nome}`;
  return u.toString();
};

beforeAll(async () => {
  servidor = inject('urlServidorPostgres');
  b = await criarBancoDeTeste();
}, 60_000);
afterAll(async () => {
  if (restaurado) await desconectar(restaurado);
  await administrar(`DROP DATABASE IF EXISTS ${NOME_RESTAURADO} WITH (FORCE)`);
  await b.encerrar();
  rmSync(pasta, { recursive: true, force: true });
});
afterEach(() => {
  vi.useRealTimers();
  usarChaveDeDesenvolvimento();
});

describe('ensaio de restauração (BL-04.4)', () => {
  it('cópia → restauração isolada → tudo confere, e o tempo fica medido', async () => {
    // A origem: dados de exemplo, trilha com um dia selado.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T12:00:00.000Z'));
    await semear(b.dono);
    await registrarAcesso(b.app, { acao: 'leitura', entidade: 'pacientes', detalhe: 'cadastro' });
    vi.setSystemTime(new Date('2026-12-02T12:00:00.000Z'));
    expect(await selarDias(b.app)).toEqual(['2026-12-01']);
    const esperado = await contarTabelas(b.dono);
    expect(esperado.pacientes).toBeGreaterThan(0);

    const inicio = performance.now();
    const arquivo = join(pasta, 'medicore.dump');
    execFileSync(programa('pg_dump'), ['-Fc', '-f', arquivo, b.urlDono]);
    await administrar(`CREATE DATABASE ${NOME_RESTAURADO}`);
    execFileSync(programa('pg_restore'), [
      '--exit-on-error',
      '-d',
      urlDe(NOME_RESTAURADO),
      arquivo,
    ]);
    restaurado = conectar(urlDe(NOME_RESTAURADO), 2);
    const r = await conferirRestauracao(restaurado, esperado);
    const total = (performance.now() - inicio) / 1000;

    expect(r).toMatchObject({
      ok: true,
      diferencas: [],
      invariantes: { violacoes: 0 },
      auditoria: { diasConferidos: 1, violacoes: [] },
    });
    expect(r.cifra.conferidos).toBeGreaterThan(0);
    expect(r.contagens).toEqual(esperado);
    // Meta do D33: menos de 4 h. Aqui, em escala de teste, segundos.
    expect(total).toBeLessThan(4 * 3600);
    console.info(
      `Ensaio de restauração: ${total.toFixed(1)} s (cópia, restauração e conferência).`,
    );
  }, 120_000);

  it('a conferência acusa registro faltando, trilha adulterada e chave errada', async () => {
    const esperado = await contarTabelas(restaurado);
    await restaurado.execute(
      sql`delete from atividades where id in (select id from atividades limit 1)`,
    );
    await restaurado.execute(sql`update auditoria set detalhe = 'outro'`);
    definirChaveMestra(Buffer.alloc(32, 3));
    const r = await conferirRestauracao(restaurado, esperado);
    expect(r.ok).toBe(false);
    expect(r.diferencas).toEqual([
      { tabela: 'atividades', esperado: esperado.atividades, encontrado: esperado.atividades! - 1 },
    ]);
    expect(r.auditoria.violacoes).toEqual(['2026-12-01']);
    expect(r.cifra.erro).toMatch(/decifrar/);
  });
});
