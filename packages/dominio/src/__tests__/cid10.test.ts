/**
 * Fase 35 (BL-23, D40, R-CID1) — Tabela CID-10 do DATASUS, busca, diagnóstico, esquemas e erros.
 */
import { CID10_EMBUTIDA } from '../dados/cid10';
import { ErroValidacao } from '../erros';
import { esquemaDiagnostico } from '../schemas/cid10';
import { esquemaAlta } from '../schemas/internacao';
import { esquemaDesfecho, esquemaPedirLeito } from '../schemas/emergencia';
import {
  buscarCid,
  capituloDoCodigo,
  entradaDoDiagnostico,
  ErroDiagnostico,
  normalizarCodigoCid,
  resolverDiagnostico,
  resultadoCid,
  rotuloCid,
  tabelaDoCompacto,
  type FalhaDiagnostico,
} from '../utils/cid10';
import { compactarDatasus } from '../utils/cid10-datasus';
import { erroDoDiagnostico } from '../utils/cid10-erros';

const tabela = tabelaDoCompacto(CID10_EMBUTIDA);
const codigos = (termo: string, opcoes?: Parameters<typeof buscarCid>[2]) =>
  buscarCid(tabela, termo, opcoes).map((c) => c.codigo);

describe('tabela (BL-23.1)', () => {
  it('traz os capítulos, grupos e códigos do DATASUS, com as marcas', () => {
    expect(tabela.versao).toBe('DATASUS CID-10 2008');
    expect(tabela.capitulos).toHaveLength(22);
    expect(tabela.grupos).toHaveLength(275);
    expect(tabela.codigos).toHaveLength(14233);
    expect(tabela.codigos.filter((c) => c.escolhivel)).toHaveLength(12451);
    expect(tabela.porCodigo.get('J18.9')).toEqual({
      codigo: 'J18.9',
      descricao: 'Pneumonia não especificada',
      categoria: 'J18',
      capitulo: 10,
      escolhivel: true,
    });
    expect(tabela.porCodigo.get('J18')!.escolhivel).toBe(false);
    expect(tabela.porCodigo.get('A33')!.escolhivel).toBe(true); // categoria sem subdivisão
    expect(tabela.porCodigo.get('A34')!.sexo).toBe('F');
    expect(tabela.porCodigo.get('C60.0')!.sexo).toBe('M');
    expect(tabela.porCodigo.get('D63.0')!.asterisco).toBe(true);
    expect(capituloDoCodigo(tabela.capitulos, 'Z99')).toBe(21);
    expect(capituloDoCodigo(tabela.capitulos, '999')).toBe(0);
  });

  it('normaliza o código e monta o rótulo e o resultado', () => {
    expect(normalizarCodigoCid(' j189 ')).toBe('J18.9');
    expect(normalizarCodigoCid('J18.9')).toBe('J18.9');
    expect(normalizarCodigoCid('a33')).toBe('A33');
    expect(normalizarCodigoCid('S72X')).toBe('S72.X');
    expect(normalizarCodigoCid('pneumonia')).toBeUndefined();
    expect(normalizarCodigoCid('J1')).toBeUndefined();
    expect(rotuloCid({ codigo: 'J18.9', descricao: 'Pneumonia não especificada' })).toBe(
      'J18.9 — Pneumonia não especificada',
    );
    expect(resultadoCid(tabela.porCodigo.get('A34')!)).toEqual({
      codigo: 'A34',
      descricao: 'Tétano obstétrico',
      escolhivel: true,
      sexo: 'F',
    });
    expect(resultadoCid(tabela.porCodigo.get('D63.0')!)).toMatchObject({ asterisco: true });
  });
});

describe('leitura dos CSV do DATASUS', () => {
  it('compactarDatasus lê os CSV do DATASUS (categoria com e sem subdivisão, marcas)', () => {
    const t = compactarDatasus('teste', {
      capitulos: 'NUMCAP;CATINIC;CATFIM;DESCRICAO;\n1;A00;B99;Capítulo I - Algumas doenças;\n',
      grupos: 'CATINIC;CATFIM;DESCRICAO;\nA00;A09;Intestinais;\n',
      categorias: 'CAT;CLASSIF;DESCRICAO;\nA00;;Cólera;\nA34;;Tétano obstétrico;\n',
      subcategorias:
        'SUBCAT;CLASSIF;RESTRSEXO;CAUSAOBITO;DESCRICAO;\r\nA000;;;;Cólera clássica;\r\nA34;;F;;Tétano obstétrico;\r\n',
    });
    expect(t).toEqual({
      versao: 'teste',
      capitulos: [[1, 'A00', 'B99', 'Algumas doenças']],
      grupos: [['A00', 'A09', 'Intestinais']],
      codigos: [
        ['A00', 'Cólera', 'c'],
        ['A00.0', 'Cólera clássica'],
        ['A34', 'Tétano obstétrico', 'F'],
      ],
    });
    expect(() =>
      compactarDatasus('x', {
        capitulos: 'H\n',
        grupos: 'H\n',
        categorias: 'H\n',
        subcategorias: 'H\nZ999;;;;Órfã;\n',
      }),
    ).toThrow(/sem categoria/);
  });
});

describe('busca (BL-23.2)', () => {
  it('"pneumo" acha J18.x; a descrição mais geral vem antes', () => {
    const r = codigos('pneumo');
    expect(r).toHaveLength(20);
    expect(r).toContain('J18.9');
    expect(r.filter((c) => c.startsWith('J18')).length).toBeGreaterThan(0);
    expect(codigos('pneumonia nao especificada')[0]).toBe('J18.9');
  });

  it('por código: exato primeiro, depois o prefixo; com ou sem ponto', () => {
    expect(codigos('J18')).toEqual(['J18.0', 'J18.1', 'J18.2', 'J18.8', 'J18.9']);
    expect(codigos('j189')).toEqual(['J18.9']);
    expect(codigos('J18.9')).toEqual(['J18.9']);
    expect(codigos('J18', { todos: true })[0]).toBe('J18');
    expect(codigos('A33')[0]).toBe('A33');
  });

  it('sem acento, todas as palavras, limite e termo vazio', () => {
    expect(codigos('colera')[0]).toBe('A00.9');
    expect(codigos('colera')).toEqual(expect.arrayContaining(['A00.0', 'A00.1', 'Z23.0']));
    expect(codigos('CÓLERA el tor')).toEqual(['A00.1']);
    expect(codigos('diabetes', { limite: 3 })).toHaveLength(3);
    expect(codigos('   ')).toEqual([]);
    expect(codigos('xyzw')).toEqual([]);
  });

  it('responde em menos de 200 ms (35.T.1)', () => {
    const inicio = performance.now();
    for (const t of ['pneumo', 'infarto', 'diabetes mellitus', 'fratura', 'J18', 'dor']) codigos(t);
    expect((performance.now() - inicio) / 6).toBeLessThan(200);
  });
});

describe('diagnóstico (R-CID1)', () => {
  const falha = (f: () => unknown): [FalhaDiagnostico, string] | undefined => {
    try {
      f();
    } catch (e) {
      if (e instanceof ErroDiagnostico) return [e.falha, e.campo];
      throw e;
    }
    return undefined;
  };

  it('resolve com a descrição da tabela; sem principal, nada (ou obrigatório)', () => {
    expect(
      resolverDiagnostico({ principal: 'j189', secundarios: ['E11.9'] }, tabela, {
        sexo: 'masculino',
      }),
    ).toEqual({
      principal: { codigo: 'J18.9', descricao: 'Pneumonia não especificada' },
      secundarios: [
        {
          codigo: 'E11.9',
          descricao: 'Diabetes mellitus não-insulino-dependente - sem complicações',
        },
      ],
    });
    expect(resolverDiagnostico(undefined, tabela)).toBeUndefined();
    expect(resolverDiagnostico({ secundarios: [] }, tabela)).toBeUndefined();
    expect(falha(() => resolverDiagnostico({}, tabela, { exigir: true }))).toEqual([
      'cid_obrigatorio',
      'diagnostico.principal',
    ]);
  });

  it('recusa o que não existe, a categoria com subcategorias, o asterisco principal e o sexo errado', () => {
    expect(falha(() => resolverDiagnostico({ principal: 'A00.5' }, tabela))).toEqual([
      'cid_nao_encontrado',
      'diagnostico.principal',
    ]);
    expect(falha(() => resolverDiagnostico({ principal: 'J18' }, tabela))![0]).toBe(
      'cid_nao_escolhivel',
    );
    expect(falha(() => resolverDiagnostico({ principal: 'D63.0' }, tabela))![0]).toBe(
      'cid_asterisco',
    );
    // Como secundário, o asterisco vale.
    expect(
      resolverDiagnostico({ principal: 'C18.9', secundarios: ['D63.0'] }, tabela)!.secundarios,
    ).toHaveLength(1);
    expect(
      falha(() =>
        resolverDiagnostico({ principal: 'J18.9', secundarios: ['E11.9', 'A34'] }, tabela, {
          sexo: 'masculino',
        }),
      ),
    ).toEqual(['cid_sexo', 'diagnostico.secundarios.1']);
    expect(
      falha(() => resolverDiagnostico({ principal: 'C60.0' }, tabela, { sexo: 'feminino' }))![0],
    ).toBe('cid_sexo');
    // Sexo "outro" ou não informado: sem conferência.
    expect(
      resolverDiagnostico({ principal: 'A34' }, tabela, { sexo: 'outro' })!.principal.codigo,
    ).toBe('A34');
    expect(resolverDiagnostico({ principal: 'A34' }, tabela)!.principal.codigo).toBe('A34');
  });

  it('a entrada de volta, para preencher o formulário', () => {
    expect(
      entradaDoDiagnostico({
        principal: { codigo: 'J18.9', descricao: 'x' },
        secundarios: [{ codigo: 'E11.9', descricao: 'y' }],
      }),
    ).toEqual({ principal: 'J18.9', secundarios: ['E11.9'] });
    expect(entradaDoDiagnostico()).toEqual({});
  });

  it('cada falha vira o erro do campo (E-01)', () => {
    const casos: [ErroDiagnostico, RegExp][] = [
      [new ErroDiagnostico('cid_obrigatorio', 'diagnostico.principal'), /Informe o CID principal/],
      [new ErroDiagnostico('cid_nao_encontrado', 'diagnostico.principal'), /não encontrado/],
      [new ErroDiagnostico('cid_nao_escolhivel', 'diagnostico.principal'), /subcategorias/],
      [new ErroDiagnostico('cid_asterisco', 'diagnostico.principal'), /asterisco/],
      [new ErroDiagnostico('cid_sexo', 'diagnostico.secundarios.0', 'M'), /sexo masculino/],
      [new ErroDiagnostico('cid_sexo', 'diagnostico.principal'), /sexo feminino/],
    ];
    for (const [erro, msg] of casos) {
      const r = erroDoDiagnostico(erro) as ErroValidacao;
      expect(r).toBeInstanceOf(ErroValidacao);
      expect(r.campos[erro.campo]).toMatch(msg);
    }
    const outro = new Error('x');
    expect(erroDoDiagnostico(outro)).toBe(outro);
  });
});

describe('esquemas', () => {
  it('normaliza, recusa formato, repetição, secundário sem principal e mais de 5 (e dá o mesmo resultado de novo)', () => {
    const d = esquemaDiagnostico.parse({ principal: 'j189', secundarios: ['e119', ''] });
    expect(d).toEqual({ principal: 'J18.9', secundarios: ['E11.9'] });
    expect(esquemaDiagnostico.parse(d)).toEqual(d);
    expect(esquemaDiagnostico.parse({ principal: '' })).toEqual({ secundarios: [] });
    const caminhos = (v: unknown) =>
      esquemaDiagnostico.safeParse(v).error?.issues.map((i) => i.path.join('.'));
    expect(caminhos({ principal: 'pneumonia' })).toEqual(['principal']);
    expect(caminhos({ principal: 'J18.9', secundarios: ['J189'] })).toEqual(['secundarios.0']);
    expect(caminhos({ secundarios: ['J18.9'] })).toEqual(['principal']);
    expect(
      caminhos({
        principal: 'A00.0',
        secundarios: ['A00.1', 'A00.9', 'A01.0', 'A01.1', 'A01.2', 'A01.3'],
      }),
    ).toEqual(['secundarios']);
  });

  it('R-CID1: obrigatório na alta, na transferência e no pedido de leito; opcional na alta da emergência', () => {
    const agora = new Date(Date.now() - 60_000).toISOString();
    const erroCid = (r: { error?: { issues: { path: PropertyKey[] }[] } }) =>
      r.error?.issues.some((i) => i.path.join('.') === 'diagnostico.principal') ?? false;
    expect(erroCid(esquemaAlta.safeParse({ tipo: 'melhorada', em: agora }))).toBe(true);
    expect(
      erroCid(
        esquemaAlta.safeParse({ tipo: 'obito', em: agora, diagnostico: { principal: 'J18.9' } }),
      ),
    ).toBe(false);
    expect(
      erroCid(
        esquemaDesfecho.safeParse({ tipo: 'transferencia', em: agora, hospitalDestino: 'HC' }),
      ),
    ).toBe(true);
    expect(erroCid(esquemaDesfecho.safeParse({ tipo: 'alta', em: agora }))).toBe(false);
    expect(
      erroCid(
        esquemaPedirLeito.safeParse({ setorDesejado: 'uti', precaucao: 'padrao', motivo: 'Sepse' }),
      ),
    ).toBe(true);
    // Mesmo com outro campo errado, o CID também aparece.
    expect(
      erroCid(
        esquemaPedirLeito.safeParse({ setorDesejado: 'uti', precaucao: 'padrao', motivo: '' }),
      ),
    ).toBe(true);
  });
});
