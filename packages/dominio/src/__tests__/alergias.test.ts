/**
 * Fase 33 (BL-18) — Catálogo, situação (R-AL2 × R-F15), A18, sugestões do texto antigo e as
 * operações das alergias estruturadas.
 */
import { SUBSTANCIAS } from '../config/substancias';
import { ErroConflito, ErroNaoEncontrado } from '../erros';
import { esquemaAlergia, esquemaRevisaoAlergias } from '../schemas/alergia';
import { MODELOS_MEDICAMENTOS } from '../seeds/medicamentos';
import type { AlergiaPaciente, Paciente } from '../types/paciente';
import { alergiasDoPaciente } from '../utils/alergias-situacao';
import {
  alertaAlergia,
  buscarSubstancias,
  codigosDoMedicamento,
  ErroAlergia,
  exigeSegundoProfissional,
  inativarAlergia,
  marcarSemAlergias,
  registrarAlergia,
  revisarTextoAntigo,
  situacaoAlergias,
  substanciaDoTexto,
  substanciaPorCodigo,
  sugestoesDoTexto,
  textoAlergias,
  type ContextoAlergia,
} from '../utils/alergias';
import { erroDaAlergia } from '../utils/alergias-erros';
import { camposUnidos } from '../utils/uniao';

let n = 0;
const ctx: ContextoAlergia = {
  gerarId: () => `al-${++n}`,
  momento: '2026-12-04T15:00:00.000Z',
  autoria: { autor: 'Enf. Teste', autorId: 'u1' },
};

const alergia = (
  p: Partial<AlergiaPaciente> & Pick<AlergiaPaciente, 'substancia'>,
): AlergiaPaciente => ({
  id: `a-${p.substancia.nome}`,
  tipo: 'medicamento',
  gravidade: 'moderada',
  origem: 'relatada',
  situacao: 'ativa',
  registradaEm: '2026-12-01T10:00:00.000Z',
  autor: 'X',
  ...p,
});

const amoxicilina = { nome: 'Amoxicilina', principioAtivo: 'Amoxicilina', classe: 'Penicilinas' };
const dipirona = {
  nome: 'Dipirona sódica',
  principioAtivo: 'Dipirona sódica',
  classe: 'Analgésicos',
};
const ibuprofeno = { nome: 'Ibuprofeno', principioAtivo: 'Ibuprofeno', classe: 'AINE' };

describe('catálogo', () => {
  it('códigos únicos e classes que existem', () => {
    const codigos = SUBSTANCIAS.map((s) => s.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const s of SUBSTANCIAS) if (s.classe) expect(substanciaPorCodigo(s.classe)).toBeDefined();
  });

  it('acha por nome, sinônimo e sem acento', () => {
    expect(substanciaDoTexto('penicilina')?.codigo).toBe('classe:penicilinas');
    expect(substanciaDoTexto('  LATEX ')?.codigo).toBe('latex');
    expect(substanciaDoTexto('Sulfa')?.codigo).toBe('classe:sulfonamidas');
    expect(substanciaDoTexto('')).toBeUndefined();
    expect(substanciaDoTexto('xyz')).toBeUndefined();
    expect(buscarSubstancias('a')).toEqual([]);
    const amox = buscarSubstancias('amox');
    expect(amox[0]?.codigo).toBe('amoxicilina');
    expect(buscarSubstancias('cilina').map((s) => s.codigo)).toEqual(
      expect.arrayContaining(['amoxicilina', 'ampicilina']),
    );
    expect(buscarSubstancias('penicilina')[0]?.codigo).toBe('classe:penicilinas');
  });

  it('todo medicamento de exemplo com princípio ativo de medicamento tem código', () => {
    const semCodigo = MODELOS_MEDICAMENTOS.filter(
      (m) =>
        ![
          'Soluções',
          'Eletrólitos',
          'Estatinas',
          'Broncodilatadores',
          'Anti-hipertensivos',
          'Diuréticos',
          'Antidiabéticos',
        ].includes(m.classe ?? ''),
    ).filter((m) => codigosDoMedicamento(m).substancias.length === 0);
    expect(semCodigo.map((m) => m.nome)).toEqual([]);
  });

  it('lê substâncias e classes do medicamento', () => {
    expect(codigosDoMedicamento(amoxicilina)).toEqual({
      substancias: ['amoxicilina'],
      classes: ['classe:penicilinas'],
    });
    expect(codigosDoMedicamento(dipirona).substancias).toEqual(['dipirona']);
    expect(codigosDoMedicamento({ principioAtivo: 'Sulfametoxazol + trimetoprima' })).toEqual({
      substancias: ['sulfametoxazol'],
      classes: ['classe:sulfonamidas'],
    });
    // A classe do cadastro também conta (AAS cadastrado como "Antiagregantes" é AINE pelo catálogo).
    expect(
      codigosDoMedicamento({ principioAtivo: 'Ácido acetilsalicílico', classe: 'Antiagregantes' })
        .classes,
    ).toEqual(['classe:aines']);
    expect(codigosDoMedicamento({ principioAtivo: 'Xpto', classe: 'AINE' })).toEqual({
      substancias: [],
      classes: ['classe:aines'],
    });
  });
});

describe('situação (R-AL2 × R-F15)', () => {
  it('não informadas, sem alergias, com alergias e texto a revisar', () => {
    expect(situacaoAlergias({})).toMatchObject({
      naoInformadas: true,
      semAlergiasConhecidas: false,
    });
    const sem = { semAlergiasConhecidas: { em: 'x', autor: 'y' } };
    expect(situacaoAlergias(sem)).toMatchObject({
      naoInformadas: false,
      semAlergiasConhecidas: true,
    });
    expect(alergiasDoPaciente(sem)).toEqual({ pacienteSemAlergias: true });
    expect(alergiasDoPaciente({})).toEqual({});
    expect(alergiasDoPaciente(undefined)).toEqual({});
    const texto = { alergias: 'Dipirona', ...sem };
    expect(situacaoAlergias(texto)).toMatchObject({
      textoARevisar: 'Dipirona',
      temAlergia: true,
      semAlergiasConhecidas: false,
    });
    expect(
      situacaoAlergias({ alergias: 'Dipirona', alergiasRevisadas: { em: 'x', autor: 'y' } }),
    ).toMatchObject({
      naoInformadas: true,
    });
    const lista = {
      alergias: 'Iodo',
      alergiasLista: [
        alergia({ substancia: { codigo: 'latex', nome: 'Látex' }, gravidade: 'anafilaxia' }),
        alergia({ substancia: { nome: 'Kiwi' }, situacao: 'inativa' }),
      ],
    };
    expect(situacaoAlergias(lista)).toMatchObject({ anafilaxia: true, temAlergia: true });
    expect(textoAlergias(lista)).toBe('Látex; Iodo');
    expect(alergiasDoPaciente(lista)).toEqual({ pacienteAlergias: 'Látex; Iodo' });
  });
});

describe('A18 — alerta por código', () => {
  it('classe pega a substância; substância pega pelo princípio ativo', () => {
    const p = {
      alergiasLista: [
        alergia({
          substancia: { codigo: 'classe:penicilinas', nome: 'Penicilinas' },
          gravidade: 'grave',
        }),
      ],
    };
    expect(alertaAlergia(p, amoxicilina)).toEqual({
      termo: 'Penicilinas',
      campo: 'classe',
      candidato: 'Penicilinas',
      origem: 'codigo',
      gravidade: 'grave',
      alergiaId: 'a-Penicilinas',
    });
    expect(alertaAlergia(p, dipirona)).toBeNull();
    const d = {
      alergiasLista: [alergia({ substancia: { codigo: 'dipirona', nome: 'Dipirona' } })],
    };
    expect(alertaAlergia(d, dipirona)).toMatchObject({ campo: 'principioAtivo', origem: 'codigo' });
    // Por código não há "parecido": a dipirona não pega o ibuprofeno.
    expect(alertaAlergia(d, ibuprofeno)).toBeNull();
  });

  it('não codificada e texto antigo continuam pelo texto; inativa não alerta; a mais grave vence', () => {
    const p = {
      alergias: 'AINEs',
      alergiasLista: [
        alergia({ substancia: { nome: 'Amoxil' }, gravidade: 'leve' }),
        alergia({ substancia: { codigo: 'ibuprofeno', nome: 'Ibuprofeno' }, situacao: 'inativa' }),
        alergia({ substancia: { codigo: 'classe:aines', nome: 'AINEs' }, gravidade: 'anafilaxia' }),
      ],
    };
    const r = alertaAlergia(p, ibuprofeno);
    expect(r).toMatchObject({ origem: 'codigo', gravidade: 'anafilaxia' });
    expect(exigeSegundoProfissional(r)).toBe(true);
    expect(exigeSegundoProfissional(null)).toBe(false);
    expect(
      alertaAlergia(
        { alergiasLista: [alergia({ substancia: { nome: 'Amoxicilina' } })] },
        amoxicilina,
      ),
    ).toMatchObject({
      origem: 'texto',
    });
    expect(alertaAlergia({ alergias: 'Penicilina' }, amoxicilina)).toMatchObject({
      origem: 'texto_antigo',
      termo: 'penicilina',
    });
    expect(
      alertaAlergia(
        { alergias: 'Penicilina', alergiasRevisadas: { em: '', autor: '' } },
        amoxicilina,
      ),
    ).toBeNull();
  });
});

describe('BL-18.4 — sugestões do texto antigo', () => {
  it('cada termo vira uma sugestão, com código quando há', () => {
    expect(sugestoesDoTexto('Penicilina; látex e Kiwi, penicilina')).toEqual([
      {
        termo: 'Penicilina',
        substancia: { codigo: 'classe:penicilinas', nome: 'Penicilinas' },
        tipo: 'medicamento',
      },
      { termo: 'látex', substancia: { codigo: 'latex', nome: 'Látex' }, tipo: 'latex' },
      { termo: 'Kiwi', substancia: { nome: 'Kiwi' }, tipo: 'medicamento' },
    ]);
    expect(sugestoesDoTexto('Frutos do mar')[0]?.substancia.codigo).toBe('frutos-do-mar');
    expect(sugestoesDoTexto(undefined)).toEqual([]);
    expect(sugestoesDoTexto('a; b')).toEqual([]);
  });
});

describe('operações', () => {
  const latex = {
    substancia: { codigo: 'latex', nome: 'Látex' },
    tipo: 'latex',
    gravidade: 'grave',
    origem: 'confirmada',
  } as const;

  it('registrar tira o "sem alergias"; a mesma substância não se repete ativa (R-AL1)', () => {
    const p: Partial<Paciente> = { semAlergiasConhecidas: { em: 'x', autor: 'y' } };
    const m = registrarAlergia(p, { ...latex, reacao: 'Urticária' }, ctx);
    expect(m.semAlergiasConhecidas).toBeUndefined();
    expect(m.alergiasLista).toEqual([
      expect.objectContaining({
        substancia: latex.substancia,
        reacao: 'Urticária',
        situacao: 'ativa',
        autor: 'Enf. Teste',
        autorId: 'u1',
      }),
    ]);
    let erro: unknown;
    try {
      registrarAlergia(m, latex, ctx);
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(ErroAlergia);
    expect(erroDaAlergia(erro)).toMatchObject({
      codigo: 'alergia_repetida',
      campo: 'substancia.nome',
    });
    // Não codificada: repete pelo nome, sem acento.
    const kiwi = registrarAlergia({}, { ...latex, substancia: { nome: 'Kíwi' } }, ctx);
    expect(() => registrarAlergia(kiwi, { ...latex, substancia: { nome: 'kiwi' } }, ctx)).toThrow(
      ErroAlergia,
    );
  });

  it('inativar com motivo (R-AL3); depois pode registrar de novo', () => {
    const m = registrarAlergia({}, latex, ctx);
    const id = m.alergiasLista![0]!.id;
    const i = inativarAlergia(m, id, 'Teste negativo', ctx);
    expect(i.alergiasLista![0]).toMatchObject({
      situacao: 'inativa',
      inativacao: { motivo: 'Teste negativo', autor: 'Enf. Teste' },
    });
    expect(() => inativarAlergia(i, id, 'x', ctx)).toThrow(ErroAlergia);
    expect(() => inativarAlergia(i, 'nao', 'x', ctx)).toThrow(ErroAlergia);
    expect(registrarAlergia(i, latex, ctx).alergiasLista).toHaveLength(2);
  });

  it('"sem alergias" só sem nenhuma ativa nem texto a revisar (R-AL2)', () => {
    expect(marcarSemAlergias({}, ctx)).toEqual({
      semAlergiasConhecidas: { em: ctx.momento, ...ctx.autoria },
    });
    expect(() => marcarSemAlergias({ alergias: 'Iodo' }, ctx)).toThrow(ErroAlergia);
    expect(() => marcarSemAlergias(registrarAlergia({}, latex, ctx), ctx)).toThrow(ErroAlergia);
  });

  it('revisar grava os itens do texto e marca revisado', () => {
    const m = revisarTextoAntigo(
      { alergias: 'Látex; Kiwi', semAlergiasConhecidas: { em: '', autor: '' } },
      [latex],
      ctx,
    );
    expect(m.alergiasLista).toEqual([expect.objectContaining({ doTextoAntigo: true })]);
    expect(m.alergiasRevisadas).toEqual({ em: ctx.momento, ...ctx.autoria });
    expect(m.semAlergiasConhecidas).toBeUndefined();
    // Sem itens: só marca revisado.
    expect(revisarTextoAntigo({ alergias: 'nada' }, [], ctx)).toEqual({
      alergiasLista: [],
      alergiasRevisadas: { em: ctx.momento, ...ctx.autoria },
    });
    expect(() => revisarTextoAntigo({}, [], ctx)).toThrow(ErroAlergia);
  });

  it('cada falha vira o erro das telas', () => {
    expect(erroDaAlergia(new ErroAlergia('alergia_nao_encontrada'))).toBeInstanceOf(
      ErroNaoEncontrado,
    );
    for (const f of ['alergia_ja_inativa', 'com_alergias', 'nada_a_revisar'] as const) {
      expect(erroDaAlergia(new ErroAlergia(f))).toBeInstanceOf(ErroConflito);
    }
    expect(
      (erroDaAlergia(new ErroAlergia('alergia_repetida')) as ErroConflito).detalhes?.id,
    ).toBeUndefined();
    const x = new Error('x');
    expect(erroDaAlergia(x)).toBe(x);
  });
});

describe('esquemas', () => {
  it('com código, o nome é o do catálogo; código desconhecido é recusado', () => {
    expect(
      esquemaAlergia.parse({
        substancia: { codigo: 'latex', nome: 'qualquer' },
        tipo: 'latex',
        gravidade: 'leve',
        origem: 'relatada',
      }).substancia,
    ).toEqual({ codigo: 'latex', nome: 'Látex' });
    expect(
      esquemaAlergia.parse({
        substancia: { nome: ' Kiwi ' },
        tipo: 'alimento',
        gravidade: 'leve',
        origem: 'relatada',
        reacao: '',
      }),
    ).toEqual({
      substancia: { nome: 'Kiwi' },
      tipo: 'alimento',
      gravidade: 'leve',
      origem: 'relatada',
    });
    const r = esquemaAlergia.safeParse({
      substancia: { codigo: 'xpto', nome: 'X' },
      tipo: 'x',
      gravidade: '',
      origem: '',
    });
    expect(r.success).toBe(false);
    expect(esquemaRevisaoAlergias.safeParse({ itens: [] }).success).toBe(true);
  });
});

describe('união — listas de alergias', () => {
  const base = (p: Partial<Paciente>): Paciente =>
    ({
      id: 'x',
      nome: 'A B',
      dataNascimento: '1990-01-01',
      sexo: 'feminino',
      telefone: '',
      convenio: { tipo: 'particular' },
      ativo: true,
      criadoEm: '',
      atualizadoEm: '',
      versao: 1,
      ...p,
    }) as Paciente;

  it('a mesma substância ativa fica uma só, a mais grave; "sem alergias" só sem nenhuma', () => {
    const manter = base({
      id: 'a',
      alergiasLista: [
        alergia({ substancia: { codigo: 'latex', nome: 'Látex' }, gravidade: 'leve' }),
      ],
      alergiasRevisadas: { em: 'r', autor: 'x' },
    });
    const outro = base({
      id: 'b',
      alergiasLista: [
        alergia({ id: 'b1', substancia: { codigo: 'latex', nome: 'Látex' }, gravidade: 'grave' }),
        alergia({ id: 'b2', substancia: { nome: 'Kiwi' } }),
      ],
    });
    const { mudancas } = camposUnidos(manter, outro);
    expect(mudancas.alergiasLista?.map((a) => [a.substancia.nome, a.gravidade])).toEqual([
      ['Látex', 'grave'],
      ['Kiwi', 'moderada'],
    ]);
    expect(mudancas.alergiasRevisadas).toEqual({ em: 'r', autor: 'x' });
    const sem = camposUnidos(
      base({ semAlergiasConhecidas: { em: 's', autor: 'x' } }),
      base({ id: 'c', alergias: 'Iodo' }),
    );
    expect(sem.mudancas).toMatchObject({
      alergiasLista: undefined,
      semAlergiasConhecidas: { em: 's' },
      alergiasRevisadas: undefined,
    });
  });
});
