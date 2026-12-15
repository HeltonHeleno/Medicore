/**
 * Fase 47 (BL-16, D50) — CSV: leitura (`;`/`,`, aspas, BOM, CRLF), modelos, pré-visualização por
 * linha (esquemas do formulário, A20, repetidos no arquivo), limite de linhas e exportação.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { IMPORTACAO_MAX_LINHAS } from '../config/limites';
import { COLUNAS_MEDICO, COLUNAS_PACIENTE, colunaDoCampo, modeloCsv } from '../importacao/colunas';
import { decodificarArquivo, escreverCsv, lerCsv, separadorDe } from '../importacao/csv';
import { consultasEmCsv, medicosEmCsv, pacientesEmCsv } from '../importacao/exportar';
import { relatorioImportacao } from '../importacao/relatorio';
import {
  dataDoCsv,
  janelasDoCsv,
  previaImportacao,
  resultadoImportacao,
  semDados,
  type ContextoImportacao,
} from '../importacao/previa';
import type { ConsultaDetalhada, Medico, Operadora, Paciente } from '../types';

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-09T12:40:00.000Z'));
});
afterAll(() => vi.useRealTimers());

/** CPF válido a partir de 9 dígitos (calcula os verificadores). */
export function cpfDe(n: number): string {
  const base = String(n).padStart(9, '0').slice(0, 9).split('').map(Number);
  const dv = (ds: number[]) => {
    const s = ds.reduce((acc, d, i) => acc + d * (ds.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  return [...base, d1, d2].join('');
}

const VAZIO: ContextoImportacao = { pacientes: [], medicos: [], operadoras: [] };
const CAB_P = COLUNAS_PACIENTE.map((c) => c.rotulo);

/** Uma linha de paciente válida (por chave), com o resto em branco. */
const linhaP = (extra: Record<string, string> = {}) => {
  const v: Record<string, string> = {
    nome: 'Joana Teste Lima',
    cpf: '529.982.247-25',
    dataNascimento: '15/03/1985',
    sexo: 'Feminino',
    telefone: '(11) 91234-5678',
    consentimentoLgpd: 'Sim',
    ...extra,
  };
  return COLUNAS_PACIENTE.map((c) => v[c.chave] ?? '');
};

const csv = (linhas: string[][], sep = ';') =>
  linhas
    .map((l) => l.map((x) => (/[;,"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(sep))
    .join('\r\n');

describe('lerCsv', () => {
  it('lê ponto e vírgula, aspas, aspas dobradas, quebra de linha dentro de aspas e BOM', () => {
    const texto = '﻿a;b;c\r\n1;"x;y";"diz ""oi"""\r\n2;"linha\nnova";\r\n';
    expect(lerCsv(texto)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x;y', 'diz "oi"'],
      ['2', 'linha\nnova', ''],
    ]);
  });

  it('detecta a vírgula pelo cabeçalho e aceita \\n e \\r', () => {
    expect(separadorDe('a,b,c\n1;2')).toBe(',');
    expect(separadorDe('"a,b";c;d')).toBe(';');
    expect(lerCsv('a,b\n1,"2,5"\r3,4')).toEqual([
      ['a', 'b'],
      ['1', '2,5'],
      ['3', '4'],
    ]);
  });

  it('linha vazia vira [] e o arquivo sem quebra no fim fecha a última linha', () => {
    expect(lerCsv('a;b\n\n1;2')).toEqual([['a', 'b'], [], ['1', '2']]);
  });

  it('escreve com BOM, ponto e vírgula, CRLF e protege fórmulas', () => {
    expect(escreverCsv([['a;b', '=1+1', 'ok']])).toBe('﻿"a;b";\'=1+1;ok\r\n');
  });

  it('decodifica UTF-8 e, se não for, Windows-1252 (o CSV do Excel)', () => {
    expect(decodificarArquivo(new TextEncoder().encode('São Paulo'))).toBe('São Paulo');
    expect(decodificarArquivo(new Uint8Array([0x53, 0xe3, 0x6f]))).toBe('São');
  });
});

describe('modelos (BL-16.1)', () => {
  it('o modelo de pacientes tem o cabeçalho e um exemplo que passa na pré-visualização', () => {
    const m = modeloCsv('pacientes');
    expect(m.nome).toBe('modelo-pacientes.csv');
    const texto = new TextDecoder('utf-8', { ignoreBOM: true }).decode(m.conteudo);
    expect(texto.startsWith('﻿Nome;Nome social;CPF;')).toBe(true);
    const p = previaImportacao('pacientes', texto, VAZIO);
    expect(p).toMatchObject({ total: 1, validas: 1, invalidas: 0, colunasIgnoradas: [] });
  });

  it('o modelo de médicos também passa, com os dias da semana', () => {
    const texto = new TextDecoder().decode(modeloCsv('medicos').conteudo);
    const p = previaImportacao('medicos', texto, VAZIO);
    expect(p.validas).toBe(1);
    expect(p.tipo === 'medicos' && p.validos[0]!.dados.disponibilidade.semana[1]).toEqual([
      { inicio: '08:00', fim: '12:00' },
      { inicio: '14:00', fim: '18:00' },
    ]);
  });

  it('o erro de um campo volta para a coluna do modelo', () => {
    expect(colunaDoCampo('pacientes', 'endereco.cep')).toBe('CEP');
    expect(colunaDoCampo('pacientes', 'responsavel')).toBe('Responsável');
    expect(colunaDoCampo('medicos', 'disponibilidade.semana.1.0.fim')).toBe('Segunda');
    expect(colunaDoCampo('medicos', 'disponibilidade.semana')).toBeUndefined();
  });
});

describe('pré-visualização de pacientes (BL-16.2, D50)', () => {
  it('aceita o cabeçalho com outro nome (sem acento, com _) e avisa as colunas a mais', () => {
    const cab = CAB_P.map((c) => c.toUpperCase().replace(/ /g, '_'));
    const p = previaImportacao(
      'pacientes',
      csv([
        [...cab, 'Extra'],
        [...linhaP(), 'x'],
      ]),
      VAZIO,
    );
    expect(p.validas).toBe(1);
    expect(p.colunasIgnoradas).toEqual(['Extra']);
  });

  it('recusa o arquivo sem colunas obrigatórias, vazio ou só com cabeçalho', () => {
    expect(previaImportacao('pacientes', 'Nome;CPF\nAna;1', VAZIO).problemaArquivo).toMatch(
      /Faltam as colunas Data de nascimento, Sexo, Consentimento LGPD/,
    );
    expect(previaImportacao('pacientes', '\n\n', VAZIO).problemaArquivo).toBe(
      'O arquivo está vazio.',
    );
    expect(previaImportacao('pacientes', csv([CAB_P]), VAZIO).problemaArquivo).toMatch(
      /só tem o cabeçalho/,
    );
  });

  it('valida cada linha com o esquema do formulário, um erro por coluna', () => {
    const p = previaImportacao(
      'pacientes',
      csv([
        CAB_P,
        linhaP(),
        linhaP({ cpf: '111.111.111-11', email: 'x@', sexo: 'Z', consentimentoLgpd: 'não' }),
        linhaP({ cpf: '', nome: 'Sem Documento Algum' }),
        linhaP({ cpf: '', tipoDocumento: 'CNS', numeroDocumento: '' }),
        linhaP({ dataNascimento: '15/03/2015', cpf: cpfDe(1) }),
      ]),
      VAZIO,
    );
    expect(p).toMatchObject({ total: 5, validas: 1, invalidas: 4 });
    const [, l3, l4, l5, l6] = p.linhas;
    expect(l3!.linha).toBe(3);
    expect(l3!.erros.map((e) => e.coluna)).toEqual(
      expect.arrayContaining(['Sexo', 'CPF', 'E-mail', 'Consentimento LGPD']),
    );
    expect(l4!.erros).toEqual([
      { coluna: 'CPF', mensagem: 'Informe o CPF ou outro documento (CNS, passaporte ou RNE).' },
    ]);
    expect(l5!.erros[0]!.coluna).toBe('Número do documento');
    // Menor de idade sem responsável (R-P5).
    expect(l6!.erros[0]!.coluna).toBe('Responsável');
  });

  it('aceita outro documento, data ISO, sexo abreviado e endereço completo', () => {
    const p = previaImportacao(
      'pacientes',
      csv([
        CAB_P,
        linhaP({
          cpf: '',
          tipoDocumento: 'Passaporte',
          numeroDocumento: 'AB123456',
          paisEmissor: 'Portugal',
          dataNascimento: '1990-01-02',
          sexo: 'm',
          cep: '01001-000',
          logradouro: 'Rua de Teste',
          numero: '10',
          bairro: 'Centro',
          cidade: 'São Paulo',
          uf: 'sp',
        }),
      ]),
      VAZIO,
    );
    expect(p.linhas[0]!.erros).toEqual([]);
    const d = p.tipo === 'pacientes' ? p.validos[0]!.dados : undefined;
    expect(d).toMatchObject({
      documento: { tipo: 'passaporte', numero: 'AB123456', paisEmissor: 'Portugal' },
      dataNascimento: '1990-01-02',
      sexo: 'masculino',
      endereco: { cep: '01001000', uf: 'SP' },
    });
  });

  it('A20: documento já cadastrado é erro; nome parecido com a mesma data é aviso', () => {
    const ctx: ContextoImportacao = {
      ...VAZIO,
      pacientes: [
        {
          id: 'a',
          nome: 'Outra Pessoa',
          cpf: '52998224725',
          dataNascimento: '1970-01-01',
          ativo: true,
        },
        { id: 'b', nome: 'Carla Souza Mendes', dataNascimento: '1980-05-05', ativo: true },
      ],
    };
    const p = previaImportacao(
      'pacientes',
      csv([
        CAB_P,
        linhaP(),
        linhaP({ nome: 'Carla Sousa Mendes', cpf: cpfDe(2), dataNascimento: '05/05/1980' }),
      ]),
      ctx,
    );
    expect(p.linhas[0]!.erros[0]!.mensagem).toBe(
      'Já existe um cadastro com este documento (Outra Pessoa).',
    );
    expect(p.linhas[1]).toMatchObject({ valida: true });
    expect(p.linhas[1]!.avisos[0]!.mensagem).toMatch(/mesmo paciente que Carla Souza Mendes/);
  });

  it('repetidos dentro do arquivo: o documento é erro; a pessoa parecida, aviso', () => {
    const p = previaImportacao(
      'pacientes',
      csv([
        CAB_P,
        linhaP(),
        linhaP({ nome: 'Joana Teste Lima' }),
        linhaP({ nome: 'Joana Testi Lima', cpf: cpfDe(3) }),
      ]),
      VAZIO,
    );
    expect(p.linhas[1]!.erros[0]!.mensagem).toBe('O documento repete o da linha 2.');
    expect(p.linhas[2]!.valida).toBe(true);
    expect(p.linhas[2]!.avisos[0]!.mensagem).toMatch(/mesmo paciente da linha 2/);
  });

  it('convênio: operadora e plano pelo nome; sem cadastro fica a revisar (aviso)', () => {
    const operadoras = [
      {
        id: 'op1',
        nome: 'Saúde Exemplo',
        registroAns: '999901',
        ativa: true,
        planos: [
          { id: 'pl1', nome: 'Básico', ativo: true, exigemAutorizacao: [] },
          { id: 'pl2', nome: 'Executivo', ativo: true, exigemAutorizacao: [] },
        ],
      },
    ] as unknown as Operadora[];
    const conv = { convenio: 'saude exemplo', carteirinha: '12345' };
    const p = previaImportacao(
      'pacientes',
      csv([
        CAB_P,
        linhaP({ ...conv, plano: 'executivo' }),
        linhaP({ ...conv, cpf: cpfDe(4) }),
        linhaP({ ...conv, plano: 'Ouro', cpf: cpfDe(5) }),
        linhaP({ convenio: 'Outra Operadora', carteirinha: '999', cpf: cpfDe(6) }),
      ]),
      { ...VAZIO, operadoras },
    );
    const d = p.tipo === 'pacientes' ? p.validos[0]!.dados.convenio : undefined;
    expect(d).toMatchObject({ nome: 'Saúde Exemplo', operadoraId: 'op1', planoId: 'pl2' });
    expect(p.linhas[1]!.erros[0]!.mensagem).toMatch(/Informe o plano/);
    expect(p.linhas[2]!.erros[0]!.mensagem).toMatch(/Plano não encontrado/);
    expect(p.linhas[3]).toMatchObject({ valida: true });
    expect(p.linhas[3]!.avisos[0]!.mensagem).toMatch(/a revisar/);
  });

  it(`aceita ${IMPORTACAO_MAX_LINHAS} linhas com vírgula e recusa uma a mais`, () => {
    const linhas = Array.from({ length: IMPORTACAO_MAX_LINHAS }, (_, i) =>
      linhaP({
        nome: `Pessoa Número ${i}`,
        cpf: cpfDe(100_000 + i),
        dataNascimento: `${(i % 28) + 1}/${(Math.floor(i / 28) % 12) + 1}/${1940 + (i % 60)}`,
      }),
    );
    const t0 = Date.now();
    const p = previaImportacao('pacientes', `﻿${csv([CAB_P, ...linhas], ',')}`, VAZIO);
    expect(p).toMatchObject({ total: IMPORTACAO_MAX_LINHAS, validas: IMPORTACAO_MAX_LINHAS });
    expect(Date.now() - t0).toBeLessThan(15_000);
    const demais = previaImportacao(
      'pacientes',
      csv([CAB_P, ...linhas, linhaP({ cpf: cpfDe(9) })]),
      VAZIO,
    );
    expect(demais.problemaArquivo).toMatch(/5\.001 linhas; o limite é 5\.000/);
  }, 30_000);

  it('semDados tira os dados; o resultado marca as falhas da gravação', () => {
    const p = previaImportacao('pacientes', csv([CAB_P, linhaP()]), VAZIO);
    const publica = semDados(p);
    expect('validos' in publica).toBe(false);
    const r = resultadoImportacao(publica, new Map([[2, { mensagem: 'CPF já cadastrado' }]]));
    expect(r).toMatchObject({ validas: 0, invalidas: 1, importadas: 0 });
    expect(r.linhas[0]!.erros).toEqual([{ mensagem: 'CPF já cadastrado' }]);
  });

  it('o relatório traz cada linha com a situação, os erros e os avisos', () => {
    const p = semDados(
      previaImportacao('pacientes', csv([CAB_P, linhaP(), linhaP({ sexo: '?' })]), VAZIO),
    );
    const dec = (a: { conteudo: Uint8Array }) =>
      new TextDecoder('utf-8', { ignoreBOM: true }).decode(a.conteudo);
    const antes = relatorioImportacao(p, '2026-11-09');
    expect(antes.nome).toBe('importacao-pacientes-2026-11-09.csv');
    expect(dec(antes)).toContain('2;Joana Teste Lima;Válida;;\r\n');
    expect(dec(antes)).toContain('3;Joana Teste Lima;Com erro;Sexo: Use Feminino');
    const depois = relatorioImportacao(resultadoImportacao(p, new Map()), '2026-11-09');
    expect(dec(depois)).toContain('2;Joana Teste Lima;Importada;');
    expect(dec(depois)).toContain('3;Joana Teste Lima;Não importada;');
    const ruim = previaImportacao('pacientes', '', VAZIO);
    expect(dec(relatorioImportacao(semDados(ruim)))).toContain(';;Com erro;O arquivo está vazio.');
  });
});

describe('pré-visualização de médicos', () => {
  const CAB_M = COLUNAS_MEDICO.map((c) => c.rotulo);
  const linhaM = (extra: Record<string, string> = {}) => {
    const v: Record<string, string> = {
      nome: 'Pedro Teste Alves',
      tratamento: 'Dr',
      crm: '654321',
      ufCrm: 'rj',
      departamento: 'clinica geral',
      telefone: '(21) 3456-7890',
      email: 'Pedro@Exemplo.com.br',
      duracao: '20',
      segunda: '8:00 - 12:00',
      ...extra,
    };
    return COLUNAS_MEDICO.map((c) => v[c.chave] ?? '');
  };

  it('converte tratamento, departamento, UF e horários; confere CRM e e-mail', () => {
    const ctx: ContextoImportacao = {
      ...VAZIO,
      medicos: [{ id: 'm', crm: { numero: '111111', uf: 'SP' }, email: 'ja@exemplo.com.br' }],
    } as ContextoImportacao;
    const p = previaImportacao(
      'medicos',
      csv([
        CAB_M,
        linhaM(),
        linhaM({ email: 'outro@exemplo.com.br' }),
        linhaM({ crm: '111111', ufCrm: 'SP', email: 'ja@exemplo.com.br' }),
        linhaM({ crm: '2', tratamento: 'Prof.', departamento: 'Dermatologia', duracao: '25' }),
        linhaM({ crm: '777777', email: 'z@exemplo.com.br', segunda: '8h às 12h' }),
        linhaM({ crm: '888888', email: 'y@exemplo.com.br', segunda: '' }),
      ]),
      ctx,
    );
    expect(p.linhas.map((l) => l.valida)).toEqual([true, false, false, false, false, false]);
    const d = p.tipo === 'medicos' ? p.validos[0]!.dados : undefined;
    expect(d).toMatchObject({
      tratamento: 'Dr.',
      crm: { numero: '654321', uf: 'RJ' },
      departamentoId: 'clinica-geral',
      email: 'pedro@exemplo.com.br',
    });
    expect(p.linhas[1]!.erros[0]!.mensagem).toBe('O CRM repete o da linha 2.');
    expect(p.linhas[2]!.erros.map((e) => e.mensagem)).toEqual([
      'Já existe um médico com este CRM.',
      'Já existe um médico com este e-mail.',
    ]);
    expect(p.linhas[3]!.erros.map((e) => e.coluna)).toEqual(
      expect.arrayContaining(['Tratamento', 'Departamento', 'Duração da consulta (min)', 'CRM']),
    );
    expect(p.linhas[4]!.erros[0]).toMatchObject({ coluna: 'Segunda' });
    // Sem nenhum dia: o erro é da disponibilidade (sem coluna própria).
    expect(p.linhas[5]!.erros[0]!.coluna).toBe('Dias e horários');
  });

  it('janelasDoCsv e dataDoCsv', () => {
    expect(janelasDoCsv('08:00-12:00 | 14:00 - 18:00')).toHaveLength(2);
    expect(janelasDoCsv('')).toEqual([]);
    expect(janelasDoCsv('manhã')).toBeNull();
    expect(dataDoCsv('1/2/2000')).toBe('2000-02-01');
    expect(dataDoCsv('ontem')).toBe('ontem');
  });
});

describe('exportação (BL-16.3)', () => {
  const texto = (a: { conteudo: Uint8Array }) =>
    new TextDecoder('utf-8', { ignoreBOM: true }).decode(a.conteudo);
  const paciente = {
    id: 'p',
    nome: 'Lia Teste Prado',
    cpf: '52998224725',
    dataNascimento: '1985-03-15',
    sexo: 'feminino',
    telefone: '11912345678',
    convenio: { tipo: 'particular' },
    ativo: true,
  } as unknown as Paciente;

  it('pacientes: CPF oculto, salvo para quem pode ver (BL-03)', () => {
    const oculto = texto(pacientesEmCsv([paciente], { verCpf: false, hoje: '2026-11-09' }));
    expect(oculto).toContain('Lia Teste Prado;;***.982.247-**;15/03/1985;Feminino;(11) 91234-5678');
    expect(oculto.startsWith('﻿Nome;Nome social;Documento')).toBe(true);
    const completo = pacientesEmCsv([paciente], { verCpf: true, hoje: '2026-11-09' });
    expect(completo.nome).toBe('pacientes-2026-11-09.csv');
    expect(texto(completo)).toContain(';529.982.247-25;');
  });

  it('médicos: as colunas do modelo (a lista exportada pode voltar pela importação)', () => {
    const medico = {
      nome: 'Rui Teste Costa',
      tratamento: 'Dr.',
      crm: { numero: '1234', uf: 'SP' },
      departamentoId: 'cardiologia',
      telefone: '1134567890',
      email: 'rui@exemplo.com.br',
      disponibilidade: {
        duracaoPadraoMin: 30,
        semana: [[], [{ inicio: '08:00', fim: '12:00' }], [], [], [], [], []],
      },
      ativo: true,
    } as unknown as Medico;
    const t1 = texto(medicosEmCsv([medico], '2026-11-09'));
    const p = previaImportacao('medicos', t1, VAZIO);
    expect(p).toMatchObject({ validas: 1, colunasIgnoradas: ['Situação'] });
  });

  it('consultas: data e horas no fuso do hospital', () => {
    const c = {
      inicio: '2026-11-16T14:00:00.000Z',
      fim: '2026-11-16T14:30:00.000Z',
      pacienteNome: 'Lia',
      medicoNome: 'Dr. Rui',
      departamentoNome: 'Cardiologia',
      tipo: 'retorno',
      status: 'agendada',
    } as unknown as ConsultaDetalhada;
    expect(texto(consultasEmCsv([c], '2026-11-09'))).toContain(
      '16/11/2026;11:00;11:30;Lia;Dr. Rui;Cardiologia;Retorno;;Agendada;Não;Não',
    );
  });
});
