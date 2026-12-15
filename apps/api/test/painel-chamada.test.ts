/**
 * Fase 50 (BL-31, D53) — Painel de chamada na API: as TVs com token de dispositivo (criar, ligar,
 * revogar), o que a TV recebe (número e sala, nunca o nome), a sala no chamado (E3), o canal só com
 * os atendimentos e as permissões.
 */
import { painelChamada as contrato } from '@medicore/dominio/contrato/painel-chamada';
import type { Atendimento, Paciente } from '@medicore/dominio/types';
import type { PainelChamada } from '@medicore/dominio/types/painel-chamada';
import { and, eq, sql } from 'drizzle-orm';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { deLinha } from '../src/banco/conversao';
import { atendimentos, medicos, pacientes } from '../src/banco/esquema';
import { semear } from '../src/banco/semear';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo } from './apoio/sessao';

let api: ApiDeTeste;
let porta: number;
beforeAll(async () => {
  api = await criarApiDeTeste(undefined, {
    eventos: { duracaoMs: 3_000, pingMs: 200, sessaoMs: 150, janelaMs: 20 },
  });
  await semear(api.banco.dono, { substituir: true });
  await api.app.listen({ port: 0, host: '127.0.0.1' });
  porta = (api.app.server.address() as AddressInfo).port;
  await vi.waitFor(() => expect(api.app.canalEventos.escutando).toBe(true));
}, 60_000);
afterAll(() => api.encerrar());

const v1 = (url: string) => `/api/v1${url}`;
/** Pedido da TV: só o cookie do painel (sem sessão de pessoa). */
const daTv = (url: string, cookie: string) =>
  api.app.inject({ method: 'GET', url: v1(url), headers: { cookie } });

async function novaTv(nome = 'TV da recepção') {
  const r = await api.app.inject({
    method: 'POST',
    url: v1('/paineis-chamada'),
    payload: { nome },
  });
  expect(r.statusCode, r.body).toBe(201);
  const { painel, token } = r.json() as { painel: { id: string }; token: string };
  const ligar = await api.app.inject({
    method: 'POST',
    url: v1('/painel-chamada/ligar'),
    payload: { token },
    headers: { cookie: '' },
  });
  expect(ligar.statusCode, ligar.body).toBe(200);
  const setCookie = String(ligar.headers['set-cookie']);
  expect(setCookie).toMatch(
    /^medicore_painel=[\w-]+; Path=\/api\/v1\/painel-chamada; HttpOnly; Secure; SameSite=Lax/,
  );
  return { id: painel.id, token, cookie: setCookie.split(';')[0]! };
}

async function chamarAlguem(sala: string) {
  const [l] = await api.banco.dono
    .select()
    .from(atendimentos)
    .where(eq(atendimentos.status, 'aguardando_atendimento'))
    .limit(1);
  const a = deLinha<Atendimento>(atendimentos, l!);
  const [m] = await api.banco.dono.select().from(medicos).where(eq(medicos.ativo, true)).limit(1);
  const r = await api.app.inject({
    method: 'POST',
    url: v1(`/atendimentos/${a.id}/chamar`),
    payload: { medicoId: m!.id, sala },
    headers: { 'if-match': `"v${a.versao}"` },
  });
  expect(r.statusCode, r.body).toBe(200);
  return a;
}

describe('a TV (BL-31.1, D53)', () => {
  it('sem o cookie do painel, ou com um token errado: 401', async () => {
    expect((await daTv('/painel-chamada', '')).statusCode).toBe(401);
    expect((await daTv('/painel-chamada', 'medicore_painel=errado')).statusCode).toBe(401);
    const r = await api.app.inject({
      method: 'POST',
      url: v1('/painel-chamada/ligar'),
      payload: { token: 'x'.repeat(43) },
      headers: { cookie: '' },
    });
    expect(r.statusCode).toBe(401);
  });

  it('a chamada com sala aparece com número e sala, sem nome nem queixa', async () => {
    const tv = await novaTv();
    const a = await chamarAlguem('Consultório 3');
    const r = await daTv('/painel-chamada', tv.cookie);
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(contrato.safeParse(r.json()).success).toBe(true);
    const p = r.json() as PainelChamada;
    expect(p.chamadas[0]).toMatchObject({ numero: a.numero, sala: 'Consultório 3' });
    expect(p.esperas).toHaveLength(5);
    // Nada do paciente no corpo.
    const paciente = a.pacienteId
      ? deLinha<Paciente>(
          pacientes,
          (await api.banco.dono.select().from(pacientes).where(eq(pacientes.id, a.pacienteId)))[0]!,
        )
      : undefined;
    for (const proibido of [a.queixa, a.id, paciente?.nome, a.provisorio?.descricao].filter(
      (x): x is string => Boolean(x),
    )) {
      expect(r.body.includes(proibido), proibido).toBe(false);
    }
  });

  it('o evento do chamado guarda a sala; sala fora da lista é E-01', async () => {
    const a = await chamarAlguem('Sala de medicação');
    const [l] = await api.banco.dono.select().from(atendimentos).where(eq(atendimentos.id, a.id));
    expect(deLinha<Atendimento>(atendimentos, l!).eventos.at(-1)).toMatchObject({
      tipo: 'chamado',
      sala: 'Sala de medicação',
    });
    const [outro] = await api.banco.dono
      .select()
      .from(atendimentos)
      .where(eq(atendimentos.status, 'aguardando_atendimento'))
      .limit(1);
    const r = await api.app.inject({
      method: 'POST',
      url: v1(`/atendimentos/${outro!.id}/chamar`),
      payload: { medicoId: 'qualquer', sala: 'Banheiro' },
      headers: { 'if-match': `"v${outro!.versao}"` },
    });
    expect(r.statusCode).toBe(422);
    expect(Object.keys((r.json() as { campos: object }).campos)).toContain('sala');
  });

  it('revogar desliga a TV na hora; a trilha registra criar, ligar e revogar', async () => {
    const tv = await novaTv('TV do corredor');
    expect((await daTv('/painel-chamada', tv.cookie)).statusCode).toBe(200);
    const r = await api.app.inject({
      method: 'POST',
      url: v1(`/paineis-chamada/${tv.id}/revogar`),
    });
    expect(r.json()).toMatchObject({ nome: 'TV do corredor', revogadoEm: expect.any(String) });
    expect((await daTv('/painel-chamada', tv.cookie)).statusCode).toBe(401);
    const lista = (await api.app.inject({ method: 'GET', url: v1('/paineis-chamada') })).json() as {
      id: string;
      ativadoEm?: string;
    }[];
    expect(lista.find((p) => p.id === tv.id)?.ativadoEm).toEqual(expect.any(String));
    // O token nunca volta na lista.
    expect(JSON.stringify(lista)).not.toContain(tv.token);
    const { rows } = await api.banco.dono.execute<{ acao: string; usuario_nome: string | null }>(
      sql`select acao, usuario_nome from auditoria where entidade = 'paineis_chamada' and registro_id = ${tv.id} order by id`,
    );
    expect(rows.map((x) => x.acao)).toEqual(['inclusao', 'alteracao', 'alteracao']);
    expect(rows[1]!.usuario_nome).toBe('Painel de chamada (TV do corredor)');
    expect(
      (await api.app.inject({ method: 'POST', url: v1('/paineis-chamada/nao-existe/revogar') }))
        .statusCode,
    ).toBe(404);
  });

  it('só o Administrador cadastra TVs', async () => {
    const inject = api.app.inject.bind(api.app) as Parameters<typeof entrarComo>[0];
    const gestao = await entrarComo(inject, 'gestao');
    const r = await api.app.inject({
      method: 'GET',
      url: v1('/paineis-chamada'),
      headers: { cookie: gestao.cookie },
    });
    expect(r.statusCode).toBe(403);
  });
});

describe('o canal da TV (BL-31.3)', () => {
  it('recebe só os atendimentos; com o painel revogado, fecha com `sessao`', async () => {
    const tv = await novaTv('TV do canal');
    const mensagens: string[] = [];
    let status = 0;
    const req = http.get(
      {
        host: '127.0.0.1',
        port: porta,
        path: '/api/v1/painel-chamada/eventos',
        headers: { cookie: tv.cookie },
      },
      (res) => {
        status = res.statusCode ?? 0;
        res.setEncoding('utf8');
        res.on('data', (parte: string) => mensagens.push(parte));
      },
    );
    await vi.waitFor(() => expect(status).toBe(200));
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBeGreaterThan(0));
    // Um paciente muda: a TV não fica sabendo.
    await api.banco.dono
      .update(pacientes)
      .set({ observacoes: 'mudou' })
      .where(and(eq(pacientes.ativo, true)));
    await chamarAlguem('Consultório 1');
    await vi.waitFor(() => expect(mensagens.join('')).toContain('"colecao":"atendimentos"'));
    expect(mensagens.join('')).not.toContain('"colecao":"pacientes"');
    await api.app.inject({ method: 'POST', url: v1(`/paineis-chamada/${tv.id}/revogar`) });
    await vi.waitFor(() => expect(mensagens.join('')).toContain('event: sessao'));
    req.destroy();
  });

  it('sem o painel: 401', async () => {
    const r = await daTv('/painel-chamada/eventos', '');
    expect(r.statusCode).toBe(401);
  });
});
