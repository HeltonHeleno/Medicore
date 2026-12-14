/**
 * Fase 45 (BL-14.3, 45.T.1) — A tabela TUSS no banco: a migração importa a amostra, a importação é
 * idempotente, uma versão nova tira de uso o que saiu, a aplicação só lê, e as rotas de busca e
 * versão.
 */
import { TUSS_AMOSTRA } from '@medicore/dominio/dados/tuss-amostra';
import { lerCsvTuss } from '@medicore/dominio/utils/tuss';
import { sql } from 'drizzle-orm';
import { carregarTuss, garantirTuss, importarTuss } from '../src/banco/tuss';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';

let api: ApiDeTeste;
beforeAll(async () => {
  api = await criarApiDeTeste();
});
afterAll(async () => api.encerrar());

const contar = async (consulta: ReturnType<typeof sql>) =>
  ((await api.banco.dono.execute(consulta)).rows[0] as { n: number }).n;

describe('tabela TUSS no banco (BL-14.3)', () => {
  it('a migração já importou a amostra; garantir de novo não mexe', async () => {
    expect(await contar(sql`select count(*)::int as n from tuss where vigente`)).toBe(4);
    expect(await garantirTuss(api.banco.dono)).toBeUndefined();
    const t = (await carregarTuss(api.banco.dono))!;
    expect(t.versao).toBe('amostra');
    expect(t.porCodigo.get('10101020')?.descricao).toBe('Consulta em domicílio');
  });

  it('importar de novo é idempotente; uma versão nova tira de uso o que saiu (sem apagar)', async () => {
    const r = await importarTuss(api.banco.dono, 'amostra', TUSS_AMOSTRA, 'amostra');
    expect(r).toEqual({ versao: 'amostra', codigos: 4, fora: 0 });
    expect(await contar(sql`select count(*)::int as n from tuss_versoes`)).toBe(1);

    const { codigos, ignoradas } = lerCsvTuss(
      'codigo;descricao\n10101012;Consulta em consultório\n10101039;Consulta em pronto socorro\nxx;ruim\n',
    );
    expect(ignoradas).toBe(2); // o cabeçalho e o código inválido
    const r2 = await importarTuss(api.banco.dono, 'ANS 2026-12 (teste)', codigos, 'ans:teste.csv');
    expect(r2).toEqual({ versao: 'ANS 2026-12 (teste)', codigos: 2, fora: 2 });
    expect(await contar(sql`select count(*)::int as n from tuss`)).toBe(4);
    expect(await contar(sql`select count(*)::int as n from tuss where not vigente`)).toBe(2);
    const t = (await carregarTuss(api.banco.dono))!;
    expect(t.versao).toBe('ANS 2026-12 (teste)');
    expect(t.porCodigo.has('10101020')).toBe(false);
    expect(t.porCodigo.get('10101012')?.descricao).toBe('Consulta em consultório');

    // Volta à amostra (todos valem de novo).
    await importarTuss(api.banco.dono, 'amostra', TUSS_AMOSTRA, 'amostra');
    expect(await contar(sql`select count(*)::int as n from tuss where not vigente`)).toBe(0);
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
    expect(await codigoDoErro(sql`update tuss set descricao = 'x' where codigo = '10101012'`)).toBe(
      '42501',
    );
    expect(await codigoDoErro(sql`delete from tuss_versoes`)).toBe('42501');
  });
});

describe('rotas (BL-14.3)', () => {
  it('busca por descrição e código; versão', async () => {
    const r = await api.app.inject({ method: 'GET', url: '/api/v1/procedimentos?busca=domicilio' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual([{ codigo: '10101020', descricao: 'Consulta em domicílio' }]);
    const c = await api.app.inject({ method: 'GET', url: '/api/v1/procedimentos?busca=1010.103' });
    expect((c.json() as { codigo: string }[]).map((p) => p.codigo)).toEqual(['10101039']);
    const v = await api.app.inject({ method: 'GET', url: '/api/v1/procedimentos/versao' });
    expect(v.json()).toEqual({ versao: 'amostra', origem: 'amostra', codigos: 4 });
  });
});
