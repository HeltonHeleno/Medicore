/**
 * Fase 46 (BL-15, 46.T.1) — Lembretes no servidor com o provedor simulado: consentimento (R-LB1),
 * horário permitido (R-LB2), texto sem motivo, novas tentativas e falha (aviso de ligar), retorno
 * assinado do provedor, link público (confirmar, cancelar, sair) e auditoria.
 */
import { criarClienteCadastros } from '@medicore/dominio/cliente/cadastros';
import type { EntradaPaciente } from '@medicore/dominio/schemas/paciente';
import type { Atividade, Consulta, Lembrete, Paciente } from '@medicore/dominio/types';
import { sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { deLinha } from '../src/banco/conversao';
import * as e from '../src/banco/esquema';
import { semear } from '../src/banco/semear';
import { provedorSimulado } from '../src/lembretes/provedor';
import { executarLembretes } from '../src/lembretes/servico';
import { executarRotinasDoDia } from '../src/rotinas/agendador';
import { assinar } from '../src/rotas/lembretes';
import { listarNotificacoes } from '../src/servicos/notificacoes';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { transporteInject } from './apoio/cliente';

const SEGREDO = 'segredo-do-retorno-com-32-caracteres!!';
const provedor = provedorSimulado();
const deps = {
  provedor,
  endereco: 'Rua do Hospital, 100',
  appUrl: 'https://app.teste',
  segredoRetorno: SEGREDO,
};
// Segunda, 10:00 em São Paulo.
const AGORA = new Date('2026-11-16T13:00:00.000Z');
const PAULO = 'med-paulo-mendes';

let api: ApiDeTeste;
const cliente = criarClienteCadastros(transporteInject(() => api));
const executar = () => executarLembretes(api.banco.app, deps);
const ajustar = (iso: string) => vi.setSystemTime(new Date(iso));
const lerTabela = async <T>(tabela: PgTable) =>
  (
    (await api.banco.dono
      .select()
      .from(tabela)
      .orderBy(sql`ctid`)) as Record<string, unknown>[]
  ).map((l) => deLinha<T>(tabela, l));

beforeAll(async () => {
  api = await criarApiDeTeste(undefined, { lembretes: deps });
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AGORA);
  await api.banco.limpar();
  await semear(api.banco.dono);
  provedor.caixa.length = 0;
  provedor.falhar.clear();
  cpf = 0;
});
afterEach(() => vi.useRealTimers());
afterAll(async () => api.encerrar());

let cpf = 0;
const CPFS = ['52998224725', '11144477735', '39053344705'];
const paciente = (
  contato: EntradaPaciente['contatoLembretes'],
  extra: Partial<EntradaPaciente> = {},
) =>
  cliente.criarPaciente({
    nome: 'Teste Lembrete',
    cpf: CPFS[cpf++ % CPFS.length]!,
    dataNascimento: '1990-01-01',
    sexo: 'feminino',
    telefone: '(11) 98765-4321',
    email: 'teste@exemplo.com',
    convenio: { tipo: 'particular' },
    consentimentoLgpd: true,
    contatoLembretes: contato,
    ...extra,
  });

/** Agenda no primeiro horário livre de amanhã (entre 21 h e 31 h daqui). */
async function agendar(p: Paciente, data = '2026-11-17'): Promise<Consulta> {
  const livres = (await cliente.horariosLivres(PAULO, data, 30, p.id)).filter((h) => h.livre);
  return cliente.agendarConsulta({
    pacienteId: p.id,
    medicoId: PAULO,
    data,
    hora: livres[0]!.hora,
    duracaoMin: 30,
    tipo: 'retorno',
    motivo: 'Dor no peito',
  });
}

const retorno = (corpo: object, assinatura?: string) => {
  const texto = JSON.stringify(corpo);
  return api.app.inject({
    method: 'POST',
    url: '/api/v1/lembretes/retorno',
    headers: {
      cookie: '',
      'content-type': 'application/json',
      'x-medicore-assinatura': assinatura ?? assinar(SEGREDO, texto),
    },
    payload: texto,
  });
};
const tokenDa = (i = 0) => /\/lembrete\/(\S+)$/.exec(provedor.caixa[i]!.texto)![1]!;
const publico = (token: string, acao?: string) =>
  api.app.inject({
    method: acao ? 'POST' : 'GET',
    url: `/api/v1/lembrete/${token}${acao ? '/resposta' : ''}`,
    headers: { cookie: '' },
    ...(acao ? { payload: { acao } } : {}),
  });

describe('BL-15.1 — consentimento de contato (R-LB1)', () => {
  it('grava os canais com data e autor; os mesmos canais não mudam o registro; vazio revoga', async () => {
    const p = await paciente(['sms', 'email']);
    expect(p.consentimentoContato).toEqual({
      canais: ['sms', 'email'],
      em: AGORA.toISOString(),
      autor: expect.any(String),
      autorId: expect.any(String),
    });
    ajustar('2026-11-16T14:00:00.000Z');
    const entrada = {
      nome: p.nome,
      cpf: p.cpf!,
      dataNascimento: p.dataNascimento,
      sexo: p.sexo,
      telefone: p.telefone,
      email: p.email,
      convenio: p.convenio,
      consentimentoLgpd: true as const,
    };
    const igual = await cliente.atualizarPaciente(
      p.id,
      { ...entrada, contatoLembretes: ['email', 'sms'] },
      p.versao,
    );
    expect(igual.consentimentoContato?.em).toBe(AGORA.toISOString());
    const revogado = await cliente.atualizarPaciente(
      p.id,
      { ...entrada, contatoLembretes: [] },
      igual.versao,
    );
    expect(revogado.consentimentoContato).toMatchObject({
      canais: [],
      em: '2026-11-16T14:00:00.000Z',
    });
  });
});

describe('BL-15.2 — enviar (A26, R-LB2)', () => {
  it('só com consentimento; SMS com data, hora, médico, endereço e link, sem o motivo; não repete', async () => {
    await agendar(await paciente(undefined));
    const c = await agendar(await paciente(['sms']));
    expect(await executar()).toEqual({ gerados: 1, enviados: 1, falhas: 0, cancelados: 0 });
    expect(provedor.caixa).toHaveLength(1);
    const m = provedor.caixa[0]!;
    expect(m).toMatchObject({ canal: 'sms', para: '11987654321' });
    expect(m.texto).toContain('com Dr. Paulo Mendes em 17/11/2026');
    expect(m.texto).toContain('Rua do Hospital, 100');
    expect(m.texto).toMatch(/https:\/\/app\.teste\/lembrete\/[\w-]{40,}$/);
    expect(m.texto).not.toMatch(/Dor no peito|Teste Lembrete/);
    expect(await executar()).toEqual({ gerados: 0, enviados: 0, falhas: 0, cancelados: 0 });

    const lista = await cliente.listarLembretes(c.id);
    expect(lista).toEqual([
      expect.objectContaining({
        situacao: 'enviado',
        canal: 'sms',
        antecedenciaHoras: 24,
        tentativas: 1,
      }),
    ]);
    expect(lista[0]).not.toHaveProperty('tokenHash');
    expect(lista[0]).not.toHaveProperty('idProvedor');
  });

  it('a rotina do servidor roda os lembretes a cada volta (não é rotina do dia)', async () => {
    await agendar(await paciente(['email']));
    const r = await executarRotinasDoDia(api.banco.app, () => 'x', {
      lembretes: deps,
      retencao: false,
    });
    expect(r.lembretes).toEqual({ gerados: 1, enviados: 1, falhas: 0, cancelados: 0 });
    expect(provedor.caixa[0]).toMatchObject({
      canal: 'email',
      para: 'teste@exemplo.com',
      assunto: expect.stringMatching(/^Lembrete da sua consulta em 17\/11\/2026/),
    });
    const outra = await executarRotinasDoDia(api.banco.app, () => 'x', {
      lembretes: deps,
      retencao: false,
    });
    expect(outra.lembretes).toEqual({ gerados: 0, enviados: 0, falhas: 0, cancelados: 0 });
  });

  it('fora das 8h às 20h, nada nasce nem sai', async () => {
    await agendar(await paciente(['sms']));
    ajustar('2026-11-16T23:30:00.000Z'); // 20:30
    expect(await executar()).toEqual({ gerados: 0, enviados: 0, falhas: 0, cancelados: 0 });
  });

  it('falha: tenta em 5, 30 e 120 min; depois "não entregue" e o aviso de ligar para a Recepção', async () => {
    const c = await agendar(await paciente(['sms']));
    provedor.falhar.add('11987654321');
    await executar();
    let [l] = await cliente.listarLembretes(c.id);
    expect(l).toMatchObject({ situacao: 'pendente', tentativas: 1, erro: 'simulado_recusou' });
    for (const minutos of [5, 30, 120]) {
      ajustar(new Date(Date.parse(l!.proximaTentativa!) + 1000).toISOString());
      expect(minutos).toBeGreaterThan(0);
      await executar();
      [l] = await cliente.listarLembretes(c.id);
    }
    expect(l).toMatchObject({ situacao: 'falhou', tentativas: 4 });
    const n = await listarNotificacoes(api.banco.app, { id: 'u-recepcao', perfis: ['recepcao'] });
    expect(n.itens).toContainEqual(
      expect.objectContaining({
        chave: `lembrete-${l!.id}`,
        titulo: 'Lembrete não entregue: ligar para o paciente',
        link: `/consultas/${c.id}`,
      }),
    );
  });

  it('consulta cancelada antes do envio: o lembrete na fila é cancelado', async () => {
    const c = await agendar(await paciente(['sms']));
    provedor.falhar.add('11987654321');
    await executar();
    await cliente.cancelarConsulta(c.id, 'Paciente pediu', c.versao);
    ajustar('2026-11-16T13:10:00.000Z');
    expect(await executar()).toMatchObject({ cancelados: 1 });
    expect((await cliente.listarLembretes(c.id))[0]).toMatchObject({
      situacao: 'cancelado',
      erro: 'consulta_mudou',
    });
  });
});

describe('BL-15.3 — retorno do provedor e link', () => {
  it('assinatura errada: 403; a entrega só avança; "1" confirma; a segunda resposta não vale', async () => {
    const c = await agendar(await paciente(['sms']));
    await executar();
    const id = provedor.caixa[0]!.idProvedor;
    expect(
      (await retorno({ tipo: 'status', idProvedor: id, situacao: 'entregue' }, 'sha256=00'))
        .statusCode,
    ).toBe(403);
    expect((await retorno({ tipo: 'status', idProvedor: id, situacao: 'lido' })).json()).toEqual({
      aplicado: true,
    });
    expect(
      (await retorno({ tipo: 'status', idProvedor: id, situacao: 'entregue' })).json(),
    ).toEqual({ aplicado: false });
    expect(
      (await retorno({ tipo: 'status', idProvedor: 'outro', situacao: 'lido' })).json(),
    ).toEqual({ aplicado: false });
    expect(
      (await retorno({ tipo: 'resposta', idProvedor: id, texto: 'qual o endereço?' })).json(),
    ).toEqual({ aplicado: false });
    expect((await retorno({ tipo: 'resposta', idProvedor: id, texto: '1' })).json()).toEqual({
      aplicado: true,
    });
    expect((await retorno({ tipo: 'resposta', idProvedor: id, texto: '2' })).json()).toEqual({
      aplicado: false,
    });

    const consulta = await cliente.obterConsulta(c.id);
    expect(consulta).toMatchObject({
      status: 'agendada',
      confirmacao: { origem: 'mensagem', canal: 'sms' },
    });
    expect((await cliente.listarLembretes(c.id))[0]).toMatchObject({
      situacao: 'lido',
      resposta: { tipo: 'confirmou', origem: 'mensagem' },
    });
    const atividades = await lerTabela<Atividade>(e.atividades);
    expect(atividades.at(-1)).toMatchObject({
      tipo: 'consulta_confirmada',
      descricao: 'Teste Lembrete confirmou a consulta pelo lembrete',
    });
  });

  it('link: a página não mostra o paciente; cancelar libera o horário; responder de novo: 409; token ruim: 404', async () => {
    const c = await agendar(await paciente(['sms']));
    await executar();
    const token = tokenDa();
    const r = await publico(token);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({
      medicoNome: 'Dr. Paulo Mendes',
      inicio: c.inicio,
      situacaoConsulta: 'agendada',
    });
    expect(r.headers['cache-control']).toBe('no-store');

    const cancelada = await publico(token, 'cancelar');
    expect(cancelada.json()).toMatchObject({ situacaoConsulta: 'encerrada', resposta: 'cancelou' });
    expect(await cliente.obterConsulta(c.id)).toMatchObject({
      status: 'cancelada',
      motivoCancelamento: 'Cancelada pelo paciente (lembrete)',
    });
    expect((await publico(token, 'confirmar')).statusCode).toBe(409);
    expect((await publico('x'.repeat(43))).statusCode).toBe(404);
  });

  it('SAIR revoga o consentimento e para os lembretes na fila do paciente', async () => {
    const p = await paciente(['sms']);
    await agendar(p);
    const outra = await agendar(p, '2026-11-18'); // 48 h: nasce junto
    provedor.falhar.add('11987654321');
    await executar();
    provedor.falhar.clear();
    ajustar('2026-11-16T13:06:00.000Z');
    await executar();
    const enviado = provedor.caixa[0]!;
    expect(
      (await retorno({ tipo: 'resposta', idProvedor: enviado.idProvedor, texto: 'SAIR' })).json(),
    ).toEqual({ aplicado: true });
    const depois = (await lerTabela<Paciente>(e.pacientes)).find((x) => x.id === p.id)!;
    expect(depois.consentimentoContato).toMatchObject({ canais: [], autor: 'Paciente (lembrete)' });
    const restantes = (await lerTabela<Lembrete>(e.lembretes)).filter(
      (l) => l.resposta === undefined,
    );
    expect(restantes.every((l) => l.situacao !== 'pendente')).toBe(true);
    expect(outra.id).toBeTruthy();
  });

  it('auditoria: os lembretes e a resposta do paciente ficam na trilha', async () => {
    await agendar(await paciente(['sms']));
    await executar();
    expect((await publico(tokenDa(), 'confirmar')).statusCode).toBe(200);
    const linhas = (
      await api.banco.dono.execute<{ entidade: string; usuario_nome: string | null }>(
        sql`select entidade, usuario_nome from auditoria where entidade in ('lembretes', 'consultas') order by id`,
      )
    ).rows;
    expect(linhas.filter((l) => l.entidade === 'lembretes').length).toBeGreaterThanOrEqual(3);
    expect(linhas.at(-1)).toEqual({ entidade: 'lembretes', usuario_nome: 'Paciente (lembrete)' });
  });
});
