/**
 * Fase 34 (BL-30, D39, R-ES1, R-ES2) — Consultas e operações da estrutura hospitalar, esquemas,
 * erros e a INV-11.
 */
import { SETORES_PADRAO } from '../config/setores';
import { ErroConflito } from '../erros';
import {
  esquemaDesativar,
  esquemaLeito,
  esquemaLeitosNovos,
  esquemaSetor,
} from '../schemas/estrutura';
import type { Atendimento, Internacao, Leito, Setor } from '../types';
import { verificarConsistencia } from '../utils/consistencia';
import {
  criarLeitos,
  criarSetor,
  departamentoDoSetor,
  desativarLeito,
  desativarSetor,
  editarLeito,
  editarSetor,
  ehSetorInternacao,
  ehSetorInternacaoAtivo,
  ErroEstrutura,
  leitoAtivo,
  leitoFoiUsado,
  nomeSetor,
  prefixoDoSetor,
  reativarLeito,
  reativarSetor,
  setoresAtivos,
  setoresOrdenados,
  sugerirCodigos,
  tipoSetor,
  type ContextoEstrutura,
  type FalhaEstrutura,
} from '../utils/estrutura';
import { erroDaEstrutura } from '../utils/estrutura-erros';

let n = 0;
const ctx: ContextoEstrutura = {
  gerarId: () => `id-${++n}`,
  momento: '2026-12-05T13:00:00.000Z',
  autoria: { autor: 'Ana NIR', autorId: 'u-1' },
};
const setores = (): Setor[] => structuredClone([...SETORES_PADRAO]);
const leito = (codigo: string, extra: Partial<Leito> = {}): Leito => ({
  id: `l-${codigo}`,
  codigo,
  setorId: 'enfermaria',
  perfil: 'adulto',
  isolamento: false,
  status: 'livre',
  desde: ctx.momento,
  versao: 1,
  criadoEm: ctx.momento,
  atualizadoEm: ctx.momento,
  ...extra,
});
const falha = (f: () => unknown): FalhaEstrutura | undefined => {
  try {
    f();
  } catch (e) {
    if (e instanceof ErroEstrutura) return e.falha;
    throw e;
  }
  return undefined;
};

describe('consultas', () => {
  it('ordena, filtra ativos e por tipo, e resolve nome, tipo e departamento', () => {
    const s = setores();
    s[0]!.ordem = 9;
    s.push({
      ...s[1]!,
      id: 'x',
      nome: 'Antiga',
      ordem: 2,
      desativacao: { motivo: 'Reforma', em: ctx.momento, autor: 'A' },
    });
    expect(setoresOrdenados(s).map((x) => x.id)).toEqual([
      'x',
      'enfermaria',
      'apartamento',
      'observacao',
      'uti',
    ]);
    expect(setoresAtivos(s).map((x) => x.id)).toEqual([
      'enfermaria',
      'apartamento',
      'observacao',
      'uti',
    ]);
    expect(setoresAtivos(s, 'observacao').map((x) => x.id)).toEqual(['observacao']);
    expect(nomeSetor(s, 'uti')).toBe('UTI');
    expect(nomeSetor(s, 'nada')).toBe('nada');
    expect(tipoSetor(s, 'observacao')).toBe('observacao');
    expect(ehSetorInternacao(s, 'x')).toBe(true);
    expect(ehSetorInternacaoAtivo(s, 'x')).toBe(false);
    expect(ehSetorInternacaoAtivo(s, 'observacao')).toBe(false);
    expect(ehSetorInternacaoAtivo(s, 'uti')).toBe(true);
    expect(departamentoDoSetor(s, 'uti')).toBe('clinica-geral');
    expect(departamentoDoSetor(s, 'observacao')).toBe('clinica-geral');
    expect(departamentoDoSetor(s)).toBe('clinica-geral');
    expect(leitoAtivo(leito('A', { status: 'desativado' }))).toBe(false);
  });

  it('sugere prefixo e códigos (quarto com letras, um leito só, sem quarto numerado)', () => {
    expect(prefixoDoSetor('Enfermaria')).toBe('ENF');
    expect(prefixoDoSetor('Unidade Coronária')).toBe('UNI');
    expect(prefixoDoSetor('12')).toBe('LT');
    expect(sugerirCodigos('enf', '305', 3, [])).toEqual(['ENF-305A', 'ENF-305B', 'ENF-305C']);
    expect(sugerirCodigos('ENF', '306', 1, [])).toEqual(['ENF-306']);
    expect(sugerirCodigos('UTI', '', 2, ['UTI-09', 'UTI-10', 'ENF-99'])).toEqual([
      'UTI-11',
      'UTI-12',
    ]);
    expect(sugerirCodigos('UCO', undefined, 1, [])).toEqual(['UCO-01']);
  });

  it('R-ES1: leito usado pela situação, por internação, transferência ou observação', () => {
    const vazio = { internacoes: [] as Internacao[], atendimentos: [] as Atendimento[] };
    expect(leitoFoiUsado(leito('A'), vazio)).toBe(false);
    expect(leitoFoiUsado(leito('A', { status: 'bloqueado' }), vazio)).toBe(false);
    expect(leitoFoiUsado(leito('A', { status: 'higienizacao' }), vazio)).toBe(true);
    const internacao = { leitoId: 'l-A', eventos: [] } as unknown as Internacao;
    expect(leitoFoiUsado(leito('A'), { ...vazio, internacoes: [internacao] })).toBe(true);
    const transferida = {
      leitoId: 'outro',
      eventos: [{ de: 'A', para: 'B' }],
    } as unknown as Internacao;
    expect(leitoFoiUsado(leito('A'), { ...vazio, internacoes: [transferida] })).toBe(true);
    expect(leitoFoiUsado(leito('B'), { ...vazio, internacoes: [transferida] })).toBe(true);
    const obs = { leitoObservacaoId: 'l-O', eventos: [] } as unknown as Atendimento;
    expect(leitoFoiUsado(leito('O'), { ...vazio, atendimentos: [obs] })).toBe(true);
    const passou = { eventos: [{ tipo: 'observacao', para: 'P' }] } as unknown as Atendimento;
    expect(leitoFoiUsado(leito('P'), { ...vazio, atendimentos: [passou] })).toBe(true);
    expect(leitoFoiUsado(leito('Q'), { ...vazio, atendimentos: [passou] })).toBe(false);
  });
});

describe('setores (BL-30.1, BL-30.3, BL-30.4)', () => {
  it('cria com nome único (sem acento e maiúsculas) e edita', () => {
    const s = setores();
    const novo = criarSetor(s, { nome: 'Unidade Coronária', tipo: 'internacao', ordem: 5 }, ctx);
    expect(novo).toMatchObject({
      nome: 'Unidade Coronária',
      tipo: 'internacao',
      ordem: 5,
      versao: 1,
    });
    expect(novo).not.toHaveProperty('departamentoId');
    expect(
      falha(() => criarSetor(s, { nome: ' ENFERMARIA', tipo: 'internacao', ordem: 1 }, ctx)),
    ).toBe('nome_repetido');
    const comDep = criarSetor(
      s,
      { nome: 'Pediatria', tipo: 'internacao', ordem: 6, departamentoId: 'pediatria' },
      ctx,
    );
    expect(comDep.departamentoId).toBe('pediatria');

    const uti = s[0]!;
    expect(editarSetor(s, uti, { nome: 'UTI Adulto', tipo: 'internacao', ordem: 1 }, 10)).toEqual({
      nome: 'UTI Adulto',
      tipo: 'internacao',
      ordem: 1,
      departamentoId: undefined,
    });
    expect(
      falha(() => editarSetor(s, uti, { nome: 'Apartamento', tipo: 'internacao', ordem: 1 }, 10)),
    ).toBe('nome_repetido');
    expect(falha(() => editarSetor(s, uti, { nome: 'UTI', tipo: 'observacao', ordem: 1 }, 3))).toBe(
      'tipo_com_leitos',
    );
    expect(editarSetor(s, uti, { nome: 'UTI', tipo: 'observacao', ordem: 1 }, 0).tipo).toBe(
      'observacao',
    );
  });

  it('desativa só sem leito ativo e reativa', () => {
    const [uti] = setores();
    const leitos = [
      leito('U1', { setorId: 'uti' }),
      leito('U2', { setorId: 'uti', status: 'desativado' }),
    ];
    try {
      desativarSetor(uti!, leitos, 'Reforma', ctx);
      expect.fail('devia recusar');
    } catch (e) {
      expect(e).toMatchObject({ falha: 'setor_com_leitos', quantidade: 1 });
    }
    const m = desativarSetor(uti!, [leitos[1]!], 'Reforma geral', ctx);
    expect(m.desativacao).toEqual({
      motivo: 'Reforma geral',
      em: ctx.momento,
      autor: 'Ana NIR',
      autorId: 'u-1',
    });
    const desativado = { ...uti!, ...m };
    expect(falha(() => desativarSetor(desativado, [], 'x', ctx))).toBe('ja_desativado');
    expect(reativarSetor(desativado)).toEqual({ desativacao: undefined });
    expect(falha(() => reativarSetor(uti!))).toBe('nao_desativado');
  });
});

describe('leitos (BL-30.2 a BL-30.4)', () => {
  it('cria N leitos livres no setor ativo, com códigos únicos', () => {
    const [, enf] = setores();
    const existentes = [leito('ENF-101')];
    const novos = criarLeitos(
      enf!,
      existentes,
      {
        setorId: 'enfermaria',
        quarto: '305',
        codigos: ['ENF-305A', 'ENF-305B'],
        perfil: 'pediatrico',
        isolamento: true,
      },
      ctx,
    );
    expect(novos).toHaveLength(2);
    expect(novos[0]).toMatchObject({
      codigo: 'ENF-305A',
      setorId: 'enfermaria',
      quarto: '305',
      perfil: 'pediatrico',
      isolamento: true,
      status: 'livre',
      desde: ctx.momento,
    });
    const semQuarto = criarLeitos(
      enf!,
      existentes,
      { setorId: 'enfermaria', codigos: ['ENF-900'], perfil: 'adulto', isolamento: false },
      ctx,
    );
    expect(semQuarto[0]).not.toHaveProperty('quarto');
    try {
      criarLeitos(
        enf!,
        existentes,
        {
          setorId: 'enfermaria',
          codigos: ['ENF-1', 'ENF-101'],
          perfil: 'adulto',
          isolamento: false,
        },
        ctx,
      );
      expect.fail('devia recusar');
    } catch (e) {
      expect(e).toMatchObject({ falha: 'codigo_repetido', campo: 'codigos.1' });
    }
    expect(
      falha(() =>
        criarLeitos(
          enf!,
          [],
          { setorId: 'enfermaria', codigos: ['A1', 'A1'], perfil: 'adulto', isolamento: false },
          ctx,
        ),
      ),
    ).toBe('codigo_repetido');
    const desativado = { ...enf!, desativacao: { motivo: 'x', em: ctx.momento, autor: 'A' } };
    expect(
      falha(() =>
        criarLeitos(
          desativado,
          [],
          { setorId: 'enfermaria', codigos: ['A1'], perfil: 'adulto', isolamento: false },
          ctx,
        ),
      ),
    ).toBe('setor_desativado');
  });

  it('edita; o código só muda antes do primeiro uso (R-ES1)', () => {
    const a = leito('ENF-1', { quarto: '1' });
    const todos = [a, leito('ENF-2')];
    const d = { codigo: 'ENF-1', perfil: 'pediatrico' as const, isolamento: true };
    expect(editarLeito(a, todos, d, true)).toEqual({
      codigo: 'ENF-1',
      quarto: undefined,
      perfil: 'pediatrico',
      isolamento: true,
    });
    expect(editarLeito(a, todos, { ...d, codigo: 'ENF-3', quarto: '3' }, false)).toMatchObject({
      codigo: 'ENF-3',
      quarto: '3',
    });
    try {
      editarLeito(a, todos, { ...d, codigo: 'ENF-2' }, false);
      expect.fail('devia recusar');
    } catch (e) {
      expect(e).toMatchObject({ falha: 'codigo_repetido', campo: 'codigo' });
    }
    expect(falha(() => editarLeito(a, todos, { ...d, codigo: 'ENF-9' }, true))).toBe(
      'codigo_em_uso',
    );
  });

  it('R-ES2: desativa só livre ou bloqueado; reativa como livre no setor ativo', () => {
    for (const status of ['ocupado', 'reservado', 'higienizacao'] as const)
      expect(falha(() => desativarLeito(leito('A', { status }), 'Reforma', ctx))).toBe(
        'leito_em_uso',
      );
    const bloqueado = leito('A', {
      status: 'bloqueado',
      bloqueio: { motivo: 'Manutenção', em: ctx.momento, autor: 'X' },
    });
    const m = desativarLeito(bloqueado, 'Quarto virou depósito', ctx);
    expect(m).toEqual({
      status: 'desativado',
      desde: ctx.momento,
      bloqueio: undefined,
      desativacao: {
        motivo: 'Quarto virou depósito',
        em: ctx.momento,
        autor: 'Ana NIR',
        autorId: 'u-1',
      },
    });
    const des = { ...bloqueado, ...m } as Leito;
    expect(falha(() => desativarLeito(des, 'x', ctx))).toBe('ja_desativado');
    const [, enf] = setores();
    expect(reativarLeito(des, enf!, ctx)).toEqual({
      status: 'livre',
      desde: ctx.momento,
      desativacao: undefined,
    });
    expect(falha(() => reativarLeito(leito('B'), enf!, ctx))).toBe('nao_desativado');
    expect(
      falha(() =>
        reativarLeito(
          des,
          { ...enf!, desativacao: { motivo: 'x', em: ctx.momento, autor: 'A' } },
          ctx,
        ),
      ),
    ).toBe('setor_desativado');
  });
});

describe('esquemas e erros', () => {
  it('valida setor, leitos novos, leito e motivo (e dá o mesmo resultado ao validar de novo)', () => {
    const s = esquemaSetor.parse({
      nome: '  Unidade   Coronária ',
      tipo: 'internacao',
      ordem: '5',
      departamentoId: '',
    });
    expect(s).toEqual({ nome: 'Unidade Coronária', tipo: 'internacao', ordem: 5 });
    expect(esquemaSetor.parse(s)).toEqual(s);
    const r = esquemaSetor.safeParse({ nome: 'X', tipo: 'outro', ordem: 0 });
    expect(r.success).toBe(false);

    const l = esquemaLeitosNovos.parse({
      setorId: 'enfermaria',
      quarto: '305b',
      codigos: [' enf-305a', 'ENF-305B'],
      perfil: 'adulto',
    });
    expect(l).toEqual({
      setorId: 'enfermaria',
      quarto: '305B',
      codigos: ['ENF-305A', 'ENF-305B'],
      perfil: 'adulto',
      isolamento: false,
    });
    expect(esquemaLeitosNovos.parse(l)).toEqual(l);
    const rep = esquemaLeitosNovos.safeParse({
      setorId: 'enfermaria',
      codigos: ['A1', 'a1'],
      perfil: 'adulto',
    });
    expect(rep.success).toBe(false);
    expect(rep.error!.issues[0]!.path).toEqual(['codigos', 1]);
    expect(
      esquemaLeitosNovos.safeParse({ setorId: '', codigos: [], perfil: 'adulto' }).success,
    ).toBe(false);
    expect(esquemaLeito.safeParse({ codigo: 'A B', perfil: 'adulto' }).success).toBe(false);
    expect(esquemaLeito.parse({ codigo: 'uti-11', perfil: 'adulto', isolamento: true })).toEqual({
      codigo: 'UTI-11',
      perfil: 'adulto',
      isolamento: true,
    });
    expect(esquemaDesativar.safeParse({ motivo: 'abc' }).success).toBe(false);
  });

  it('cada falha vira o erro da tela', () => {
    const casos: [ErroEstrutura, string, string | undefined][] = [
      [new ErroEstrutura('nome_repetido', { campo: 'nome' }), 'setor_duplicado', 'nome'],
      [
        new ErroEstrutura('codigo_repetido', { campo: 'codigos.1' }),
        'leito_duplicado',
        'codigos.1',
      ],
      [new ErroEstrutura('codigo_em_uso', { campo: 'codigo' }), 'transicao_invalida', 'codigo'],
      [new ErroEstrutura('leito_em_uso'), 'leito_em_uso', undefined],
      [new ErroEstrutura('setor_com_leitos', { quantidade: 2 }), 'transicao_invalida', undefined],
      [new ErroEstrutura('setor_desativado'), 'transicao_invalida', undefined],
      [new ErroEstrutura('tipo_com_leitos'), 'transicao_invalida', 'tipo'],
      [new ErroEstrutura('ja_desativado'), 'transicao_invalida', undefined],
      [new ErroEstrutura('nao_desativado'), 'transicao_invalida', undefined],
    ];
    for (const [erro, codigo, campo] of casos) {
      const r = erroDaEstrutura(erro) as ErroConflito;
      expect(r).toBeInstanceOf(ErroConflito);
      expect(r.codigo).toBe(codigo);
      expect(r.campo).toBe(campo);
    }
    expect(
      (erroDaEstrutura(new ErroEstrutura('setor_com_leitos', { quantidade: 2 })) as Error).message,
    ).toMatch(/2 leitos ativos/);
    expect((erroDaEstrutura(new ErroEstrutura('setor_com_leitos')) as Error).message).toMatch(
      /0 leitos/,
    );
    const outro = new Error('x');
    expect(erroDaEstrutura(outro)).toBe(outro);
  });
});

describe('INV-11', () => {
  it('leito em uso num setor desativado ou inexistente', () => {
    const s = setores();
    s[2]!.desativacao = { motivo: 'Reforma', em: ctx.momento, autor: 'A' };
    const base = {
      internacoes: [],
      solicitacoes: [],
      atendimentos: [],
      lotes: [],
      movimentacoes: [],
      dispensacoes: [],
      pacientes: [],
      consultas: [],
    };
    const leitos = [
      leito('E1'),
      leito('A1', { setorId: 'apartamento' }),
      leito('A2', { setorId: 'apartamento', status: 'desativado' }),
      leito('X1', { setorId: 'sumiu' }),
    ];
    expect(
      verificarConsistencia({ ...base, leitos, setores: s }).map((v) => [v.inv, v.ids[0]]),
    ).toEqual([
      ['INV-11', 'l-A1'],
      ['INV-11', 'l-X1'],
    ]);
    expect(verificarConsistencia({ ...base, leitos })).toEqual([]);
  });
});
