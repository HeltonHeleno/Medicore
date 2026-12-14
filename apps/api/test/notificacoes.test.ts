/**
 * Fase 37 (BL-44, D42, 37.T.1) — O sino na API: cada perfil recebe só os seus grupos, sem dado
 * clínico; lida por usuário; "Marcar todas"; preferências (as obrigatórias ficam); guarda de 90 dias.
 */
import { listaNotificacoes } from '@medicore/dominio/contrato/notificacoes';
import type { ListaNotificacoes } from '@medicore/dominio/types';
import { diaDaSemana, hojeNoFuso, somarDias } from '@medicore/dominio/utils/datas';
import { sql } from 'drizzle-orm';
import { semear } from '../src/banco/semear';
import { executarRotinasDoDia } from '../src/rotinas/agendador';
import { limparLidasAntigas } from '../src/servicos/notificacoes';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo, type Credenciais } from './apoio/sessao';

let api: ApiDeTeste;
const contas = new Map<string, Credenciais>();
beforeAll(async () => {
  api = await criarApiDeTeste();
  await semear(api.banco.dono, { substituir: true });
  const inject = api.app.inject.bind(api.app) as Parameters<typeof entrarComo>[0];
  for (const c of ['farmacia', 'enfermagem', 'nir', 'recepcao', 'administrador', 'gestao'] as const)
    contas.set(c, await entrarComo(inject, c));
}, 60_000);
afterAll(async () => api.encerrar());

const como = (conta: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) => {
  const c = contas.get(conta)!;
  return api.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { cookie: c.cookie, 'x-csrf-token': c.csrf },
    ...(payload ? { payload } : {}),
  });
};
const lista = async (conta: string) =>
  (await como(conta, 'GET', '/notificacoes')).json() as ListaNotificacoes;
const grupos = (l: ListaNotificacoes) => [...new Set(l.itens.map((n) => n.grupo))].sort();

describe('BL-44.1/44.2 quem recebe o quê', () => {
  it('cada perfil, só os seus grupos; o contrato confere; o Administrador não recebe', async () => {
    const r = await como('farmacia', 'GET', '/notificacoes');
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(listaNotificacoes.safeParse(r.json()).success).toBe(true);
    expect(grupos(await lista('farmacia'))).toEqual(['estoque']);
    expect(grupos(await lista('enfermagem'))).toEqual(['emergencia']);
    expect(grupos(await lista('nir'))).toEqual(['leitos', 'pedidos_leito']);
    expect(grupos(await lista('gestao'))).toEqual(['leitos']);
    expect(await lista('administrador')).toEqual({ itens: [], naoLidas: 0 });
    // A conta de demonstração "equipe completa" tem todos os perfis.
    const todos = (await api.app.inject({ method: 'GET', url: '/api/v1/notificacoes' })).json();
    expect(grupos(todos as ListaNotificacoes).length).toBeGreaterThanOrEqual(3);
  });

  it('37.1.2: nenhum texto traz o nome de um paciente', async () => {
    const { rows } = await api.banco.dono.execute<{ nome: string }>(
      sql`select nome from pacientes`,
    );
    const texto = JSON.stringify([await lista('enfermagem'), await lista('nir')]);
    for (const { nome } of rows) expect(texto).not.toContain(nome);
  });
});

describe('BL-44.3 marcar como lida (por usuário)', () => {
  it('uma, depois todas; a de outro usuário não muda; chave de fora é ignorada', async () => {
    const antes = await lista('farmacia');
    expect(antes.naoLidas).toBe(antes.itens.length);
    const primeira = antes.itens[0]!.chave;
    const r = await como('farmacia', 'POST', '/notificacoes/lidas', {
      chaves: [primeira, 'alerta-vermelho-de-outro-grupo'],
    });
    expect(r.statusCode).toBe(200);
    const depois = r.json() as ListaNotificacoes;
    expect(depois.naoLidas).toBe(antes.naoLidas - 1);
    expect((await lista('farmacia')).itens.find((n) => n.chave === primeira)!.lida).toBe(true);

    const todas = (await como('farmacia', 'POST', '/notificacoes/lidas', { todas: true })).json();
    expect((todas as ListaNotificacoes).naoLidas).toBe(0);
    expect((await lista('farmacia')).naoLidas).toBe(0);
    // A enfermagem continua com as dela.
    expect((await lista('enfermagem')).naoLidas).toBeGreaterThan(0);
    const { rows } = await api.banco.dono.execute<{ n: number }>(
      sql`select count(*)::int as n from notificacoes_lidas where chave = 'alerta-vermelho-de-outro-grupo'`,
    );
    expect(rows[0]!.n).toBe(0);
  });

  it('a leitura de uma situação que já se resolveu sai (se voltar, volta não lida)', async () => {
    const { rows } = await api.banco.dono.execute<{ usuario_id: string }>(
      sql`select usuario_id from notificacoes_lidas limit 1`,
    );
    const usuario = rows[0]!.usuario_id;
    await api.banco.dono.execute(
      sql`insert into notificacoes_lidas (usuario_id, chave) values (${usuario}, 'estoque-sumiu-baixo')`,
    );
    await como('farmacia', 'POST', '/notificacoes/lidas', { todas: true });
    const r = await api.banco.dono.execute<{ n: number }>(
      sql`select count(*)::int as n from notificacoes_lidas where chave = 'estoque-sumiu-baixo'`,
    );
    expect(r.rows[0]!.n).toBe(0);
  });

  it('entrada inválida: 422', async () => {
    expect((await como('farmacia', 'POST', '/notificacoes/lidas', { chaves: [] })).statusCode).toBe(
      422,
    );
    expect((await como('farmacia', 'POST', '/notificacoes/lidas', {})).statusCode).toBe(422);
  });
});

describe('BL-44.4 preferências', () => {
  it('desligar um grupo esconde o que não é obrigatório; grupo fora do perfil é ignorado', async () => {
    expect((await como('nir', 'GET', '/notificacoes/preferencias')).json()).toEqual({
      desligados: [],
    });
    const r = await como('nir', 'PUT', '/notificacoes/preferencias', {
      desligados: ['leitos', 'estoque'],
    });
    expect(r.json()).toEqual({ desligados: ['leitos'] });
    const l = await lista('nir');
    expect(l.itens.every((n) => n.grupo !== 'leitos' || n.obrigatoria)).toBe(true);
    expect(l.itens.some((n) => n.grupo === 'pedidos_leito')).toBe(true);
    await como('nir', 'PUT', '/notificacoes/preferencias', { desligados: [] });
    expect(grupos(await lista('nir'))).toEqual(['leitos', 'pedidos_leito']);
    expect(
      (await como('nir', 'PUT', '/notificacoes/preferencias', { desligados: ['x'] })).statusCode,
    ).toBe(422);
  });
});

describe('guarda de 90 dias (37.0.2)', () => {
  it('a rotina do dia tira as leituras antigas', async () => {
    const { rows } = await api.banco.dono.execute<{ usuario_id: string }>(
      sql`select usuario_id from notificacoes_lidas limit 1`,
    );
    const usuario = rows[0]!.usuario_id;
    await api.banco.dono.execute(sql`insert into notificacoes_lidas (usuario_id, chave, lida_em)
      values (${usuario}, 'velha', now() - interval '91 days'), (${usuario}, 'recente', now() - interval '89 days')`);
    expect(await limparLidasAntigas(api.banco.app)).toEqual({ removidas: 1 });
    const r = await executarRotinasDoDia(api.banco.app, () => 'evento', { retencao: false });
    expect(r.notificacoes).toEqual({ removidas: 0 });
    const n = await api.banco.dono.execute<{ chave: string }>(
      sql`select chave from notificacoes_lidas where chave in ('velha', 'recente')`,
    );
    expect(n.rows.map((x) => x.chave)).toEqual(['recente']);
  });
});

describe('Fase 44 (BL-12.3): horário liberado com a lista de espera', () => {
  it('a Recepção é avisada quando um horário com compatíveis na lista é liberado; a Enfermagem não inclui', async () => {
    let dia = somarDias(hojeNoFuso(), 7);
    while (diaDaSemana(dia) !== 1) dia = somarDias(dia, 1);
    const negado = await como('enfermagem', 'POST', '/espera', {
      pacienteId: 'pac-lucas-ferreira',
      medicoId: 'med-paulo-mendes',
      periodos: ['manha'],
      prioridade: 'alta',
    });
    expect(negado.statusCode).toBe(403);
    const incluido = await como('recepcao', 'POST', '/espera', {
      pacienteId: 'pac-lucas-ferreira',
      medicoId: 'med-paulo-mendes',
      periodos: ['manha'],
      prioridade: 'alta',
    });
    expect(incluido.statusCode).toBe(201);
    const marcada = await como('recepcao', 'POST', '/consultas', {
      pacienteId: 'pac-ana-silva',
      medicoId: 'med-paulo-mendes',
      data: dia,
      hora: '09:00',
      duracaoMin: 30,
      tipo: 'retorno',
    });
    expect(marcada.statusCode).toBe(201);
    const { id, versao } = marcada.json() as { id: string; versao: number };
    expect((await lista('recepcao')).itens.some((n) => n.chave.startsWith('vaga-'))).toBe(false);
    const cancelada = await api.app.inject({
      method: 'POST',
      url: `/api/v1/consultas/${id}/cancelar`,
      headers: {
        cookie: contas.get('recepcao')!.cookie,
        'x-csrf-token': contas.get('recepcao')!.csrf,
        'if-match': `"v${versao}"`,
      },
      payload: { motivo: 'Paciente desmarcou' },
    });
    expect(cancelada.statusCode).toBe(200);
    const aviso = (await lista('recepcao')).itens.find((n) => n.chave.startsWith('vaga-'));
    expect(aviso).toMatchObject({
      grupo: 'agenda',
      titulo: 'Horário liberado: 1 paciente na lista de espera',
      link: `/consultas/espera?vaga=${id}`,
      lida: false,
    });
    expect(aviso!.titulo).not.toContain('Lucas');
    expect((await lista('enfermagem')).itens.some((n) => n.chave.startsWith('vaga-'))).toBe(false);
  });
});
