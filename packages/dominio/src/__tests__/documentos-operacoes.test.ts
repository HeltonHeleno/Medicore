/**
 * Fase 32 (BL-13) — Montagem do recém-nascido e do não identificado, o rótulo do documento, a
 * operação da união (com repositórios em memória) e a conversão das falhas.
 */
import { vi } from 'vitest';
import { criarClienteCadastros, type RequisicaoApi } from '../cliente/cadastros';
import { ErroConcorrencia, ErroConflito, ErroNaoEncontrado } from '../erros';
import { esquemaRecemNascido, esquemaUniao } from '../schemas/paciente';
import type { Paciente } from '../types/paciente';
import {
  montarNaoIdentificado,
  montarRecemNascido,
  prefixoNaoIdentificado,
  proximoNaoIdentificado,
} from '../utils/cadastros-sem-documento';
import { rotuloDocumentoOculto } from '../utils/documentos-texto';
import {
  ErroUniao,
  executarUniao,
  type ContextoUniao,
  type RegistrosCompletos,
} from '../utils/uniao';
import { erroDaUniao } from '../utils/uniao-erros';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-10T12:00:00-03:00'));
});
afterEach(() => vi.useRealTimers());

const pac = (p: Partial<Paciente>): Paciente =>
  ({
    id: 'x',
    nome: 'Fulano de Tal',
    dataNascimento: '1990-01-01',
    sexo: 'feminino',
    telefone: '11987654321',
    convenio: { tipo: 'particular' },
    ativo: true,
    criadoEm: '',
    atualizadoEm: '',
    versao: 1,
    ...p,
  }) as Paciente;

describe('recém-nascido e não identificado', () => {
  const mae = pac({
    id: 'mae',
    nome: 'Maria Souza',
    nomeSocial: 'Mari Souza',
    cpf: '52998224725',
    endereco: {
      cep: '01001000',
      logradouro: 'Praça da Sé',
      numero: '1',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP',
    },
  });

  it('o RN herda da mãe; nome escolhido vale; gêmeo ganha número', () => {
    const dados = {
      dataNascimento: '2026-11-10',
      sexo: 'masculino' as const,
      consentimentoLgpd: true as const,
    };
    const rn = montarRecemNascido(mae, dados, [], 'agora');
    expect(rn).toMatchObject({
      nome: 'RN de Maria Souza',
      responsavel: { nome: 'Mari Souza', cpf: mae.cpf, parentesco: 'Mãe' },
      endereco: mae.endereco,
      semDocumento: { motivo: 'recem_nascido' },
      maeId: 'mae',
      consentimentoLgpd: { aceito: true, em: 'agora' },
    });
    expect(montarRecemNascido(mae, dados, [{ nome: 'RN de Maria Souza' }], 'x').nome).toBe(
      'RN de Maria Souza (2)',
    );
    expect(montarRecemNascido(mae, { ...dados, nome: 'Pedro Souza' }, [], 'x').nome).toBe(
      'Pedro Souza',
    );
    const semCpf = montarRecemNascido(pac({ id: 'm2', nome: 'Ana Lima' }), dados, [], 'x');
    expect(semCpf.responsavel).not.toHaveProperty('cpf');
    expect(semCpf).not.toHaveProperty('endereco');
  });

  it('o não identificado sai do provisório, com idade estimada e sem consentimento', () => {
    const ni = montarNaoIdentificado(
      { id: 'at', provisorio: { descricao: '  Homem  ', sexo: 'masculino', idadeAproximada: 40 } },
      6,
      '2026-11-10',
    );
    expect(ni).toMatchObject({
      nome: 'Não identificado 0007',
      dataNascimento: '1986-01-01',
      sexo: 'masculino',
      semDocumento: { motivo: 'nao_identificado', descricao: 'Homem', idadeEstimada: true },
    });
    expect(ni).not.toHaveProperty('consentimentoLgpd');
    const semNada = montarNaoIdentificado({ id: 'at' }, 0, '2026-11-10');
    expect(semNada).toMatchObject({ dataNascimento: '1996-01-01', sexo: 'nao_informado' });
    expect(semNada.semDocumento).not.toHaveProperty('descricao');
  });

  it('numera pelo maior número no padrão', () => {
    expect(prefixoNaoIdentificado()).toBe('Não identificado ');
    expect(
      proximoNaoIdentificado([
        'Não identificado 0003',
        'nao identificado 0010',
        'João',
        'Não identificado x',
      ]),
    ).toBe(10);
    expect(proximoNaoIdentificado([])).toBe(0);
  });

  it('rótulo oculto por tipo', () => {
    expect(rotuloDocumentoOculto({ cpf: '52998224725' })).toBe('***.982.247-**');
    expect(rotuloDocumentoOculto({ documento: { tipo: 'passaporte', numero: 'AB123456' } })).toBe(
      'Passaporte ****3456',
    );
    expect(rotuloDocumentoOculto({ semDocumento: { motivo: 'recem_nascido' } })).toBe(
      'Recém-nascido',
    );
    expect(rotuloDocumentoOculto({})).toBe('Sem documento');
  });

  it('esquemas do RN e da união', () => {
    const r = esquemaRecemNascido.safeParse({
      nome: 'Pedro',
      dataNascimento: '2026-11-11',
      horaNascimento: '99:00',
      sexo: 'x',
      consentimentoLgpd: false,
    });
    expect(r.success).toBe(false);
    const campos = Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), 1]));
    expect(Object.keys(campos).sort()).toEqual(
      ['consentimentoLgpd', 'dataNascimento', 'horaNascimento', 'nome', 'sexo'].sort(),
    );
    expect(
      esquemaUniao.parse({ outroId: 'b', versaoOutro: 2, escolhas: { nome: 'outro' } }),
    ).toEqual({ outroId: 'b', versaoOutro: 2, escolhas: { nome: 'outro' } });
    expect(esquemaUniao.safeParse({ outroId: '', versaoOutro: 0 }).success).toBe(false);
  });
});

// ───────────────────────── a operação da união ─────────────────────────

function cenario(pacientes: Paciente[], registros: Record<string, Partial<RegistrosCompletos>>) {
  const mapa = new Map(pacientes.map((p) => [p.id, p]));
  const movidos: [string, string, string][] = [];
  const atividades: string[] = [];
  const vazio = (): RegistrosCompletos => ({
    consultas: [],
    internacoes: [],
    atendimentos: [],
    dispensacoes: [],
    solicitacoes: [],
    filhos: [],
  });
  const ctx: ContextoUniao = {
    pacientes: {
      obter: (id) => mapa.get(id),
      atualizar: (id, m) => {
        const novo = { ...mapa.get(id)!, ...m, versao: mapa.get(id)!.versao + 1 } as Paciente;
        for (const [k, v] of Object.entries(novo)) {
          if (v === undefined) delete (novo as unknown as Record<string, unknown>)[k];
        }
        mapa.set(id, novo);
        return novo;
      },
    },
    registros: (id) => ({ ...vazio(), ...registros[id] }),
    mover: (tipo, id, para) => movidos.push([tipo, id, para]),
    atividade: (m, o) => atividades.push(`${o.id}→${m.id}`),
    momento: '2026-11-10T15:00:00.000Z',
  };
  return { ctx, mapa, movidos, atividades };
}

describe('executarUniao', () => {
  it('move os registros, une os campos e inativa o outro; um ativo deixa o paciente ativo', () => {
    const a = pac({
      id: 'a',
      ativo: false,
      inativadoEm: 'antes',
      motivoInativacao: 'x',
      cpf: '52998224725',
    });
    const b = pac({ id: 'b', semDocumento: { motivo: 'nao_identificado' } });
    const { ctx, mapa, movidos, atividades } = cenario([a, b], {
      b: {
        consultas: [
          { id: 'c1', status: 'agendada', inicio: '2026-11-11T12:00:00Z', duracaoMin: 30 },
        ],
        filhos: [{ id: 'f1' }],
      },
    });
    const unido = executarUniao(ctx, 'a', 'b', { manter: 1, outro: 1 });
    expect(unido).toMatchObject({ ativo: true, cpf: '52998224725' });
    expect(unido).not.toHaveProperty('inativadoEm');
    expect(movidos).toEqual([
      ['consultas', 'c1', 'a'],
      ['filhos', 'f1', 'a'],
    ]);
    expect(mapa.get('b')).toMatchObject({
      ativo: false,
      inativadoEm: '2026-11-10T15:00:00.000Z',
      unidoA: { pacienteId: 'a' },
    });
    expect(atividades).toEqual(['b→a']);
  });

  it('o documento do outro sai dele antes', () => {
    const a = pac({ id: 'a', semDocumento: { motivo: 'nao_identificado' } });
    const b = pac({ id: 'b', ativo: false, documento: { tipo: 'cns', numero: '1' } });
    const { ctx, mapa } = cenario([a, b], {});
    const unido = executarUniao(ctx, 'a', 'b', { manter: 1, outro: 1 });
    expect(unido.documento).toEqual({ tipo: 'cns', numero: '1' });
    expect(mapa.get('b')).not.toHaveProperty('documento');
  });

  it('falhas: mesmo cadastro, inexistente, já unido, versão e conflitos', () => {
    const a = pac({ id: 'a' });
    const b = pac({ id: 'b' });
    const u = pac({ id: 'u', unidoA: { pacienteId: 'a', em: '' } });
    const { ctx } = cenario([a, b, u], {
      a: { internacoes: [{ id: 'i1', status: 'ativa' }] },
      b: { internacoes: [{ id: 'i2', status: 'ativa' }] },
    });
    const falha = (f: () => unknown) => {
      try {
        f();
      } catch (e) {
        return (e as ErroUniao).falha;
      }
      throw new Error('não falhou');
    };
    expect(falha(() => executarUniao(ctx, 'a', 'a', { manter: 1, outro: 1 }))).toEqual({
      tipo: 'mesmo_cadastro',
    });
    expect(falha(() => executarUniao(ctx, 'a', 'z', { manter: 1, outro: 1 })).tipo).toBe(
      'nao_encontrado',
    );
    expect(falha(() => executarUniao(ctx, 'a', 'u', { manter: 1, outro: 1 })).tipo).toBe(
      'ja_unido',
    );
    expect(falha(() => executarUniao(ctx, 'a', 'b', { manter: 2, outro: 1 })).tipo).toBe('versao');
    expect(falha(() => executarUniao(ctx, 'a', 'b', { manter: 1, outro: 1 }))).toMatchObject({
      tipo: 'conflitos',
      conflitos: [{ tipo: 'internacao_ativa', manter: 'i1', outro: 'i2' }],
    });
  });

  it('cada falha vira o erro que as telas e a API já tratam', () => {
    expect(erroDaUniao(new ErroUniao({ tipo: 'nao_encontrado' }))).toBeInstanceOf(
      ErroNaoEncontrado,
    );
    expect(erroDaUniao(new ErroUniao({ tipo: 'versao' }))).toBeInstanceOf(ErroConcorrencia);
    expect(erroDaUniao(new ErroUniao({ tipo: 'mesmo_cadastro' }))).toMatchObject({
      codigo: 'transicao_invalida',
    });
    expect(erroDaUniao(new ErroUniao({ tipo: 'ja_unido' }))).toMatchObject({
      codigo: 'paciente_inativo',
    });
    const conflito = erroDaUniao(
      new ErroUniao({
        tipo: 'conflitos',
        conflitos: [{ tipo: 'consultas_sobrepostas', manter: 'c1', outro: 'c2' }],
      }),
    );
    expect(conflito).toBeInstanceOf(ErroConflito);
    expect(conflito).toMatchObject({
      codigo: 'paciente_ocupado',
      detalhes: { conflitos: [{ tipo: 'consultas_sobrepostas' }] },
    });
    const outro = new Error('x');
    expect(erroDaUniao(outro)).toBe(outro);
  });
});

describe('cliente HTTP — rotas da Fase 32', () => {
  it('monta as requisições', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: null }));
    const c = criarClienteCadastros(transporte);
    await c.pacienteComDocumento({ tipo: 'passaporte', numero: 'AB 1' }, 'p1');
    await c.duplicadosDoPaciente('p1');
    await c.cadastrarRecemNascido('m1', {
      dataNascimento: '2026-11-10',
      sexo: 'feminino',
      consentimentoLgpd: true,
    });
    await c.previaUniao('a', 'b');
    await c.unirPacientes('a', { outroId: 'b', versaoOutro: 3 }, 2);
    expect(transporte.mock.calls.map(([r]) => [r.metodo, r.caminho, r.versao])).toEqual([
      ['GET', '/pacientes/documento/passaporte/AB%201', undefined],
      ['GET', '/pacientes/p1/duplicados', undefined],
      ['POST', '/pacientes/m1/recem-nascido', undefined],
      ['GET', '/pacientes/a/uniao/b', undefined],
      ['POST', '/pacientes/a/uniao', 2],
    ]);
  });
});
