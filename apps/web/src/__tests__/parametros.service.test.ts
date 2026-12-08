/**
 * Fase 38 (BL-50) — Os serviços dos parâmetros: no modo navegador (meta local, conferência e
 * histórico) e no modo API (o que o servidor devolve passa a valer nas telas).
 */
import { parametro, registrarParametros } from '@medicore/dominio/config/parametros';
import { ErroValidacao } from '@medicore/dominio/erros';
import * as api from '../services/api/parametros';
import * as local from '../services/parametros';
import { gravarMeta } from '../services/repositorio';

const LARANJA = 'emergencia.tempoAlvo.laranja';
const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200 });

beforeEach(() => localStorage.clear());
afterEach(() => {
  registrarParametros({});
  vi.unstubAllGlobals();
});

describe('modo navegador', () => {
  it('carrega o que está guardado; chave desconhecida é recusada; sem mudança não grava', async () => {
    gravarMeta('parametros', { valores: { [LARANJA]: 20 } });
    await local.carregarParametros();
    expect(parametro(LARANJA)).toBe(20);
    await expect(
      local.alterarParametros({ mudancas: [{ chave: 'nada', de: 1, para: 2 }] }),
    ).rejects.toBeInstanceOf(ErroValidacao);
    const r = await local.alterarParametros({ mudancas: [{ chave: LARANJA, de: 20, para: 20 }] });
    expect(r.atualizadoEm).toBeNull();
    expect(await local.historicoParametros()).toEqual({ itens: [] });
  });

  it('grava, mantém os já mudados e filtra o histórico', async () => {
    await local.alterarParametros({ mudancas: [{ chave: LARANJA, de: 10, para: 12 }] });
    const r = await local.alterarParametros({
      mudancas: [{ chave: 'leitos.reservaDestaqueH', de: 2, para: 3 }],
    });
    expect(r.valores[LARANJA]).toBe(12);
    expect(r.valores['leitos.reservaDestaqueH']).toBe(3);
    expect((await local.historicoParametros()).itens.map((h) => h.chave)).toEqual([
      'leitos.reservaDestaqueH',
      LARANJA,
    ]);
    expect((await local.historicoParametros(LARANJA)).itens).toHaveLength(1);
  });
});

describe('modo API', () => {
  it('os valores do servidor passam a valer; o histórico vai com o filtro', async () => {
    const chamadas: string[] = [];
    const corpo = { valores: { [LARANJA]: 15 }, atualizadoEm: '2026-11-09T13:00:00.000Z' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        chamadas.push(`${init?.method ?? 'GET'} ${url}`);
        return json(url.includes('historico') ? { itens: [] } : corpo);
      }),
    );
    await api.carregarParametros();
    expect(parametro(LARANJA)).toBe(15);
    registrarParametros({});
    expect((await api.obterParametros()).valores[LARANJA]).toBe(15);
    expect(parametro(LARANJA)).toBe(15);
    await api.alterarParametros({ mudancas: [{ chave: LARANJA, de: 10, para: 15 }] });
    expect(await api.historicoParametros(LARANJA)).toEqual({ itens: [] });
    expect(chamadas.map((c) => c.replace(/^(\w+) .*\/api\/v1/, '$1 '))).toEqual([
      'GET /parametros',
      'GET /parametros',
      'PUT /parametros',
      `GET /parametros/historico?chave=${encodeURIComponent(LARANJA)}`,
    ]);
  });
});
