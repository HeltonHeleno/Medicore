/**
 * Fase 35 (BL-23.1, 35.T.1) — A tabela CID-10 no banco: a migração importa a versão que vem com
 * o sistema, a importação é idempotente, uma versão nova tira de uso o que saiu, a aplicação só
 * lê, e as rotas de busca e versão.
 */
import { CID10_EMBUTIDA } from '@medicore/dominio/dados/cid10';
import type { TabelaCidCompacta } from '@medicore/dominio/utils/cid10';
import { sql } from 'drizzle-orm';
import { carregarCid10, garantirCid10, importarCid10 } from '../src/banco/cid10';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';

let api: ApiDeTeste;
beforeAll(async () => {
  api = await criarApiDeTeste();
});
afterAll(async () => api.encerrar());

const contar = async (consulta: ReturnType<typeof sql>) =>
  ((await api.banco.dono.execute(consulta)).rows[0] as { n: number }).n;

describe('tabela CID-10 no banco (BL-23.1)', () => {
  it('a migração já importou a versão embutida; garantir de novo não mexe', async () => {
    expect(await contar(sql`select count(*)::int as n from cid10`)).toBe(14233);
    expect(await contar(sql`select count(*)::int as n from cid10 where escolhivel`)).toBe(12451);
    expect(await contar(sql`select count(*)::int as n from cid10_capitulos`)).toBe(22);
    expect(await contar(sql`select count(*)::int as n from cid10_grupos`)).toBe(275);
    expect(await garantirCid10(api.banco.dono)).toBeUndefined();
    const t = (await carregarCid10(api.banco.dono))!;
    expect(t.versao).toBe('DATASUS CID-10 2008');
    expect(t.porCodigo.get('A34')).toMatchObject({ sexo: 'F', escolhivel: true, capitulo: 1 });
    expect(t.porCodigo.get('D63.0')).toMatchObject({ asterisco: true });
  });

  it('importar de novo é idempotente; uma versão nova tira de uso o que saiu (sem apagar)', async () => {
    const r = await importarCid10(api.banco.dono, CID10_EMBUTIDA, 'teste');
    expect(r).toEqual({ versao: 'DATASUS CID-10 2008', codigos: 14233, fora: 0 });
    expect(await contar(sql`select count(*)::int as n from cid10 where vigente`)).toBe(14233);

    const nova: TabelaCidCompacta = {
      ...CID10_EMBUTIDA,
      versao: 'DATASUS CID-10 2026 (teste)',
      codigos: CID10_EMBUTIDA.codigos.filter((c) => c[0] !== 'A00.0'),
    };
    const r2 = await importarCid10(api.banco.dono, nova, 'teste');
    expect(r2).toEqual({ versao: 'DATASUS CID-10 2026 (teste)', codigos: 14232, fora: 1 });
    expect(await contar(sql`select count(*)::int as n from cid10 where not vigente`)).toBe(1);
    expect(await contar(sql`select count(*)::int as n from cid10_versoes`)).toBe(2);
    const t = (await carregarCid10(api.banco.dono))!;
    expect(t.versao).toBe('DATASUS CID-10 2026 (teste)');
    expect(t.porCodigo.has('A00.0')).toBe(false);
    // Volta à versão embutida (o A00.0 volta a valer).
    await importarCid10(api.banco.dono, CID10_EMBUTIDA, 'teste');
    expect(await contar(sql`select count(*)::int as n from cid10 where not vigente`)).toBe(0);
  });

  it('a aplicação só lê a tabela', async () => {
    const codigoDoErro = async (consulta: ReturnType<typeof sql>) => {
      try {
        await api.banco.app.execute(consulta);
      } catch (e) {
        return ((e as { cause?: { code?: string } }).cause ?? (e as { code?: string })).code;
      }
      return undefined;
    };
    // 42501: permissão negada.
    expect(await codigoDoErro(sql`update cid10 set descricao = 'x' where codigo = 'J18.9'`)).toBe(
      '42501',
    );
    expect(await codigoDoErro(sql`delete from cid10_versoes`)).toBe('42501');
    expect(await contar(sql`select count(*)::int as n from cid10 where descricao = 'x'`)).toBe(0);
  });
});

describe('rotas (BL-23.2)', () => {
  it('busca por descrição e código em menos de 200 ms; versão', async () => {
    const inicio = performance.now();
    const r = await api.app.inject({ method: 'GET', url: '/api/v1/cid10?busca=pneumo' });
    expect(performance.now() - inicio).toBeLessThan(200);
    expect(r.statusCode).toBe(200);
    expect((r.json() as { codigo: string }[]).map((c) => c.codigo)).toContain('J18.9');
    const c = await api.app.inject({ method: 'GET', url: '/api/v1/cid10?busca=j189' });
    expect(c.json()).toEqual([
      { codigo: 'J18.9', descricao: 'Pneumonia não especificada', escolhivel: true },
    ]);
    expect((await api.app.inject({ method: 'GET', url: '/api/v1/cid10?busca=' })).statusCode).toBe(
      422,
    );
    const v = await api.app.inject({ method: 'GET', url: '/api/v1/cid10/versao' });
    expect(v.json()).toMatchObject({
      versao: 'DATASUS CID-10 2008',
      codigos: 14233,
      importadaEm: expect.any(String),
    });
  });
});
