/**
 * Fase 30 (BL-04.3) — A cópia diária: pede a exportação de hoje ao Cloud SQL (arquivo com a data,
 * no bucket do outro projeto) e confere a de ontem; falha ou ausência vira alerta.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerConfig } from '../../src/config';
import { executarRotinasDoDia } from '../../src/rotinas/agendador';
import {
  arquivoDoDia,
  ErroCopia,
  executarCopia,
  type ConfigCopia,
} from '../../src/seguranca/copia';
import { criarBancoDeTeste, type BancoDeTeste } from '../apoio/banco';

const C: ConfigCopia = {
  bucket: 'gs://medicore-copias-hml',
  instancia: 'medicore-hml:southamerica-east1:medicore-hml',
  banco: 'medicore_homologacao',
  ambiente: 'homologacao',
};

/** Um Google Cloud de mentira: token, lista de operações e exportação. */
function nuvem(operacoes: unknown[] = [], exportacao = 200) {
  const chamadas: { url: string; init?: RequestInit }[] = [];
  const buscar = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url, init });
    if (url.includes('metadata')) return Response.json({ access_token: 'tok' });
    if (url.includes('/operations')) return Response.json({ items: operacoes });
    return new Response('{}', { status: exportacao });
  }) as typeof fetch;
  return { buscar, chamadas };
}

const exportacaoDe = (dia: string, extra: object = {}) => ({
  name: `op-${dia}`,
  operationType: 'EXPORT',
  status: 'DONE',
  exportContext: { uri: arquivoDoDia(C, dia) },
  ...extra,
});

describe('executarCopia', () => {
  it('primeira vez: só pede a exportação de hoje, com a data no nome', async () => {
    const n = nuvem();
    const r = await executarCopia(C, { hoje: '2026-12-03' }, n.buscar);
    expect(r).toEqual({
      anterior: 'primeira',
      iniciada: 'gs://medicore-copias-hml/homologacao/2026-12-03.sql.gz',
    });
    const pedido = n.chamadas.at(-1)!;
    expect(pedido.url).toBe(
      'https://sqladmin.googleapis.com/v1/projects/medicore-hml/instances/medicore-hml/export',
    );
    expect(JSON.parse(String(pedido.init!.body))).toEqual({
      exportContext: {
        fileType: 'SQL',
        uri: 'gs://medicore-copias-hml/homologacao/2026-12-03.sql.gz',
        databases: ['medicore_homologacao'],
        offload: false,
      },
    });
    expect(pedido.init!.headers).toMatchObject({ Authorization: 'Bearer tok' });
  });

  it('confere a de ontem: ok, falhou, ausente ou ainda rodando', async () => {
    const dias = { hoje: '2026-12-03', ontem: '2026-12-02' };
    expect(
      (await executarCopia(C, dias, nuvem([exportacaoDe('2026-12-02')]).buscar)).anterior,
    ).toBe('ok');
    const falhou = await executarCopia(
      C,
      dias,
      nuvem([
        exportacaoDe('2026-12-02', { error: { errors: [{ message: 'sem permissão no bucket' }] } }),
      ]).buscar,
    );
    expect(falhou).toMatchObject({ anterior: 'falhou', mensagem: 'sem permissão no bucket' });
    expect(
      (await executarCopia(C, dias, nuvem([exportacaoDe('2026-11-30')]).buscar)).anterior,
    ).toBe('ausente');
    const rodando = await executarCopia(
      C,
      dias,
      nuvem([exportacaoDe('2026-12-02', { status: 'RUNNING' })]).buscar,
    );
    expect(rodando).toMatchObject({
      anterior: 'falhou',
      mensagem: expect.stringMatching(/RUNNING/),
    });
  });

  it('erros do Google Cloud viram ErroCopia', async () => {
    await expect(executarCopia(C, { hoje: '2026-12-03' }, nuvem([], 403).buscar)).rejects.toThrow(
      /HTTP 403/,
    );
    const semToken = (async () => new Response('', { status: 500 })) as typeof fetch;
    await expect(executarCopia(C, { hoje: '2026-12-03' }, semToken)).rejects.toBeInstanceOf(
      ErroCopia,
    );
    await expect(
      executarCopia({ ...C, instancia: 'errada' }, { hoje: '2026-12-03' }, nuvem().buscar),
    ).rejects.toThrow(/projeto:regiao:instancia/);
    const semLista = (async (url: string) =>
      url.includes('metadata')
        ? Response.json({ access_token: 't' })
        : new Response('', { status: 500 })) as typeof fetch;
    await expect(
      executarCopia(C, { hoje: '2026-12-03', ontem: '2026-12-02' }, semLista),
    ).rejects.toThrow(/operações/);
  });

  it('configuração: o bucket pede a instância', () => {
    const base = { DATABASE_URL: 'postgres://u@h/b' };
    expect(() => lerConfig({ ...base, COPIA_BUCKET: 'gs://x' })).toThrow(/CLOUDSQL_INSTANCIA/);
    expect(() =>
      lerConfig({ ...base, COPIA_BUCKET: 'http://x', CLOUDSQL_INSTANCIA: C.instancia }),
    ).toThrow(/gs:\/\//);
    expect(
      lerConfig({ ...base, COPIA_BUCKET: 'gs://x', CLOUDSQL_INSTANCIA: C.instancia }).COPIA_BUCKET,
    ).toBe('gs://x');
  });
});

describe('rotina copia (BL-04.3)', () => {
  let b: BancoDeTeste;
  beforeAll(async () => {
    b = await criarBancoDeTeste();
  });
  afterAll(async () => {
    await b.encerrar();
  });
  beforeEach(async () => {
    await b.limpar();
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => vi.useRealTimers());

  it('uma vez por dia; a cópia de ontem que falhou vira alerta; falha do pedido devolve o dia', async () => {
    const registrarErro = vi.fn(() => 'evento');
    vi.setSystemTime(new Date('2026-12-02T09:00:00.000Z'));
    const primeiro = await executarRotinasDoDia(b.app, registrarErro, {
      copia: C,
      buscar: nuvem().buscar,
    });
    expect(primeiro.copia).toMatchObject({ anterior: 'primeira' });
    const denovo = await executarRotinasDoDia(b.app, registrarErro, {
      copia: C,
      buscar: nuvem().buscar,
    });
    expect(denovo.copia).toBe('ja_executada');

    vi.setSystemTime(new Date('2026-12-03T09:00:00.000Z'));
    const falha = nuvem(
      [exportacaoDe('2026-12-02', { error: { errors: [{ message: 'cota' }] } })],
      503,
    );
    const r = await executarRotinasDoDia(b.app, registrarErro, { copia: C, buscar: falha.buscar });
    expect(r.copia).toBeUndefined();
    expect(registrarErro).toHaveBeenCalledWith(expect.any(ErroCopia), {
      tags: { rotina: 'copia' },
    });
    // O dia foi devolvido: a próxima volta tenta de novo, e o alerta de ontem sai.
    registrarErro.mockClear();
    const ok = await executarRotinasDoDia(b.app, registrarErro, {
      copia: C,
      buscar: nuvem([exportacaoDe('2026-12-02', { error: { errors: [{ message: 'cota' }] } })])
        .buscar,
    });
    expect(ok.copia).toMatchObject({ anterior: 'falhou', mensagem: 'cota' });
    expect(registrarErro).toHaveBeenCalledWith(expect.objectContaining({ message: 'cota' }), {
      tags: { rotina: 'copia' },
    });
  });
});

describe('retenção na produção (BL-04.5)', () => {
  let b: BancoDeTeste;
  beforeAll(async () => {
    b = await criarBancoDeTeste();
  });
  afterAll(async () => {
    await b.encerrar();
  });

  it('com retencao: false, a rotina A15 não roda (nada clínico é apagado)', async () => {
    const r = await executarRotinasDoDia(b.app, () => 'x', { retencao: false });
    expect(r.retencao).toBeUndefined();
    expect(r.invariantes).toBeDefined();
  });
});
