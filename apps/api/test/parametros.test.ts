/**
 * Fase 38 (BL-50, D43, 38.T.1) — Parâmetros na API: todos leem; só o Administrador altera (Gestão
 * vê o histórico); faixa e ordem recusadas (R-CF1); 412 se outro mudou antes; trilha da auditoria;
 * a mudança vale para a próxima triagem e não recalcula a já feita (R-CF2); cache de 30 s.
 */
import { parametrosEmVigor } from '@medicore/dominio/contrato/parametros';
import { parametro, registrarParametros } from '@medicore/dominio/config/parametros';
import type { EntradaChegada } from '@medicore/dominio/schemas/emergencia';
import type { MudancaParametro, ParametrosEmVigor } from '@medicore/dominio/types';
import { sql } from 'drizzle-orm';
import * as e from '../src/banco/esquema';
import {
  esquecerParametros,
  garantirParametros,
  historicoParametros,
  obterParametros,
} from '../src/servicos/parametros';
import { usarOperacoes } from './apoio/operacoes';
import { entrarComo, type Credenciais } from './apoio/sessao';

const { api, cliente, pacienteLivre, agoraIso, repoAtendimentos } = usarOperacoes(
  '2026-11-10T10:30:00-03:00',
);

const contas = new Map<string, Credenciais>();
beforeEach(async () => {
  esquecerParametros();
  contas.clear();
  const inject = api().app.inject.bind(api().app) as Parameters<typeof entrarComo>[0];
  for (const c of ['administrador', 'gestao', 'enfermagem'] as const)
    contas.set(c, await entrarComo(inject, c));
});
afterAll(() => esquecerParametros());

const como = (conta: string, method: 'GET' | 'PUT', url: string, payload?: object) => {
  const c = contas.get(conta)!;
  return api().app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { cookie: c.cookie, 'x-csrf-token': c.csrf },
    ...(payload ? { payload } : {}),
  });
};
const mudar = (conta: string, mudancas: { chave: string; de: number; para: number }[]) =>
  como(conta, 'PUT', '/parametros', { mudancas });
const LARANJA = 'emergencia.tempoAlvo.laranja';

describe('BL-50.1 ver', () => {
  it('qualquer perfil lê os valores em vigor (no padrão)', async () => {
    const r = await como('enfermagem', 'GET', '/parametros');
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    const corpo = r.json() as ParametrosEmVigor;
    expect(parametrosEmVigor.safeParse(corpo).success).toBe(true);
    expect(corpo.valores[LARANJA]).toBe(10);
    expect(corpo.atualizadoEm).toBeNull();
  });
});

describe('BL-50.2 alterar (D43, R-CF1)', () => {
  it('só o Administrador altera; vale na hora, vai ao histórico e à auditoria', async () => {
    expect((await mudar('gestao', [{ chave: LARANJA, de: 10, para: 15 }])).statusCode).toBe(403);
    expect((await mudar('enfermagem', [{ chave: LARANJA, de: 10, para: 15 }])).statusCode).toBe(
      403,
    );

    const r = await mudar('administrador', [
      { chave: LARANJA, de: 10, para: 15 },
      { chave: 'farmacia.vencendoDias', de: 60, para: 60 }, // igual: ignorado
    ]);
    expect(r.statusCode).toBe(200);
    expect((r.json() as ParametrosEmVigor).valores[LARANJA]).toBe(15);
    expect((r.json() as ParametrosEmVigor).atualizadoEm).not.toBeNull();
    expect(parametro(LARANJA)).toBe(15);

    // O histórico: Administrador e Gestão; a Enfermagem não.
    expect((await como('enfermagem', 'GET', '/parametros/historico')).statusCode).toBe(403);
    const h = (await como('gestao', 'GET', '/parametros/historico')).json() as {
      itens: MudancaParametro[];
    };
    expect(h.itens).toHaveLength(1);
    expect(h.itens[0]).toMatchObject({ chave: LARANJA, de: 10, para: 15 });
    expect(h.itens[0]!.usuarioNome).toBeTruthy();
    const filtrado = await como(
      'gestao',
      'GET',
      `/parametros/historico?chave=farmacia.vencendoDias`,
    );
    expect(filtrado.json()).toEqual({ itens: [] });
    expect((await como('gestao', 'GET', '/parametros/historico?chave=nada')).statusCode).toBe(422);

    // A trilha da auditoria (BL-03): a gravação do parâmetro, com o antes → depois.
    const { rows } = await api().banco.dono.execute<{ entidade: string; registro_id: string }>(
      sql`select entidade, registro_id from auditoria where entidade = 'parametros'`,
    );
    expect(rows).toEqual([expect.objectContaining({ registro_id: LARANJA })]);
  });

  it('R-CF1: fora da faixa e tempos-alvo fora de ordem são recusados, sem gravar nada (422)', async () => {
    const faixa = await mudar('administrador', [
      { chave: LARANJA, de: 10, para: 3 },
      { chave: 'leitos.reservaDestaqueH', de: 2, para: 3 },
    ]);
    expect(faixa.statusCode).toBe(422);
    expect(JSON.stringify(faixa.json())).toContain('Use um valor de 5 min a 30 min.');

    const ordem = await mudar('administrador', [
      { chave: 'emergencia.tempoAlvo.amarelo', de: 60, para: 25 },
      { chave: LARANJA, de: 10, para: 30 },
    ]);
    expect(ordem.statusCode).toBe(422);
    expect(JSON.stringify(ordem.json())).toContain('cor mais grave');

    // Chave desconhecida e número quebrado: o contrato recusa.
    expect((await mudar('administrador', [{ chave: 'x', de: 1, para: 2 }])).statusCode).toBe(422);
    expect(
      (await mudar('administrador', [{ chave: LARANJA, de: 10, para: 12.5 }])).statusCode,
    ).toBe(422);

    const { rows } = await api().banco.dono.execute(sql`select * from ${e.parametros}`);
    expect(rows).toEqual([]);
    expect(parametro('leitos.reservaDestaqueH')).toBe(2);
  });

  it('R-G1: se outro mudou antes, 412 e nada muda', async () => {
    expect((await mudar('administrador', [{ chave: LARANJA, de: 10, para: 15 }])).statusCode).toBe(
      200,
    );
    // A tela de outra pessoa ainda mostrava 10.
    const r = await mudar('administrador', [{ chave: LARANJA, de: 10, para: 20 }]);
    expect(r.statusCode).toBe(412);
    expect(parametro(LARANJA)).toBe(15);
  });
});

describe('R-CF2 a partir da próxima operação', () => {
  const chegada = (): EntradaChegada => ({
    pacienteId: pacienteLivre().id,
    modoChegada: 'meios_proprios',
    queixa: 'Dor torácica',
    chegadaEm: agoraIso(),
  });
  const triagem = { risco: 'laranja' as const, profissional: 'Enf. Teste', sinais: { fc: 90 } };

  it('a triagem seguinte usa o novo tempo-alvo; a já feita fica com o prazo dela', async () => {
    const a = await cliente.registrarChegada(chegada());
    const antes = await cliente.triar(a.id, triagem, a.versao);
    expect(antes.prazo).toBe('2026-11-10T13:40:00.000Z'); // 10 min

    expect((await mudar('administrador', [{ chave: LARANJA, de: 10, para: 15 }])).statusCode).toBe(
      200,
    );

    const b = await cliente.registrarChegada(chegada());
    const depois = await cliente.triar(b.id, triagem, b.versao);
    expect(depois.prazo).toBe('2026-11-10T13:45:00.000Z'); // 15 min
    expect(repoAtendimentos.obter(a.id)!.prazo).toBe('2026-11-10T13:40:00.000Z');
  });
});

describe('38.2.1 cache curto', () => {
  it('lê o banco uma vez a cada 30 s; sem banco, fica com os últimos valores', async () => {
    const banco = api().banco.app;
    await obterParametros(banco);
    // Outra instância mudou direto no banco: este processo só vê depois do cache.
    await api().banco.dono.execute(
      sql`insert into ${e.parametros} (id, valor) values (${LARANJA}, 20)`,
    );
    await garantirParametros(banco);
    expect(parametro(LARANJA)).toBe(10);
    esquecerParametros(); // passou o tempo do cache
    await garantirParametros(banco);
    expect(parametro(LARANJA)).toBe(20);

    // Sem banco: mantém e avisa.
    esquecerParametros();
    registrarParametros({ [LARANJA]: 25 });
    const falhou = vi.fn();
    const quebrado = {
      select: () => {
        throw new Error('sem banco');
      },
    } as never;
    await garantirParametros(quebrado, falhou);
    expect(falhou).toHaveBeenCalledOnce();
    expect(parametro(LARANJA)).toBe(25);
    await garantirParametros(quebrado, falhou); // não tenta de novo antes de 30 s
    expect(falhou).toHaveBeenCalledOnce();
    expect((await historicoParametros(banco)).itens).toEqual([]);
  });
});
