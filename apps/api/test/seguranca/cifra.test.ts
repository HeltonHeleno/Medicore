/**
 * Fase 30 (30.T) — Criptografia de campo, chave pelo Cloud KMS, cifra dos dados antigos,
 * configuração dos ambientes publicados e cabeçalhos de segurança.
 *
 * O teste principal: uma **cópia do banco** (tudo o que o dono das tabelas lê, inclusive a
 * auditoria) não tem nenhum CPF, telefone ou e-mail de paciente ou médico em texto aberto.
 */
import { semearMedicos } from '@medicore/dominio/seeds/medicos';
import { semearPacientes } from '@medicore/dominio/seeds/pacientes';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { semear } from '../../src/banco/semear';
import { bancoProtegido, lerConfig } from '../../src/config';
import * as cliente from '../../src/servicos/pacientes';
import {
  cifrar,
  decifrar,
  definirChaveMestra,
  ErroDecifrar,
  estaCifrado,
  indiceCego,
  usandoChaveDeDesenvolvimento,
  usarChaveDeDesenvolvimento,
} from '../../src/seguranca/cifra';
import { cifrarLinha, decifrarLinha, indicePara } from '../../src/seguranca/campos';
import { abrirComKms, carregarChaves, ErroChave } from '../../src/seguranca/chaves';
import { cifrarDadosExistentes } from '../../src/seguranca/cifrar-existentes';
import { criarServidor } from '../../src/servidor';
import { criarBancoDeTeste, type BancoDeTeste } from '../apoio/banco';

let b: BancoDeTeste;
beforeAll(async () => {
  b = await criarBancoDeTeste();
});
afterAll(async () => {
  await b.encerrar();
});
beforeEach(async () => {
  await b.limpar();
});
afterEach(() => usarChaveDeDesenvolvimento());

describe('a cifra (AES-256-GCM, IV sintético)', () => {
  it('ida e volta; o mesmo valor dá o mesmo texto; outro campo dá outro texto', () => {
    const a = cifrar('52998224725', 'pacientes.cpf');
    expect(a).toMatch(/^enc:v1:[\w-]+$/);
    expect(a).not.toContain('52998224725');
    expect(cifrar('52998224725', 'pacientes.cpf')).toBe(a);
    expect(cifrar('52998224725', 'pacientes.telefone')).not.toBe(a);
    expect(cifrar(a, 'pacientes.cpf')).toBe(a);
    expect(decifrar(a, 'pacientes.cpf')).toBe('52998224725');
    expect(decifrar('texto aberto antigo', 'pacientes.cpf')).toBe('texto aberto antigo');
    expect(estaCifrado(a)).toBe(true);
    expect(estaCifrado(42)).toBe(false);
  });

  it('valor copiado para outro campo, adulterado ou lido com outra chave não decifra', () => {
    const a = cifrar('11987654321', 'pacientes.telefone');
    expect(() => decifrar(a, 'medicos.telefone')).toThrow(ErroDecifrar);
    const bytes = Buffer.from(a.slice(7), 'base64url');
    bytes[14] = bytes[14]! ^ 1;
    expect(() => decifrar(`enc:v1:${bytes.toString('base64url')}`, 'pacientes.telefone')).toThrow(
      ErroDecifrar,
    );
    expect(() => decifrar('enc:v1:abc', 'pacientes.telefone')).toThrow(ErroDecifrar);
    definirChaveMestra(Buffer.alloc(32, 7));
    expect(usandoChaveDeDesenvolvimento()).toBe(false);
    expect(() => decifrar(a, 'pacientes.telefone')).toThrow(ErroDecifrar);
    expect(() => definirChaveMestra(Buffer.alloc(16))).toThrow(/32 bytes/);
  });

  it('linha: cifra os campos e os de dentro do JSON, preenche e tira os índices', () => {
    const linha: Record<string, unknown> = cifrarLinha('pacientes', {
      id: 'p1',
      nome: 'Ana',
      cpf: '52998224725',
      telefone: '(11) 98765-4321',
      email: 'ana@exemplo.com',
      responsavel: { nome: 'Mãe', cpf: '11144477735', telefone: '11912345678', parentesco: 'mãe' },
      contatoEmergencia: { nome: 'Pai', telefone: '11900000000', parentesco: 'pai' },
    });
    expect(JSON.stringify(linha)).not.toMatch(
      /52998224725|98765|ana@exemplo|11144477735|11912345678|11900000000/,
    );
    expect(linha.nome).toBe('Ana');
    expect(linha.cpfHash).toBe(indicePara('pacientes', 'cpf', '529.982.247-25'));
    expect(linha.telefoneHash).toBe(indicePara('pacientes', 'telefone', '11987654321'));
    const volta = decifrarLinha('pacientes', linha);
    expect(volta).toMatchObject({ cpf: '52998224725', email: 'ana@exemplo.com' });
    expect(volta.responsavel).toMatchObject({ cpf: '11144477735', nome: 'Mãe' });
    expect(volta).not.toHaveProperty('cpfHash');
    // Alteração parcial: só o que veio; apagar o campo apaga o índice.
    expect(cifrarLinha('pacientes', { email: undefined })).toEqual({ email: undefined });
    expect(cifrarLinha('medicos', { telefone: null })).toEqual({
      telefone: null,
      telefoneHash: null,
    });
    expect(cifrarLinha('leitos', { id: 'x' })).toEqual({ id: 'x' });
    expect(indicePara('medicos', 'email', ' Ana@Exemplo.com ')).toBe(
      indiceCego('ana@exemplo.com', 'medicos.email'),
    );
    expect(() => indicePara('pacientes', 'email', 'x')).toThrow(/índice cego/);
  });
});

describe('uma cópia do banco não expõe identificadores (BL-04.2)', () => {
  it('pacientes, médicos e a auditoria sem CPF, telefone nem e-mail legíveis', async () => {
    await semear(b.dono);
    // E uma gravação pela API (passa pela auditoria).
    const app: FastifyInstance = await criarServidor({
      config: { AMBIENTE: 'teste', LOG_NIVEL: 'silent', DOCS: false },
      banco: b.app,
      registrarErro: () => 'x',
    });
    await app.ready();
    try {
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/demonstracao',
        payload: { conta: 'recepcao' },
      });
      const cookie = String(login.headers['set-cookie']).split(';')[0]!;
      const r = await app.inject({
        method: 'POST',
        url: '/api/v1/pacientes',
        headers: { cookie, 'x-csrf-token': login.json().csrf },
        payload: {
          nome: 'Cópia de Segurança',
          cpf: '52998224725',
          dataNascimento: '1990-01-01',
          sexo: 'feminino',
          telefone: '11955554444',
          email: 'copia@exemplo.com',
          convenio: { tipo: 'particular' },
          consentimentoLgpd: true,
        },
      });
      expect(r.statusCode).toBe(201);
      // A API devolve aberto para quem pode ver.
      expect(r.json()).toMatchObject({ cpf: '52998224725', telefone: '11955554444' });
    } finally {
      await app.close();
    }

    const despejo = JSON.stringify(
      (
        await b.dono.execute(sql`
          select (select json_agg(p) from pacientes p) as pacientes,
                 (select json_agg(m) from medicos m) as medicos,
                 (select json_agg(a) from auditoria a) as auditoria`)
      ).rows,
    );
    const segredos = [
      '52998224725',
      '11955554444',
      'copia@exemplo.com',
      ...semearPacientes().flatMap((p) => [
        p.cpf ?? '',
        p.telefone.replace(/\D/g, ''),
        p.email ?? '',
      ]),
      ...semearMedicos().flatMap((m) => [m.email, m.telefone.replace(/\D/g, '')]),
    ].filter((v) => v.length >= 8);
    for (const s of segredos) expect(despejo, s).not.toContain(s);
    // Os formatados também não (telefone com máscara, como o domínio grava).
    for (const p of semearPacientes()) expect(despejo).not.toContain(p.telefone);
  });

  it('a busca exata por CPF e por telefone continua funcionando', async () => {
    await semear(b.dono);
    const [p] = semearPacientes();
    const r = await cliente.listarPacientes(b.app, {
      busca: p!.cpf,
      status: 'todos',
      pagina: 1,
      porPagina: 10,
      ordenarPor: 'nome',
      ordem: 'asc',
    });
    expect(r.itens.map((x) => x.id)).toEqual([p!.id]);
    expect(r.itens[0]!.telefone).toBe(p!.telefone);
    expect(await cliente.pacienteComCpf(b.app, p!.cpf!)).toMatchObject({ id: p!.id });
  });
});

describe('dados de antes da Fase 30 (30.2.2)', () => {
  it('cifra o que está aberto, preenche os índices, não audita e é idempotente', async () => {
    await semear(b.dono);
    const [p] = semearPacientes();
    const [m] = semearMedicos();
    // Volta dois cadastros ao texto aberto, como estavam antes da migração.
    await b.dono.transaction(async (tx) => {
      await tx.execute(sql`set local medicore.auditar = 'nao'`);
      await tx.execute(sql`update pacientes set cpf = ${p!.cpf}, telefone = ${p!.telefone},
                           responsavel = ${JSON.stringify({ nome: 'R', cpf: '11144477735', parentesco: 'mãe', telefone: '11912345678' })}::jsonb,
                           cpf_hash = null, telefone_hash = null where id = ${p!.id}`);
      await tx.execute(
        sql`update medicos set email = ${m!.email}, email_hash = null where id = ${m!.id}`,
      );
    });
    const antes = (await b.dono.execute(sql`select count(*)::int as n from auditoria`)).rows[0];
    expect(await cifrarDadosExistentes(b.dono)).toEqual({ pacientes: 1, medicos: 1 });
    const [linha] = (
      await b.dono.execute<{ cpf: string; cpf_hash: string; responsavel: { cpf: string } }>(
        sql`select cpf, cpf_hash, responsavel from pacientes where id = ${p!.id}`,
      )
    ).rows;
    expect(linha!.cpf).toMatch(/^enc:v1:/);
    expect(linha!.responsavel.cpf).toMatch(/^enc:v1:/);
    expect(linha!.cpf_hash).toBe(indicePara('pacientes', 'cpf', p!.cpf!));
    expect(await cifrarDadosExistentes(b.dono)).toEqual({ pacientes: 0, medicos: 0 });
    expect((await b.dono.execute(sql`select count(*)::int as n from auditoria`)).rows[0]).toEqual(
      antes,
    );
  });
});

describe('a chave pelo Cloud KMS (D23)', () => {
  const NOME = 'projects/p/locations/southamerica-east1/keyRings/medicore/cryptoKeys/dados';

  it('pede o token da conta de serviço e abre a chave de dados no KMS', async () => {
    const chamadas: [string, RequestInit | undefined][] = [];
    const mestra = Buffer.alloc(32, 9);
    const buscar = (async (url: string, init?: RequestInit) => {
      chamadas.push([url, init]);
      if (url.includes('metadata')) return Response.json({ access_token: 'tok' });
      return Response.json({ plaintext: mestra.toString('base64') });
    }) as typeof fetch;
    expect(
      await carregarChaves({ KMS_CHAVE: NOME, CHAVE_DADOS_CIFRADA: 'Y2lmcmFkYQ==' }, buscar),
    ).toBe('kms');
    expect(usandoChaveDeDesenvolvimento()).toBe(false);
    expect(chamadas[0]![1]!.headers).toEqual({ 'Metadata-Flavor': 'Google' });
    expect(chamadas[1]![0]).toBe(`https://cloudkms.googleapis.com/v1/${NOME}:decrypt`);
    expect(JSON.parse(String(chamadas[1]![1]!.body))).toEqual({ ciphertext: 'Y2lmcmFkYQ==' });
    expect(chamadas[1]![1]!.headers).toMatchObject({ Authorization: 'Bearer tok' });
    // A mesma chave, por variável, dá o mesmo texto cifrado.
    const comKms = cifrar('x', 'c');
    expect(await carregarChaves({ CHAVE_DADOS: mestra.toString('base64') })).toBe('variavel');
    expect(cifrar('x', 'c')).toBe(comKms);
    expect(await carregarChaves({})).toBe('desenvolvimento');
    expect(usandoChaveDeDesenvolvimento()).toBe(true);
  });

  it('falha do token ou do KMS impede a subida (sem a chave, nada abre)', async () => {
    const semToken = (async () => new Response('', { status: 404 })) as typeof fetch;
    await expect(abrirComKms(NOME, 'x', semToken)).rejects.toThrow(ErroChave);
    const kmsNega = (async (url: string) =>
      url.includes('metadata')
        ? Response.json({ access_token: 't' })
        : new Response('', { status: 403 })) as typeof fetch;
    await expect(abrirComKms(NOME, 'x', kmsNega)).rejects.toThrow(/Cloud KMS, HTTP 403/);
  });
});

describe('configuração dos ambientes publicados (BL-04.1, BL-04.2)', () => {
  const socket = 'postgres://u:s@localhost/medicore?host=/cloudsql/p:southamerica-east1:i';
  const kms = {
    KMS_CHAVE: 'projects/p/locations/l/keyRings/r/cryptoKeys/k',
    CHAVE_DADOS_CIFRADA: 'Y2lmcmFkYS1jb20tbWFpcy1kZS0yMA==',
  };

  it('produção pede o KMS e a conexão protegida; desenvolvimento não pede nada', () => {
    expect(() => lerConfig({ DATABASE_URL: socket, AMBIENTE: 'producao' })).toThrow(/KMS_CHAVE/);
    expect(() =>
      lerConfig({
        DATABASE_URL: socket,
        AMBIENTE: 'producao',
        CHAVE_DADOS: Buffer.alloc(32).toString('base64'),
      }),
    ).toThrow(/CHAVE_DADOS/);
    expect(lerConfig({ DATABASE_URL: socket, AMBIENTE: 'producao', ...kms }).KMS_CHAVE).toBe(
      kms.KMS_CHAVE,
    );
    expect(() =>
      lerConfig({ DATABASE_URL: 'postgres://u:s@h/b', AMBIENTE: 'producao', ...kms }),
    ).toThrow(/sslmode/);
    expect(
      lerConfig({
        DATABASE_URL: 'postgres://u:s@h/b?sslmode=verify-full',
        AMBIENTE: 'homologacao',
        CHAVE_DADOS: Buffer.alloc(32, 1).toString('base64'),
      }).AMBIENTE,
    ).toBe('homologacao');
    expect(() =>
      lerConfig({ DATABASE_URL: socket, AMBIENTE: 'homologacao', CHAVE_DADOS: 'curta' }),
    ).toThrow(/32 bytes/);
    expect(() =>
      lerConfig({ DATABASE_URL: socket, AMBIENTE: 'demonstracao', KMS_CHAVE: kms.KMS_CHAVE }),
    ).toThrow(/andam juntas/);
    expect(lerConfig({ DATABASE_URL: 'postgres://u@h/b' }).AMBIENTE).toBe('desenvolvimento');
    expect(bancoProtegido('postgres://u@h/b?sslmode=prefer')).toBe(false);
    expect(bancoProtegido('postgres://u@h/b?sslmode=require')).toBe(true);
  });
});

describe('cabeçalhos de segurança da API (BL-04.1)', () => {
  it('HSTS, nosniff, sem referrer, sem moldura e CSP fechado (menos na documentação)', async () => {
    const app = await criarServidor({
      config: { AMBIENTE: 'teste', LOG_NIVEL: 'silent', DOCS: true },
      banco: b.app,
      registrarErro: () => 'x',
    });
    await app.ready();
    try {
      const r = await app.inject({ url: '/api/v1/saude' });
      expect(r.headers).toMatchObject({
        'strict-transport-security': 'max-age=63072000; includeSubDomains',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-frame-options': 'DENY',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      });
      const erro = await app.inject({ url: '/api/v1/pacientes' });
      expect(erro.statusCode).toBe(401);
      expect(erro.headers['strict-transport-security']).toBeDefined();
      const docs = await app.inject({ url: '/api/v1/docs/' });
      expect(docs.headers['content-security-policy']).toBeUndefined();
    } finally {
      await app.close();
    }
  });
});
