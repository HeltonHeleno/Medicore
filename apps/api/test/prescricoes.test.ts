/**
 * Fase 48 (BL-21, D51) — Prescrição na API: prescrever (alertas e assinatura), renovar, assumir na
 * troca de plantão, aprazar (A21), checar, o plano de cuidados, a dispensação pela prescrição, a
 * alta que encerra (e a alta desfeita que reabre), a união de cadastros, a concorrência e quem pode.
 */
import {
  planoDeCuidados as contratoPlano,
  prescricaoDetalhada as contrato,
} from '@medicore/dominio/contrato/prescricao';
import type { ContaDemonstracao } from '@medicore/dominio/contrato/acesso';
import type { Internacao, Lote, Medicamento, PrescricaoDetalhada } from '@medicore/dominio/types';
import { agora, definirDeslocamentoDoRelogio } from '@medicore/dominio/utils/relogio';
import { and, eq, gt, sql } from 'drizzle-orm';
import type { InjectOptions } from 'fastify';
import { conferirAssinatura } from '../src/acesso/perfil';
import { codigoTotp, PASSO_TOTP_S } from '../src/acesso/segredos';
import * as acesso from '../src/acesso/servico';
import { deLinha } from '../src/banco/conversao';
import { dispensacoes, internacoes, lotes, medicamentos, usuarios } from '../src/banco/esquema';
import { semear } from '../src/banco/semear';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo, type Credenciais } from './apoio/sessao';

let api: ApiDeTeste;
const contas = new Map<ContaDemonstracao, Credenciais>();
beforeAll(async () => {
  api = await criarApiDeTeste();
}, 60_000);
afterAll(() => api.encerrar());
beforeEach(async () => {
  definirDeslocamentoDoRelogio(0);
  contas.clear();
  await semear(api.banco.dono, { substituir: true });
});

const v1 = (url: string) => `/api/v1${url}`;
async function como(conta: ContaDemonstracao) {
  if (!contas.has(conta)) contas.set(conta, await entrarComo(api.app.inject.bind(api.app), conta));
  return contas.get(conta)!;
}

async function pedir(
  metodo: InjectOptions['method'],
  url: string,
  corpo?: unknown,
  opcoes: { versao?: number; conta?: ContaDemonstracao } = {},
) {
  const c = opcoes.conta ? await como(opcoes.conta) : undefined;
  return api.app.inject({
    method: metodo,
    url: v1(url),
    payload: corpo as InjectOptions['payload'],
    headers: {
      ...(opcoes.versao ? { 'if-match': `"v${opcoes.versao}"` } : {}),
      ...(c ? { cookie: c.cookie, 'x-csrf-token': c.csrf } : {}),
    },
  });
}

async function internacaoAtiva(): Promise<Internacao> {
  const [l] = await api.banco.dono
    .select()
    .from(internacoes)
    .where(eq(internacoes.status, 'ativa'))
    .orderBy(internacoes.id)
    .limit(1);
  return deLinha<Internacao>(internacoes, l!);
}

/** Medicamentos ativos com estoque (o primeiro sem alergia do paciente). */
async function medicamentosComEstoque(): Promise<Medicamento[]> {
  const ls = await api.banco.dono.select().from(lotes).where(gt(lotes.quantidadeAtual, 50));
  const ids = [...new Set(ls.map((l) => deLinha<Lote>(lotes, l).medicamentoId))];
  const ms = await api.banco.dono.select().from(medicamentos).where(eq(medicamentos.ativo, true));
  return ms
    .map((m) => deLinha<Medicamento>(medicamentos, m))
    .filter((m) => ids.includes(m.id) && !m.controlado);
}

const item = (medicamentoId: string, extra: Record<string, unknown> = {}) => ({
  medicamentoId,
  dose: 500,
  unidade: 'mg',
  via: 'oral',
  frequencia: { tipo: 'intervalo', horas: 8 },
  ...extra,
});

async function prescrever(itens?: unknown[]) {
  const int = await internacaoAtiva();
  const [m1, m2] = await medicamentosComEstoque();
  const r = await pedir(
    'POST',
    '/prescricoes',
    {
      internacaoId: int.id,
      itens: itens ?? [
        item(m1!.id),
        item(m2!.id, { frequencia: { tipo: 'se_necessario', condicao: 'dor' } }),
      ],
    },
    { conta: 'medico' },
  );
  expect(r.statusCode, r.body).toBe(201);
  return { p: r.json() as PrescricaoDetalhada, int, m1: m1!, m2: m2! };
}

describe('prescrever e assinar (BL-21.1, D51)', () => {
  it('o médico da sessão assina; vale 24 h; a resposta segue o contrato', async () => {
    const { p, int } = await prescrever();
    expect(contrato.safeParse(p).success).toBe(true);
    expect(p).toMatchObject({
      internacaoId: int.id,
      pacienteId: int.pacienteId,
      medicoId: 'med-helena-duarte',
      responsavelId: 'med-helena-duarte',
      situacao: 'ativa',
      situacaoAtual: 'ativa',
    });
    expect(Date.parse(p.validaAte) - Date.parse(p.assinatura.em)).toBe(24 * 3600_000);
    const lista = await pedir('GET', `/prescricoes?internacaoId=${int.id}`);
    expect(lista.json()).toHaveLength(1);
    const um = await pedir('GET', `/prescricoes/${p.id}`);
    expect(um.headers.etag).toBe(`"v${p.versao}"`);
    // Uma ativa por internação.
    const de_novo = await pedir(
      'POST',
      '/prescricoes',
      { internacaoId: int.id, itens: [item(p.itens[0]!.medicamentoId)] },
      { conta: 'medico' },
    );
    expect(de_novo.statusCode).toBe(409);
    expect(de_novo.json().codigo).toBe('prescricao_ativa');
  });

  it('item repetido, internação encerrada e dose acima da máxima sem justificativa', async () => {
    const int = await internacaoAtiva();
    const [m] = await medicamentosComEstoque();
    const repetido = await pedir(
      'POST',
      '/prescricoes',
      { internacaoId: int.id, itens: [item(m!.id), item(m!.id)] },
      { conta: 'medico' },
    );
    expect(repetido.statusCode).toBe(422);
    expect(repetido.json().campos).toHaveProperty(['itens.1.medicamentoId']);
    await api.banco.dono
      .update(medicamentos)
      .set({ doseMaxima: { valor: 1, unidade: 'g' } })
      .where(eq(medicamentos.id, m!.id));
    const alta: { internacaoId: string; itens: Record<string, unknown>[] } = {
      internacaoId: int.id,
      itens: [item(m!.id, { dose: 2, unidade: 'g' })],
    };
    const semJust = await pedir('POST', '/prescricoes', alta, { conta: 'medico' });
    expect(semJust.statusCode).toBe(422);
    expect(semJust.json().campos).toHaveProperty(['itens.0.justificativaDose']);
    alta.itens[0] = { ...alta.itens[0]!, justificativaDose: 'Dose de ataque conferida' };
    const ok = await pedir('POST', '/prescricoes', alta, { conta: 'medico' });
    expect(ok.statusCode, ok.body).toBe(201);
    expect(ok.json().itens[0].alertas.doseMaxima).toEqual({
      maxima: '1 g',
      justificativa: 'Dose de ataque conferida',
    });
    const fora = await pedir(
      'POST',
      '/prescricoes',
      { internacaoId: 'nao-existe', itens: [item(m!.id)] },
      { conta: 'medico' },
    );
    expect(fora.statusCode).toBe(404);
  });

  it('quem pode: só o Médico prescreve; a Enfermagem apraza e checa', async () => {
    const int = await internacaoAtiva();
    const [m] = await medicamentosComEstoque();
    const corpo = { internacaoId: int.id, itens: [item(m!.id)] };
    expect((await pedir('POST', '/prescricoes', corpo, { conta: 'enfermagem' })).statusCode).toBe(
      403,
    );
    expect((await pedir('POST', '/prescricoes', corpo, { conta: 'farmacia' })).statusCode).toBe(
      403,
    );
    const { p } = await prescrever();
    const aprazar = (conta: ContaDemonstracao, versao: number) =>
      pedir(
        'POST',
        `/prescricoes/${p.id}/itens/${p.itens[0]!.id}/aprazar`,
        { inicio: agora().toISOString() },
        { conta, versao },
      );
    expect((await aprazar('medico', p.versao)).statusCode).toBe(403);
    expect((await aprazar('enfermagem', p.versao)).statusCode).toBe(200);
    // O Administrador não prescreve (não é o médico do plantão).
    expect(
      (await pedir('POST', '/prescricoes', corpo, { conta: 'administrador' })).statusCode,
    ).toBe(403);
  });
});

describe('aprazar, checar e o plano de cuidados (BL-21.2, BL-21.3)', () => {
  it('A21, a checagem, o adiamento e o plano do plantão', async () => {
    const { p } = await prescrever();
    const [i1, i2] = p.itens;
    const inicio = new Date(agora().getTime() + 10 * 60_000).toISOString();
    let r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/aprazar`,
      { inicio },
      { conta: 'enfermagem', versao: p.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    let atual = r.json() as PrescricaoDetalhada;
    expect(r.headers.etag).toBe(`"v${atual.versao}"`);
    const horarios = atual.itens[0]!.aprazamento!.horarios;
    expect(horarios).toHaveLength(3);
    // "Se necessário" não se apraza.
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i2!.id}/aprazar`,
      { inicio },
      { conta: 'enfermagem', versao: atual.versao },
    );
    expect(r.statusCode).toBe(409);

    const plano = await pedir('GET', '/prescricoes/plano');
    expect(contratoPlano.safeParse(plano.json()).success).toBe(true);
    expect(plano.json().doses.some((d: { itemId: string }) => d.itemId === i1!.id)).toBe(true);
    expect(plano.json().seNecessario.some((d: { itemId: string }) => d.itemId === i2!.id)).toBe(
      true,
    );

    // Versão velha: E-05.
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/administracoes`,
      { horario: horarios[0], situacao: 'administrado' },
      { conta: 'enfermagem', versao: p.versao },
    );
    expect(r.statusCode).toBe(412);
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/administracoes`,
      { horario: horarios[0], situacao: 'administrado' },
      { conta: 'enfermagem', versao: atual.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    atual = r.json();
    expect(atual.itens[0]!.administracoes[0]).toMatchObject({
      situacao: 'administrado',
      autor: 'Enfermagem (demonstração)',
    });
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/administracoes`,
      { horario: horarios[0], situacao: 'nao_administrado', motivo: 'recusa' },
      { conta: 'enfermagem', versao: atual.versao },
    );
    expect(r.json().codigo).toBe('dose_registrada');
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/ajustar`,
      {
        de: horarios[1],
        para: new Date(Date.parse(horarios[1]!) + 3600_000).toISOString(),
        motivo: 'Exame',
      },
      { conta: 'enfermagem', versao: atual.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    atual = r.json();
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i2!.id}/administracoes`,
      { situacao: 'administrado' },
      { conta: 'enfermagem', versao: atual.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    atual = r.json();
    r = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${i1!.id}/suspender`,
      { motivo: 'Sem febre há 24 h' },
      { conta: 'medico', versao: atual.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().itens[0].suspensao.motivo).toBe('Sem febre há 24 h');
  });

  it('duas checagens ao mesmo tempo: uma grava, a outra recebe E-05', async () => {
    const { p } = await prescrever();
    const ap = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${p.itens[0]!.id}/aprazar`,
      { inicio: agora().toISOString() },
      { conta: 'enfermagem', versao: p.versao },
    );
    const atual = ap.json() as PrescricaoDetalhada;
    const h = atual.itens[0]!.aprazamento!.horarios[0];
    const [a, b] = await Promise.all(
      ['administrado', 'administrado'].map((situacao) =>
        pedir(
          'POST',
          `/prescricoes/${p.id}/itens/${p.itens[0]!.id}/administracoes`,
          { horario: h, situacao },
          { conta: 'enfermagem', versao: atual.versao },
        ),
      ),
    );
    expect([a!.statusCode, b!.statusCode].sort()).toEqual([200, 412]);
  });
});

describe('renovar e assumir (R-RX1, D51)', () => {
  it('renovar continua o aprazamento; a anterior fica "renovada"; assumir troca o responsável', async () => {
    const { p, int, m1 } = await prescrever();
    const ap = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${p.itens[0]!.id}/aprazar`,
      { inicio: agora().toISOString() },
      { conta: 'enfermagem', versao: p.versao },
    );
    const aprazada = ap.json() as PrescricaoDetalhada;
    const r = await pedir(
      'POST',
      `/prescricoes/${p.id}/renovar`,
      { internacaoId: int.id, itens: [item(m1.id)] },
      { conta: 'medico', versao: aprazada.versao },
    );
    expect(r.statusCode, r.body).toBe(201);
    const nova = r.json() as PrescricaoDetalhada;
    expect(nova.renovadaDe).toBe(p.id);
    expect(nova.itens[0]!.aprazamento?.horarios[0]).toBe(
      new Date(
        Date.parse(aprazada.itens[0]!.aprazamento!.horarios.at(-1)!) + 8 * 3600_000,
      ).toISOString(),
    );
    const velha = (await pedir('GET', `/prescricoes/${p.id}`)).json();
    expect(velha.situacaoAtual).toBe('substituida');
    // A anterior não se renova de novo.
    const outra = await pedir(
      'POST',
      `/prescricoes/${p.id}/renovar`,
      { internacaoId: int.id, itens: [item(m1.id)] },
      { conta: 'medico', versao: velha.versao },
    );
    expect(outra.json().codigo).toBe('prescricao_inativa');

    // Troca de plantão: outro médico (sem login, no corpo; com login, o do usuário).
    const mesmo = await pedir(
      'POST',
      `/prescricoes/${nova.id}/assumir`,
      {},
      { conta: 'medico', versao: nova.versao },
    );
    expect(mesmo.statusCode).toBe(409);
    const trocar = async (medicoId: string) => {
      await api.banco.dono
        .update(usuarios)
        .set({ medicoId })
        .where(eq(usuarios.email, 'medico@demonstracao.medicore'));
      contas.delete('medico');
    };
    await trocar('med-paulo-mendes');
    try {
      const assumida = await pedir(
        'POST',
        `/prescricoes/${nova.id}/assumir`,
        {},
        { conta: 'medico', versao: nova.versao },
      );
      expect(assumida.statusCode, assumida.body).toBe(200);
      expect(assumida.json()).toMatchObject({
        medicoId: 'med-helena-duarte',
        responsavelId: 'med-paulo-mendes',
        responsavelNome: expect.stringContaining('Paulo'),
      });
    } finally {
      await trocar('med-helena-duarte');
    }
  });

  it('vence sozinha em 24 h (a leitura mostra "vencida"; checar é recusado)', async () => {
    const { p } = await prescrever();
    definirDeslocamentoDoRelogio(24 * 3600_000 + 60_000);
    contas.clear();
    const r = await pedir('GET', `/prescricoes/${p.id}`);
    expect(r.json().situacaoAtual).toBe('vencida');
    const s = await pedir(
      'POST',
      `/prescricoes/${p.id}/itens/${p.itens[0]!.id}/suspender`,
      { motivo: 'Teste' },
      { conta: 'medico', versao: p.versao },
    );
    expect(s.json().codigo).toBe('prescricao_inativa');
    const sug = await pedir('GET', `/prescricoes/${p.id}/dispensacao`);
    expect(sug.json().codigo).toBe('prescricao_inativa');
  });
});

describe('farmácia e alta (BL-21.4)', () => {
  it('dispensa pela prescrição; o que estiver fora dela pede justificativa', async () => {
    const { p, int, m1, m2 } = await prescrever();
    const sug = await pedir('GET', `/prescricoes/${p.id}/dispensacao`);
    expect(sug.json().itens).toEqual([
      { medicamentoId: m1.id, quantidade: 3 },
      { medicamentoId: m2.id, quantidade: 1 },
    ]);
    const [, , m3] = await medicamentosComEstoque();
    const corpo = {
      pacienteId: int.pacienteId,
      medicoSolicitanteId: p.medicoId,
      prescricaoId: p.id,
      itens: [
        { medicamentoId: m1.id, quantidade: 3 },
        { medicamentoId: m3!.id, quantidade: 1 },
      ],
    };
    let r = await pedir('POST', '/dispensacoes', corpo, { conta: 'farmacia' });
    expect(r.statusCode).toBe(422);
    expect(r.json().campos).toHaveProperty(['itens.1.medicamentoId']);
    r = await pedir(
      'POST',
      '/dispensacoes',
      {
        ...corpo,
        alertasConfirmados: [
          {
            tipo: 'fora_da_prescricao',
            medicamentoId: m3!.id,
            justificativa: 'Pedido verbal do plantão',
          },
        ],
      },
      { conta: 'farmacia' },
    );
    expect(r.statusCode, r.body).toBe(201);
    expect(r.json()).toMatchObject({ prescricaoId: p.id });
    const [linha] = await api.banco.dono
      .select()
      .from(dispensacoes)
      .where(eq(dispensacoes.id, r.json().id));
    expect(linha!.prescricaoId).toBe(p.id);
    // De outro paciente: recusada.
    const [outra] = await api.banco.dono
      .select()
      .from(internacoes)
      .where(and(eq(internacoes.status, 'ativa'), sql`${internacoes.id} <> ${int.id}`))
      .limit(1);
    r = await pedir(
      'POST',
      '/dispensacoes',
      { ...corpo, pacienteId: outra!.pacienteId, itens: [{ medicamentoId: m1.id, quantidade: 1 }] },
      { conta: 'farmacia' },
    );
    expect(r.json().campos).toHaveProperty('prescricaoId');
  });

  it('a alta encerra; desfazer a alta reabre', async () => {
    const { p, int } = await prescrever();
    const alta = await pedir(
      'POST',
      `/internacoes/${int.id}/alta`,
      {
        tipo: 'melhorada',
        em: agora().toISOString(),
        diagnostico: { principal: 'J18.9' },
      },
      { versao: int.versao },
    );
    expect(alta.statusCode, alta.body).toBe(200);
    let r = (await pedir('GET', `/prescricoes/${p.id}`)).json();
    expect(r).toMatchObject({ situacao: 'encerrada', encerramento: { motivo: 'alta' } });
    const versao = alta.json().internacao.versao;
    const desfeita = await pedir(
      'POST',
      `/internacoes/${int.id}/desfazer-alta`,
      { motivo: 'Alta registrada no paciente errado' },
      { versao },
    );
    expect(desfeita.statusCode, desfeita.body).toBe(200);
    r = (await pedir('GET', `/prescricoes/${p.id}`)).json();
    expect(r.situacaoAtual).toBe('ativa');
    expect(r.eventos.at(-1).tipo).toBe('reaberta');
  });
});

describe('a assinatura com senha e MFA (D51, R-AU3)', () => {
  it('confere a senha e o código; os erros contam no bloqueio', async () => {
    const SENHA = 'cavalo bateria grampo correto';
    const { token, usuario } = await acesso.convidar(api.banco.app, {
      nome: 'Dra. Teste',
      email: 'dra.teste@hospital.com',
      perfis: ['recepcao'] as never,
    });
    await acesso.aceitarConvite(api.banco.app, token, SENHA);
    const sessao = { usuario: { id: usuario.id } } as never;
    await expect(conferirAssinatura(api.banco.app, sessao, {})).rejects.toMatchObject({
      codigo: 'assinatura_invalida',
      campo: 'senha',
    });
    await expect(
      conferirAssinatura(api.banco.app, sessao, { senha: 'errada errada' }),
    ).rejects.toMatchObject({ campo: 'senha' });
    await expect(
      conferirAssinatura(api.banco.app, sessao, { senha: SENHA }),
    ).resolves.toBeUndefined();
    const segredo = 'JBSWY3DPEHPK3PXP';
    await api.banco.dono
      .update(usuarios)
      .set({ mfaAtivo: true, mfaSegredo: segredo })
      .where(eq(usuarios.id, usuario.id));
    await expect(
      conferirAssinatura(api.banco.app, sessao, { senha: SENHA, codigo: '000000' }),
    ).rejects.toMatchObject({ campo: 'codigo' });
    const codigo = codigoTotp(segredo, Math.floor(agora().getTime() / 1000 / PASSO_TOTP_S));
    await expect(
      conferirAssinatura(api.banco.app, sessao, { senha: SENHA, codigo }),
    ).resolves.toBeUndefined();
    // Conta de demonstração: assina com a confirmação na tela.
    const [demo] = await api.banco.dono
      .select()
      .from(usuarios)
      .where(eq(usuarios.demonstracao, true))
      .limit(1);
    if (demo) {
      await expect(
        conferirAssinatura(api.banco.app, { usuario: { id: demo.id } } as never),
      ).resolves.toBeUndefined();
    }
  });
});

describe('união de cadastros', () => {
  it('a prescrição segue o paciente que fica', async () => {
    const { p, int } = await prescrever();
    const novo = await pedir('POST', '/pacientes', {
      nome: 'John Smith',
      dataNascimento: '1980-02-01',
      sexo: 'masculino',
      cpf: '529.982.247-25',
      telefone: '(11) 98765-4321',
      convenio: { tipo: 'particular' },
      consentimentoLgpd: true,
    });
    expect(novo.statusCode, novo.body).toBe(201);
    const manter = novo.json();
    const outro = (await pedir('GET', `/pacientes/${int.pacienteId}`)).json();
    const r = await pedir(
      'POST',
      `/pacientes/${manter.id}/uniao`,
      { outroId: outro.id, versaoOutro: outro.versao },
      { versao: manter.versao },
    );
    expect(r.statusCode, r.body).toBe(200);
    expect((await pedir('GET', `/prescricoes/${p.id}`)).json().pacienteId).toBe(manter.id);
  });
});
