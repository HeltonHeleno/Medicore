/** Fase 45 (BL-14, D48) — TUSS, sugestão de vínculo, carteirinha e autorização. */
import { TUSS_AMOSTRA } from '../dados/tuss-amostra';
import { esquemaAgendamento } from '../schemas/consulta';
import { esquemaOperadora, esquemaPadroes, esquemaPlano } from '../schemas/convenio';
import type { Convenio, Operadora } from '../types';
import {
  aguardandoAutorizacao,
  autorizacaoExigida,
  carteirinhaVencida,
  conferirConvenio,
  convenioARevisar,
  lerCodigos,
  normalizarRegistroAns,
  PADROES_INICIAIS,
  procedimentoDoAgendamento,
  sugerirOperadora,
} from '../utils/convenios';
import { buscarTuss, codigoTussValido, lerCsvTuss, montarTabelaTuss } from '../utils/tuss';

const op = (extra: Partial<Operadora> = {}): Operadora => ({
  id: 'op-vida',
  versao: 1,
  criadoEm: '2026-11-01T12:00:00.000Z',
  atualizadoEm: '2026-11-01T12:00:00.000Z',
  nome: 'Vida Plena Saúde',
  registroAns: '999901',
  ativa: true,
  planos: [
    { id: 'pl-basico', nome: 'Básico', ativo: true, exigemAutorizacao: ['10101039'] },
    { id: 'pl-antigo', nome: 'Antigo', ativo: false, exigemAutorizacao: [] },
  ],
  ...extra,
});
const conv = (extra: Partial<Extract<Convenio, { tipo: 'convenio' }>> = {}): Convenio => ({
  tipo: 'convenio',
  nome: 'Vida Plena Saúde',
  carteirinha: '123456',
  operadoraId: 'op-vida',
  planoId: 'pl-basico',
  ...extra,
});

describe('TUSS (BL-14.3)', () => {
  const tabela = montarTabelaTuss('amostra', 'amostra', TUSS_AMOSTRA);

  it('busca por código (o exato primeiro) e por palavras sem acento', () => {
    expect(buscarTuss(tabela, '10101012').map((c) => c.codigo)).toEqual(['10101012']);
    expect(buscarTuss(tabela, '1010101').map((c) => c.codigo)).toEqual(['10101012']);
    expect(buscarTuss(tabela, '1.01.01').map((c) => c.codigo)).toEqual([
      '10101012',
      '10101020',
      '10101039',
    ]);
    expect(buscarTuss(tabela, 'consulta socorro').map((c) => c.codigo)).toEqual(['10101039']);
    expect(buscarTuss(tabela, 'CONSULTORIO')[0]?.codigo).toBe('10101012');
    expect(buscarTuss(tabela, 'visita')[0]?.codigo).toBe('10102019');
    expect(buscarTuss(tabela, '  ')).toEqual([]);
    expect(buscarTuss(tabela, 'consulta', 2)).toHaveLength(2);
    expect(tabela.porCodigo.get('10101020')?.descricao).toBe('Consulta em domicílio');
    expect(codigoTussValido('1010101')).toBe(false);
  });

  it('lê o CSV oficial: cabeçalho, aspas, vírgula, código com pontos, repetido vale o último', () => {
    const r = lerCsvTuss(
      '﻿Código;Descrição\n10101012;"Consulta em consultório"\n1.01.01.02-0;Consulta em domicílio\n' +
        '20101015,Exame "básico"\n123;curto\n40301630;\n10101012;Consulta (revisada)\n\n',
    );
    expect(r.codigos).toEqual([
      { codigo: '10101012', descricao: 'Consulta (revisada)' },
      { codigo: '10101020', descricao: 'Consulta em domicílio' },
      { codigo: '20101015', descricao: 'Exame "básico"' },
    ]);
    expect(r.ignoradas).toBe(3);
  });
});

describe('convênio do paciente (BL-14.2, R-CV3)', () => {
  it('sugere a operadora ativa pelo nome do texto livre', () => {
    const lista = [op(), op({ id: 'op-x', nome: 'Saúde Sul', ativa: false })];
    expect(sugerirOperadora('vida plena', lista)?.id).toBe('op-vida');
    expect(sugerirOperadora('Vida Plena Saúde Empresarial', lista)?.id).toBe('op-vida');
    expect(sugerirOperadora('SAUDE SUL', lista)).toBeUndefined(); // desativada
    expect(sugerirOperadora('vi', lista)).toBeUndefined();
    expect(
      sugerirOperadora('Vida', [op({ id: 'a', nome: 'Vida Nova' }), op({ id: 'b', nome: 'Vida' })])
        ?.id,
    ).toBe('b');
  });

  it('a revisar, vencida e o plano', () => {
    expect(convenioARevisar({ tipo: 'convenio', nome: 'Vida', carteirinha: '1' })).toBe(true);
    expect(convenioARevisar(conv())).toBe(false);
    expect(convenioARevisar({ tipo: 'particular' })).toBe(false);
    expect(carteirinhaVencida(conv({ validade: '2026-11-30' }), '2026-12-01')).toBe(true);
    expect(carteirinhaVencida(conv({ validade: '2026-12-01' }), '2026-12-01')).toBe(false);
    expect(carteirinhaVencida(conv(), '2026-12-01')).toBe(false);
  });

  it('conferir: nome da operadora, inativa ou plano inativo só se não era o de antes', () => {
    const lista = [op(), op({ id: 'op-off', nome: 'Fechada', ativa: false })];
    expect(conferirConvenio(lista, conv({ nome: 'qualquer' }))).toEqual({
      convenio: {
        tipo: 'convenio',
        nome: 'Vida Plena Saúde',
        carteirinha: '123456',
        operadoraId: 'op-vida',
        planoId: 'pl-basico',
      },
    });
    expect(conferirConvenio(lista, conv({ operadoraId: 'nao' }))).toEqual({
      falha: { campo: 'convenio.operadoraId', codigo: 'nao_encontrada' },
    });
    expect(conferirConvenio(lista, conv({ operadoraId: 'op-off', planoId: undefined }))).toEqual({
      falha: { campo: 'convenio.operadoraId', codigo: 'convenio_inativo' },
    });
    expect(
      'convenio' in
        conferirConvenio(
          lista,
          conv({ operadoraId: 'op-off', planoId: undefined }),
          conv({ operadoraId: 'op-off' }),
        ),
    ).toBe(true);
    expect(conferirConvenio(lista, conv({ planoId: 'pl-antigo' }))).toEqual({
      falha: { campo: 'convenio.planoId', codigo: 'convenio_inativo' },
    });
    expect(
      'convenio' in
        conferirConvenio(lista, conv({ planoId: 'pl-antigo' }), conv({ planoId: 'pl-antigo' })),
    ).toBe(true);
    expect(conferirConvenio(lista, conv({ planoId: 'nao' }))).toEqual({
      falha: { campo: 'convenio.planoId', codigo: 'nao_encontrado' },
    });
    // Texto livre e particular passam.
    expect(
      conferirConvenio(lista, { tipo: 'convenio', nome: 'Outra', carteirinha: '9', planoId: 'x' }),
    ).toEqual({
      convenio: { tipo: 'convenio', nome: 'Outra', carteirinha: '9' },
    });
    expect(conferirConvenio(lista, { tipo: 'particular' })).toEqual({
      convenio: { tipo: 'particular' },
    });
  });
});

describe('autorização (BL-14.4)', () => {
  it('exigida pelo plano para o procedimento; o selo enquanto não tem número', () => {
    const lista = [op()];
    expect(autorizacaoExigida(lista, conv(), '10101039')).toEqual({
      operadoraId: 'op-vida',
      planoId: 'pl-basico',
    });
    expect(autorizacaoExigida(lista, conv(), '10101012')).toBeUndefined();
    expect(autorizacaoExigida(lista, conv(), undefined)).toBeUndefined();
    expect(autorizacaoExigida(lista, { tipo: 'particular' }, '10101039')).toBeUndefined();
    expect(autorizacaoExigida(lista, conv({ planoId: undefined }), '10101039')).toBeUndefined();
    const aut = { operadoraId: 'op-vida', planoId: 'pl-basico' };
    expect(aguardandoAutorizacao({ status: 'agendada', autorizacao: aut })).toBe(true);
    expect(
      aguardandoAutorizacao({ status: 'agendada', autorizacao: { ...aut, numero: 'A1' } }),
    ).toBe(false);
    expect(aguardandoAutorizacao({ status: 'cancelada', autorizacao: aut })).toBe(false);
    expect(aguardandoAutorizacao({ status: 'agendada' })).toBe(false);
  });

  it('procedimento: o escolhido ou o padrão do tipo', () => {
    expect(procedimentoDoAgendamento(PADROES_INICIAIS, 'retorno', undefined)).toBe('10101012');
    expect(procedimentoDoAgendamento(PADROES_INICIAIS, 'exame', undefined)).toBeUndefined();
    expect(procedimentoDoAgendamento(PADROES_INICIAIS, 'exame', '10101039')).toBe('10101039');
  });
});

describe('esquemas', () => {
  it('operadora, plano, padrões, convênio do paciente e procedimento da consulta', () => {
    expect(esquemaOperadora.parse({ nome: 'Vida', registroAns: '99.990-1' }).registroAns).toBe(
      '999901',
    );
    expect(esquemaOperadora.safeParse({ nome: 'Vida', registroAns: '12345' }).success).toBe(false);
    expect(
      esquemaPlano.parse({ nome: 'Básico', exigemAutorizacao: '10101039\n1.01.01.02-0, 10101039' })
        .exigemAutorizacao,
    ).toEqual(['10101020', '10101039']);
    expect(
      esquemaPlano.safeParse({ nome: 'Básico', exigemAutorizacao: '123' }).error?.issues[0]
        ?.message,
    ).toBe('Códigos TUSS têm 8 dígitos: 123.');
    expect(lerCodigos('')).toEqual([]);
    expect(normalizarRegistroAns('41.695-5')).toBe('416955');
    expect(
      esquemaPadroes.parse({
        primeira_vez: '10101012',
        retorno: '',
        exame: null,
        teleconsulta: '1.01.01.01-2',
      }),
    ).toEqual({
      primeira_vez: '10101012',
      retorno: null,
      exame: null,
      teleconsulta: '10101012',
    });
    const base = {
      pacienteId: 'p',
      medicoId: 'm',
      data: '2026-11-12',
      hora: '10:00',
      duracaoMin: 30,
      tipo: 'retorno',
    };
    expect(
      esquemaAgendamento.parse({ ...base, procedimentoCodigo: '1.01.01.01-2' }).procedimentoCodigo,
    ).toBe('10101012');
    expect(
      esquemaAgendamento.parse({ ...base, procedimentoCodigo: '' }).procedimentoCodigo,
    ).toBeUndefined();
    expect(esquemaAgendamento.safeParse({ ...base, procedimentoCodigo: '12' }).success).toBe(false);
  });
});
