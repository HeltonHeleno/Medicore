/**
 * Fase 39 (BL-51) — "Meu perfil" na API: dados (telefone cifrado), foto (fora da trilha), troca de
 * senha que encerra as outras sessões, segundo fator (ativar, trocar, códigos novos, desligar),
 * sessões abertas com o dispositivo e preferências que seguem o usuário.
 */
import { perfilUsuario } from '@medicore/dominio/contrato/perfil';
import { agora } from '@medicore/dominio/utils/relogio';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { enviadorEmMemoria } from '../src/acesso/email';
import { codigoTotp, PASSO_TOTP_S } from '../src/acesso/segredos';
import * as servico from '../src/acesso/servico';
import { usuarios } from '../src/banco/esquema';
import { semear } from '../src/banco/semear';
import { criarServidor } from '../src/servidor';
import { criarBancoDeTeste, type BancoDeTeste } from './apoio/banco';
import { cookieDe, entrarComo, type Credenciais } from './apoio/sessao';

const SENHA = 'cavalo bateria grampo correto';
const SENHA_NOVA = 'girassol trombone ladeira azul';
const INICIO = '2026-11-16T12:00:00.000Z';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
const CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36';
/** PNG de 1×1. */
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let b: BancoDeTeste;
let app: FastifyInstance;

beforeAll(async () => {
  b = await criarBancoDeTeste();
  app = await criarServidor({
    config: { AMBIENTE: 'teste', LOG_NIVEL: 'silent', DOCS: false, APP_URL: 'https://app.teste' },
    banco: b.app,
    registrarErro: () => 'evento',
    enviador: enviadorEmMemoria(),
  });
  await app.ready();
});
afterAll(async () => {
  await app.close();
  await b.encerrar();
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(INICIO));
  await b.limpar();
  await semear(b.dono);
});
afterEach(() => vi.useRealTimers());

const avancar = (ms: number) => vi.setSystemTime(new Date(agora().getTime() + ms));
const codigoAgora = (segredo: string) =>
  codigoTotp(segredo, Math.floor(agora().getTime() / 1000 / PASSO_TOTP_S));

function pedir(
  metodo: InjectOptions['method'],
  url: string,
  c: Partial<Credenciais> = {},
  payload?: unknown,
  ua?: string,
) {
  return app.inject({
    method: metodo,
    url: `/api/v1${url}`,
    payload: payload as InjectOptions['payload'],
    headers: {
      cookie: c.cookie ?? '',
      ...(c.csrf ? { 'x-csrf-token': c.csrf } : {}),
      ...(ua ? { 'user-agent': ua } : {}),
    },
  });
}

const credenciais = (r: LightMyRequestResponse): Credenciais => ({
  cookie: cookieDe(r),
  csrf: r.json().csrf,
});

/** Usuário com senha (Recepção: o MFA não é exigido), já com uma sessão aberta. */
async function usuarioComSenha(perfis: string[] = ['recepcao'], email = 'rita@hospital.com') {
  const { token, usuario } = await servico.convidar(b.app, {
    nome: 'Rita Recepcionista',
    email,
    perfis: perfis as never,
  });
  const r = await pedir('POST', '/auth/convite', {}, { token, senha: SENHA }, FIREFOX);
  expect(r.statusCode).toBe(200);
  return { c: credenciais(r), usuario, email, resposta: r.json() };
}

const entrar = async (email: string, senha = SENHA, ua = CHROME_WIN) =>
  pedir('POST', '/auth/entrar', {}, { email, senha }, ua);

describe('BL-51.1 dados e foto', () => {
  it('vê e edita o nome de exibição e o telefone (cifrado no banco); e-mail não muda', async () => {
    const { c, email } = await usuarioComSenha();
    const r = await pedir('GET', '/perfil', c);
    expect(r.statusCode).toBe(200);
    expect(perfilUsuario.safeParse(r.json()).success).toBe(true);
    expect(r.json()).toMatchObject({
      nome: 'Rita Recepcionista',
      email,
      perfis: ['recepcao'],
      mfaAtivo: false,
      mfaExigido: false,
      demonstracao: false,
      preferencias: { tema: 'sistema', paginaInicial: '/', densidade: 'confortavel' },
    });

    const ed = await pedir('PUT', '/perfil', c, {
      nomeExibicao: '  Rita  ',
      telefone: '(11) 98765-4321',
    });
    expect(ed.statusCode).toBe(200);
    expect(ed.json()).toMatchObject({ nomeExibicao: 'Rita', telefone: '11987654321', email });
    const [linha] = await b.dono.select().from(usuarios).where(eq(usuarios.email, email));
    expect(linha!.telefone).toMatch(/^enc:v1:/);
    // A sessão (cabeçalho) mostra o nome de exibição.
    expect((await pedir('GET', '/auth/sessao', c)).json().usuario.nomeExibicao).toBe('Rita');

    // Em branco apaga; telefone inválido e campo a mais são recusados.
    const limpo = await pedir('PUT', '/perfil', c, { nomeExibicao: '', telefone: '' });
    expect(limpo.json().nomeExibicao).toBeUndefined();
    expect(limpo.json().telefone).toBeUndefined();
    expect((await pedir('PUT', '/perfil', c, { nomeExibicao: 'R', telefone: '' })).statusCode).toBe(
      422,
    );
    expect(
      (await pedir('PUT', '/perfil', c, { nomeExibicao: 'Rita', telefone: '123' })).statusCode,
    ).toBe(422);
    expect(
      (await pedir('PUT', '/perfil', c, { nomeExibicao: 'Rita', telefone: '', email: 'x@y.z' }))
        .statusCode,
    ).toBe(422);
    // Sem o código de segurança, a gravação é recusada (R-AU4).
    expect(
      (await pedir('PUT', '/perfil', { cookie: c.cookie }, { nomeExibicao: '', telefone: '' }))
        .statusCode,
    ).toBe(403);
  });

  it('foto: confere o tipo pelos bytes, fica fora da trilha e sai pelo endereço da imagem', async () => {
    const { c } = await usuarioComSenha();
    expect((await pedir('GET', '/perfil/foto', c)).statusCode).toBe(404);
    const falsa = 'data:image/png;base64,' + Buffer.from('não é imagem').toString('base64');
    expect((await pedir('PUT', '/perfil/foto', c, { foto: falsa })).statusCode).toBe(422);
    expect(
      (await pedir('PUT', '/perfil/foto', c, { foto: 'data:image/gif;base64,R0lG' })).statusCode,
    ).toBe(422);

    const r = await pedir('PUT', '/perfil/foto', c, { foto: PNG });
    expect(r.statusCode).toBe(200);
    expect(r.json().fotoEm).toBe(INICIO);
    const img = await pedir('GET', `/perfil/foto?v=${encodeURIComponent(INICIO)}`, c);
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cache-control']).toBe('private, max-age=86400');
    expect(img.rawPayload.subarray(1, 4).toString()).toBe('PNG');
    expect((await pedir('GET', '/auth/sessao', c)).json().usuario.fotoEm).toBe(INICIO);

    const { rows } = await b.dono.execute<{ t: string }>(
      sql`select coalesce(campos::text, '') as t from auditoria where entidade = 'usuarios'`,
    );
    expect(rows.some((x) => x.t.includes('foto_em'))).toBe(true);
    expect(rows.some((x) => x.t.includes('data:image'))).toBe(false);

    const sem = await pedir('DELETE', '/perfil/foto', c);
    expect(sem.json().fotoEm).toBeUndefined();
    expect((await pedir('GET', '/perfil/foto', c)).statusCode).toBe(404);
  });
});

describe('BL-51.2 trocar a senha', () => {
  it('confere a atual, aplica R-AU1 e encerra só as outras sessões', async () => {
    const { c, email } = await usuarioComSenha();
    const outra = credenciais(await entrar(email));
    const trocar = (atual: string, nova: string) =>
      pedir('POST', '/perfil/senha', c, { senhaAtual: atual, senhaNova: nova });

    const errada = await trocar('outra senha qualquer', SENHA_NOVA);
    expect(errada.statusCode).toBe(409);
    expect(errada.json()).toMatchObject({ codigo: 'codigo_incorreto', campo: 'senhaAtual' });
    expect((await trocar(SENHA, 'curta')).json().campos).toHaveProperty('senhaNova');
    expect((await trocar(SENHA, SENHA)).json().campos.senhaNova).toBe(
      'A senha nova precisa ser diferente da atual.',
    );

    const ok = await trocar(SENHA, SENHA_NOVA);
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ encerradas: 1 });
    expect((await pedir('GET', '/auth/sessao', outra)).statusCode).toBe(401);
    expect((await pedir('GET', '/auth/sessao', c)).statusCode).toBe(200);
    expect((await entrar(email)).statusCode).toBe(409);
    expect((await entrar(email, SENHA_NOVA)).statusCode).toBe(200);
  });

  it('R-AU3: errar a senha atual conta no bloqueio do e-mail', async () => {
    const { c } = await usuarioComSenha();
    const tentar = () =>
      pedir('POST', '/perfil/senha', c, { senhaAtual: 'errada errada', senhaNova: SENHA_NOVA });
    for (let i = 0; i < 4; i++) expect((await tentar()).statusCode).toBe(409);
    expect((await tentar()).statusCode).toBe(429);
    expect(
      (await pedir('POST', '/perfil/senha', c, { senhaAtual: SENHA, senhaNova: SENHA_NOVA }))
        .statusCode,
    ).toBe(429);
  });

  it('conta de demonstração: sem senha para trocar; preferências e dados, sim', async () => {
    const c = await entrarComo(app.inject.bind(app) as never, 'recepcao');
    const r = await pedir('POST', '/perfil/senha', c, { senhaAtual: 'x', senhaNova: SENHA_NOVA });
    expect(r.statusCode).toBe(409);
    expect((await pedir('POST', '/perfil/mfa/iniciar', c, { senhaAtual: 'x' })).statusCode).toBe(
      409,
    );
    expect((await pedir('GET', '/perfil', c)).json().demonstracao).toBe(true);
    const pref = {
      tema: 'escuro',
      paginaInicial: '/consultas',
      densidade: 'compacta',
      idioma: 'pt-BR',
    };
    // Fase 42: sem o aviso sonoro (cliente de antes), vale o padrão, desligado.
    expect((await pedir('PUT', '/perfil/preferencias', c, pref)).json()).toEqual({
      ...pref,
      somAlertas: false,
    });
  });
});

describe('BL-51.3 segundo fator', () => {
  it('ativar: o segredo só vale depois do primeiro código; códigos novos; desligar', async () => {
    const { c, email } = await usuarioComSenha();
    expect(
      (await pedir('POST', '/perfil/mfa/iniciar', c, { senhaAtual: 'errada errada' })).statusCode,
    ).toBe(409);
    const ini = await pedir('POST', '/perfil/mfa/iniciar', c, { senhaAtual: SENHA });
    expect(ini.statusCode).toBe(200);
    expect(ini.headers['cache-control']).toBe('no-store');
    const { segredo, qrSvg } = ini.json() as { segredo: string; qrSvg: string };
    expect(qrSvg).toContain('<svg');
    // Ainda não ligado: a entrada continua só com a senha.
    expect((await entrar(email)).json().etapa).toBe('ativa');

    expect(
      (await pedir('POST', '/perfil/mfa/concluir', c, { codigo: '000000' })).json().codigo,
    ).toBe('codigo_incorreto');
    const fim = await pedir('POST', '/perfil/mfa/concluir', c, { codigo: codigoAgora(segredo) });
    expect(fim.statusCode).toBe(200);
    const { codigos } = fim.json() as { codigos: string[] };
    expect(codigos).toHaveLength(10);
    expect((await pedir('GET', '/perfil', c)).json()).toMatchObject({
      mfaAtivo: true,
      codigosRestantes: 10,
    });
    expect((await entrar(email)).json().etapa).toBe('mfa');

    // Códigos novos: os anteriores deixam de valer.
    const novos = await pedir('POST', '/perfil/mfa/codigos', c, { senhaAtual: SENHA });
    expect(novos.json().codigos).toHaveLength(10);
    expect(novos.json().codigos).not.toEqual(codigos);
    const login = credenciais(await entrar(email));
    expect((await pedir('POST', '/auth/mfa', login, { codigo: codigos[0] })).statusCode).toBe(409);

    // Desligar (a Recepção não exige).
    const off = await pedir('POST', '/perfil/mfa/desligar', c, { senhaAtual: SENHA });
    expect(off.json()).toMatchObject({ mfaAtivo: false, codigosRestantes: 0 });
    expect((await entrar(email)).json().etapa).toBe('ativa');
    expect((await pedir('POST', '/perfil/mfa/codigos', c, { senhaAtual: SENHA })).statusCode).toBe(
      409,
    );
  });

  it('trocar o aplicativo: o segredo antigo vale até o novo ser confirmado; a configuração expira', async () => {
    const { c, email } = await usuarioComSenha(['gestao'], 'gil@hospital.com');
    // Gestão exige MFA (R-AU2): a sessão do convite está na etapa de configurar.
    const conf = await pedir('POST', '/auth/mfa/configurar', c);
    const antigo = conf.json().segredo as string;
    const ativa = credenciais(
      await pedir('POST', '/auth/mfa/confirmar', c, { codigo: codigoAgora(antigo) }),
    );
    expect((await pedir('GET', '/perfil', ativa)).json().mfaExigido).toBe(true);
    expect(
      (await pedir('POST', '/perfil/mfa/desligar', ativa, { senhaAtual: SENHA })).statusCode,
    ).toBe(409);

    const novo = (await pedir('POST', '/perfil/mfa/iniciar', ativa, { senhaAtual: SENHA })).json()
      .segredo as string;
    avancar(PASSO_TOTP_S * 1000 * 3);
    const login = credenciais(await entrar(email));
    expect(
      (await pedir('POST', '/auth/mfa', login, { codigo: codigoAgora(antigo) })).statusCode,
    ).toBe(200);

    avancar(11 * 60_000);
    const expirada = await pedir('POST', '/perfil/mfa/concluir', ativa, {
      codigo: codigoAgora(novo),
    });
    expect(expirada.statusCode).toBe(409);
    expect(expirada.json().mensagem).toBe('Comece de novo: a configuração expirou.');
  });
});

describe('BL-51.3 sessões abertas', () => {
  it('lista com o dispositivo; encerra uma, as outras; a atual não sai pela lista', async () => {
    const { c, email } = await usuarioComSenha();
    const outra = credenciais(await entrar(email));
    avancar(60_000);
    const terceira = credenciais(
      await entrar(email, SENHA, 'Mozilla/5.0 (iPhone) Version/18.0 Safari/605.1'),
    );

    const lista = (await pedir('GET', '/perfil/sessoes', c)).json().itens as {
      id: string;
      dispositivo: string;
      atual: boolean;
    }[];
    expect(lista.map((s) => s.dispositivo).sort()).toEqual([
      'Chrome no Windows',
      'Firefox no Linux',
      'Safari no iPhone',
    ]);
    const atual = lista.find((s) => s.atual)!;
    expect(atual.dispositivo).toBe('Firefox no Linux');
    expect((await pedir('DELETE', `/perfil/sessoes/${atual.id}`, c)).statusCode).toBe(409);
    expect((await pedir('DELETE', `/perfil/sessoes/${'0'.repeat(64)}`, c)).statusCode).toBe(404);

    const chrome = lista.find((s) => s.dispositivo === 'Chrome no Windows')!;
    expect((await pedir('DELETE', `/perfil/sessoes/${chrome.id}`, c)).statusCode).toBe(204);
    expect((await pedir('GET', '/auth/sessao', outra)).statusCode).toBe(401);

    expect((await pedir('POST', '/perfil/sessoes/encerrar-outras', c)).json()).toEqual({
      encerradas: 1,
    });
    expect((await pedir('GET', '/auth/sessao', terceira)).statusCode).toBe(401);
    expect((await pedir('GET', '/perfil/sessoes', c)).json().itens).toHaveLength(1);

    // A sessão de outra pessoa não é encerrada por esta conta.
    const outraPessoa = await usuarioComSenha(['farmacia'], 'fabio@hospital.com');
    const dela = (await pedir('GET', '/perfil/sessoes', outraPessoa.c)).json().itens[0].id;
    expect((await pedir('DELETE', `/perfil/sessoes/${dela}`, c)).statusCode).toBe(404);
  });
});

describe('BL-51.4 preferências', () => {
  it('ficam na conta: a próxima entrada (outro navegador) já vem com elas', async () => {
    const { c, email } = await usuarioComSenha();
    const pref = {
      tema: 'escuro',
      paginaInicial: '/leitos',
      densidade: 'compacta',
      idioma: 'pt-BR',
      // Fase 42 (BL-06.3): o aviso sonoro também fica na conta.
      somAlertas: true,
    };
    expect((await pedir('PUT', '/perfil/preferencias', c, pref)).json()).toEqual(pref);
    expect((await entrar(email)).json().usuario.preferencias).toEqual(pref);
    expect(
      (await pedir('PUT', '/perfil/preferencias', c, { ...pref, tema: 'roxo' })).statusCode,
    ).toBe(422);
    expect(
      (await pedir('PUT', '/perfil/preferencias', c, { ...pref, paginaInicial: '/x' })).statusCode,
    ).toBe(422);
  });
});
