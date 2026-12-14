/**
 * Fase 36 (BL-40, D41, R-RL1–R-RL3) — Relatórios: período, os cinco relatórios com dados feitos à
 * mão (cada número conferido), a mesma conta do Painel e as três exportações.
 */
import { CID10_EMBUTIDA } from '../dados/cid10';
import { ErroValidacao } from '../erros';
import { gerarRelatorio, type DadosRelatorio } from '../relatorios';
import {
  agruparEstadias,
  estadias,
  filtrosDoTipo,
  indiceDoDia,
  media,
  PERMISSAO_DO_TIPO,
  porcento,
  resolverPeriodo,
  setorNoInstante,
} from '../relatorios/comum';
import { MAXIMO_MOTIVOS } from '../relatorios/agenda';
import { romano } from '../relatorios/diagnosticos';
import { acimaDoPrazo } from '../relatorios/emergencia';
import { saldosDoPeriodo } from '../relatorios/farmacia';
import { formatarValor, valorCsv } from '../relatorios/formatar';
import { celulaCsv, relatorioEmCsv } from '../relatorios/exportar/csv';
import { exportarRelatorio, nomeDoArquivo } from '../relatorios/exportar';
import {
  caber,
  larguraTexto,
  literalPdf,
  quebrar,
  relatorioEmPdf,
} from '../relatorios/exportar/pdf';
import {
  letraDaColuna,
  nomeDeAba,
  relatorioEmXlsx,
  serieExcel,
  xml,
} from '../relatorios/exportar/xlsx';
import { crc32, criarZip } from '../relatorios/exportar/zip';
import type {
  Atendimento,
  Consulta,
  Dispensacao,
  Internacao,
  Leito,
  Lote,
  Medicamento,
  Medico,
  Movimentacao,
  Relatorio,
  Setor,
} from '../types';
import { registrarTabelaCid } from '../utils/cid10-registro';
import { tabelaDoCompacto } from '../utils/cid10';
import {
  calcularIndicadoresEmergencia,
  calcularIndicadoresLeitos,
  esperaMediaPorCor,
  giroLeito,
  permanenciaMedia,
} from '../utils/indicadores-operacionais';
import { pode } from '../permissoes';
import { caminhoDaExportacao, criarClienteRelatorios } from '../cliente/relatorios';
import type { RequisicaoApi } from '../cliente/cadastros';
import {
  consultaExportacao,
  filtrosRelatorio,
  relatorio as esquemaRelatorio,
} from '../contrato/relatorios';

const MOMENTO = new Date('2026-12-07T15:00:00-03:00');
const em = (s: string) => new Date(`${s}-03:00`).toISOString();
const base = (id: string) => ({
  id,
  criadoEm: em('2026-01-01T00:00'),
  atualizadoEm: em('2026-01-01T00:00'),
  versao: 1,
});

// ─────────── estrutura ───────────
const setores = [
  { ...base('uti'), nome: 'UTI', tipo: 'internacao', ordem: 1 },
  { ...base('enf'), nome: 'Enfermaria', tipo: 'internacao', ordem: 2 },
  { ...base('obs'), nome: 'Observação', tipo: 'observacao', ordem: 3 },
] as Setor[];
const leito = (
  codigo: string,
  setorId: string,
  status: Leito['status'],
  extra: Partial<Leito> = {},
) =>
  ({
    ...base(codigo),
    codigo,
    setorId,
    perfil: 'adulto',
    isolamento: false,
    status,
    desde: em('2026-12-01T00:00'),
    ...extra,
  }) as Leito;
const leitos = [
  leito('UTI-01', 'uti', 'ocupado', { internacaoId: 'A' }),
  leito('UTI-02', 'uti', 'livre'),
  leito('ENF-01', 'enf', 'ocupado', { internacaoId: 'B' }),
  leito('ENF-02', 'enf', 'higienizacao', {
    desde: em('2026-12-07T13:00'),
    higienizacao: { tipo: 'terminal' },
  }),
  leito('ENF-03', 'enf', 'bloqueado'),
  leito('ENF-04', 'enf', 'desativado'),
  leito('OBS-01', 'obs', 'livre'),
];

const cid = (codigo: string, descricao: string) => ({
  principal: { codigo, descricao },
  secundarios: [],
});
const internacao = (id: string, extra: Partial<Internacao>) =>
  ({
    ...base(id),
    pacienteId: `p-${id}`,
    medicoResponsavelId: 'med-1',
    origem: 'eletiva',
    motivo: 'Motivo',
    precaucao: 'padrao',
    status: 'ativa',
    eventos: [],
    ...extra,
  }) as Internacao;
const internacoes = [
  internacao('A', {
    leitoId: 'UTI-01',
    inicio: em('2026-12-05T10:00'),
    diagnostico: cid('J18.9', 'Pneumonia não especificada'),
  }),
  internacao('B', {
    leitoId: 'ENF-01',
    inicio: em('2026-12-03T08:00'),
    eventos: [
      { tipo: 'internada', em: em('2026-12-03T08:00'), autor: 'x', para: 'UTI-02' },
      { tipo: 'transferida', em: em('2026-12-04T12:00'), autor: 'x', de: 'UTI-02', para: 'ENF-01' },
    ],
  }),
  internacao('C', {
    leitoId: 'ENF-02',
    inicio: em('2026-12-01T09:00'),
    status: 'encerrada',
    alta: { tipo: 'melhorada', em: em('2026-12-04T09:00'), registradaEm: em('2026-12-04T09:00') },
    diagnostico: cid('I10', 'Hipertensão essencial (primária)'),
  }),
  internacao('D', {
    leitoId: 'UTI-02',
    inicio: em('2026-11-20T10:00'),
    status: 'encerrada',
    alta: { tipo: 'obito', em: em('2026-11-25T10:00'), registradaEm: em('2026-11-25T10:00') },
    diagnostico: cid('J18.9', 'Pneumonia não especificada'),
  }),
  internacao('E', {
    leitoId: 'UTI-02',
    inicio: em('2026-10-01T10:00'),
    status: 'encerrada',
    alta: { tipo: 'a_pedido', em: em('2026-10-05T10:00'), registradaEm: em('2026-10-05T10:00') },
  }),
  internacao('F', { leitoId: 'UTI-02', inicio: em('2026-12-02T10:00'), arquivado: true }),
];

// ─────────── emergência ───────────
const atendimento = (id: string, extra: Partial<Atendimento>) =>
  ({
    ...base(id),
    numero: id,
    modoChegada: 'meios_proprios',
    queixa: 'Dor',
    triagens: [],
    reavaliacoes: [],
    status: 'encerrado',
    eventos: [],
    ...extra,
  }) as Atendimento;
const chamado = (quando: string) => ({ tipo: 'chamado' as const, em: em(quando), autor: 'x' });
const desfecho = (tipo: NonNullable<Atendimento['desfecho']>['tipo'], quando: string) => ({
  tipo,
  em: em(quando),
  registradoEm: em(quando),
  statusAnterior: 'em_atendimento' as const,
});
const atendimentos = [
  atendimento('a1', {
    risco: 'vermelho',
    chegadaEm: em('2026-12-01T10:00'),
    prazo: em('2026-12-01T10:00'),
    eventos: [chamado('2026-12-01T10:05')],
    desfecho: desfecho('internacao', '2026-12-01T12:00'),
    diagnostico: cid('R07.4', 'Dor torácica, não especificada'),
  }),
  atendimento('a2', {
    risco: 'amarelo',
    chegadaEm: em('2026-12-01T11:00'),
    prazo: em('2026-12-01T12:00'),
    eventos: [chamado('2026-12-01T11:30')],
    desfecho: desfecho('alta', '2026-12-01T13:00'),
  }),
  atendimento('a3', {
    risco: 'verde',
    chegadaEm: em('2026-12-02T08:00'),
    prazo: em('2026-12-02T10:00'),
    desfecho: desfecho('evasao', '2026-12-02T10:30'),
  }),
  atendimento('a4', {
    chegadaEm: em('2026-12-02T09:00'),
    desfecho: desfecho('evasao', '2026-12-02T09:40'),
  }),
  atendimento('a5', {
    risco: 'azul',
    chegadaEm: em('2026-12-07T08:00'),
    prazo: em('2026-12-07T12:00'),
    status: 'aguardando_atendimento',
  }),
  atendimento('a6', { risco: 'amarelo', chegadaEm: em('2026-10-01T08:00') }),
  atendimento('a7', { risco: 'amarelo', chegadaEm: em('2026-12-03T08:00'), arquivado: true }),
];

// ─────────── farmácia ───────────
const medicamento = (id: string, nome: string, lista?: 'A1' | 'B1') =>
  ({
    ...base(id),
    nome,
    principioAtivo: nome.toLowerCase(),
    concentracao: '10 mg',
    forma: 'comprimido',
    unidade: 'comprimido',
    estoqueMinimo: 10,
    ativo: true,
    ...(lista ? { controlado: { lista } } : {}),
  }) as Medicamento;
const medicamentos = [
  medicamento('m1', 'Dipirona'),
  medicamento('m2', 'Diazepam', 'B1'),
  medicamento('m3', 'Morfina', 'A1'),
];
const lote = (id: string, medicamentoId: string, numero: string, atual: number) =>
  ({
    ...base(id),
    medicamentoId,
    numero,
    validade: '2027-12-31',
    quantidadeInicial: atual,
    quantidadeAtual: atual,
    entradaEm: em('2026-01-01T00:00'),
    saldoArquivado: 0,
  }) as Lote;
const lotes = [lote('l1', 'm1', 'L1', 73), lote('l2', 'm2', 'D1', 40), lote('l3', 'm3', 'M1', 10)];
const mov = (
  id: string,
  tipo: Movimentacao['tipo'],
  medicamentoId: string,
  loteId: string,
  quantidade: number,
  quando: string,
  motivo?: string,
) =>
  ({
    id,
    tipo,
    medicamentoId,
    loteId,
    quantidade,
    saldoLoteApos: 0,
    autor: 'x',
    em: em(quando),
    ...(motivo ? { motivo } : {}),
  }) as Movimentacao;
const movimentacoes = [
  mov('e1', 'entrada', 'm1', 'l1', 100, '2026-11-01T08:00'),
  mov('e2', 'entrada', 'm2', 'l2', 50, '2026-11-15T08:00'),
  mov('d1', 'dispensacao', 'm1', 'l1', 30, '2026-12-05T08:00'),
  mov('v1', 'devolucao', 'm1', 'l1', 5, '2026-12-05T18:00'),
  mov('p1', 'perda', 'm1', 'l1', 2, '2026-12-04T08:00', 'Ampola quebrada'),
  mov('d2', 'dispensacao', 'm2', 'l2', 10, '2026-12-05T09:00'),
];
const dispensacao = (id: string, extra: Partial<Dispensacao>) =>
  ({
    ...base(id),
    pacienteId: 'p',
    medicoSolicitanteId: 'med-1',
    alertasConfirmados: [],
    status: 'realizada',
    autor: 'x',
    ...extra,
  }) as Dispensacao;
const dispensacoes = [
  dispensacao('x1', {
    destino: { tipo: 'internacao', id: 'B' },
    em: em('2026-12-05T08:00'),
    itens: [{ medicamentoId: 'm1', quantidade: 30, lotes: [], devolvido: 5 }],
  }),
  dispensacao('x2', {
    destino: { tipo: 'emergencia', id: 'a1' },
    em: em('2026-12-05T09:00'),
    itens: [{ medicamentoId: 'm2', quantidade: 10, lotes: [], devolvido: 0 }],
  }),
  dispensacao('x3', {
    destino: { tipo: 'emergencia', id: 'a1' },
    em: em('2026-12-05T10:00'),
    status: 'estornada',
    itens: [{ medicamentoId: 'm1', quantidade: 3, lotes: [], devolvido: 0 }],
  }),
];

// ─────────── agenda ───────────
const medicos = [
  { ...base('med-1'), nome: 'Ana Souza', departamentoId: 'cardiologia' },
  { ...base('med-2'), nome: 'Bruno Lima', departamentoId: 'ortopedia' },
] as Medico[];
const consulta = (
  id: string,
  medicoId: string,
  status: Consulta['status'],
  quando: string,
  motivoCancelamento?: string,
) =>
  ({
    ...base(id),
    pacienteId: 'p',
    medicoId,
    departamentoId: medicoId === 'med-1' ? 'cardiologia' : 'ortopedia',
    inicio: em(quando),
    duracaoMin: 30,
    tipo: 'retorno',
    status,
    eventos: [],
    ...(motivoCancelamento !== undefined ? { motivoCancelamento } : {}),
  }) as Consulta;
const consultas = [
  consulta('c1', 'med-1', 'concluida', '2026-12-01T09:00'),
  consulta('c2', 'med-1', 'faltou', '2026-12-02T09:00'),
  consulta('c3', 'med-1', 'cancelada', '2026-12-03T09:00', 'Paciente desistiu'),
  consulta('c4', 'med-2', 'concluida', '2026-12-01T10:00'),
  consulta('c5', 'med-2', 'cancelada', '2026-12-02T10:00', ' paciente DESISTIU '),
  consulta('c6', 'med-2', 'cancelada', '2026-12-03T10:00', ''),
  consulta('c7', 'med-2', 'agendada', '2026-12-07T18:00'),
  consulta('c8', 'med-2', 'concluida', '2026-10-01T10:00'),
];

const DADOS: DadosRelatorio = {
  lembretes: [],
  setores,
  leitos,
  internacoes,
  solicitacoes: [],
  atendimentos,
  medicamentos,
  lotes,
  movimentacoes,
  dispensacoes,
  medicos,
  consultas,
};
const tabelaCid = tabelaDoCompacto(CID10_EMBUTIDA);
const gerar = (
  tipo: Parameters<typeof gerarRelatorio>[0],
  f = {},
  d: Partial<DadosRelatorio> = DADOS,
) => gerarRelatorio(tipo, f, d, MOMENTO, { tabelaCid });
const secao = (r: Relatorio, id: string) => r.secoes.find((s) => s.id === id)!;
const resumo = (r: Relatorio) => Object.fromEntries(r.resumo.map((i) => [i.rotulo, i.valor]));
const capturar = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e;
  }
  throw new Error('não lançou');
};

// ─────────────────────────────────────────────────────────────────────────────

describe('período e filtros (R-RL3)', () => {
  it('padrão: os últimos 30 dias, com hoje', () => {
    const p = resolverPeriodo({}, '2026-12-07');
    expect([p.de, p.ate, p.dias.length]).toEqual(['2026-11-08', '2026-12-07', 30]);
    expect(p.limites).toHaveLength(31);
    expect(p.inicio).toBe(new Date('2026-11-08T00:00:00-03:00').getTime());
    expect(p.fim).toBe(new Date('2026-12-08T00:00:00-03:00').getTime());
  });

  it('só a data inicial: até hoje; só a final: 30 dias até ela', () => {
    expect(resolverPeriodo({ de: '2026-12-01' }, '2026-12-07').dias).toHaveLength(7);
    expect(resolverPeriodo({ ate: '2026-11-30' }, '2026-12-07').de).toBe('2026-11-01');
  });

  it('recusa período invertido, data futura, data inválida e mais de 12 meses', () => {
    const campos = (f: object) =>
      (capturar(() => resolverPeriodo(f, '2026-12-07')) as ErroValidacao).campos;
    expect(campos({ de: '2026-12-05', ate: '2026-12-01' })).toHaveProperty('de');
    expect(campos({ ate: '2026-12-08' })).toHaveProperty('ate');
    expect(campos({ de: '2026-02-30' })).toHaveProperty('de');
    expect(campos({ ate: '2026-13-01' })).toHaveProperty('ate');
    expect(campos({ de: '2025-12-06', ate: '2026-12-07' })).toHaveProperty('de');
    expect(
      resolverPeriodo({ de: '2025-12-07', ate: '2026-12-07' }, '2026-12-07').dias,
    ).toHaveLength(366);
  });

  it('o índice do dia segue o fuso do hospital', () => {
    const p = resolverPeriodo({ de: '2026-12-01', ate: '2026-12-03' }, '2026-12-07');
    expect(indiceDoDia(p, new Date('2026-12-01T00:00:00-03:00').getTime())).toBe(0);
    expect(indiceDoDia(p, new Date('2026-12-01T23:59:59-03:00').getTime())).toBe(0);
    expect(indiceDoDia(p, new Date('2026-12-02T01:00:00Z').getTime())).toBe(0);
    expect(indiceDoDia(p, new Date('2026-12-03T12:00:00-03:00').getTime())).toBe(2);
    expect(indiceDoDia(p, new Date('2026-11-30T23:00:00-03:00').getTime())).toBe(-1);
    expect(indiceDoDia(p, new Date('2026-12-04T00:00:00-03:00').getTime())).toBe(-1);
  });

  it('cada relatório só usa os seus filtros', () => {
    const f = {
      de: '2026-12-01',
      setorId: 'uti',
      cor: 'azul',
      medicoId: 'm',
      lista: 'B1',
    } as const;
    expect(filtrosDoTipo('leitos', f)).toEqual({ de: '2026-12-01', setorId: 'uti' });
    expect(filtrosDoTipo('emergencia', f)).toEqual({ de: '2026-12-01', cor: 'azul' });
    expect(filtrosDoTipo('farmacia', f)).toEqual({ de: '2026-12-01', lista: 'B1' });
    expect(filtrosDoTipo('agenda', { ...f, medicoId: '' })).toEqual({ de: '2026-12-01' });
  });

  it('D41: a Farmácia vê só o da farmácia; Gestão e Administrador, todos', () => {
    expect(pode(['farmacia'], PERMISSAO_DO_TIPO.farmacia)).toBe(true);
    expect(pode(['farmacia'], PERMISSAO_DO_TIPO.leitos)).toBe(false);
    for (const tipo of ['leitos', 'emergencia', 'farmacia', 'agenda', 'diagnosticos'] as const) {
      expect(pode(['gestao'], PERMISSAO_DO_TIPO[tipo])).toBe(true);
      expect(pode(['administrador'], PERMISSAO_DO_TIPO[tipo])).toBe(true);
      expect(pode(['medico', 'nir', 'recepcao', 'enfermagem'], PERMISSAO_DO_TIPO[tipo])).toBe(
        false,
      );
    }
  });

  it('ajudas: porcentagem com uma casa, média arredondada', () => {
    expect([porcento(1, 3), porcento(0, 0), porcento(2, 2)]).toEqual([33.3, null, 100]);
    expect([media([5, 30]), media([])]).toEqual([18, null]);
  });
});

describe('estadias (transferências)', () => {
  it('a internação transferida conta no setor de cada trecho', () => {
    const lista = agruparEstadias(estadias(internacoes, leitos));
    const b = lista.get('B')!;
    expect(b.map((e) => e.setorId)).toEqual(['uti', 'enf']);
    expect(setorNoInstante(b, new Date('2026-12-04T11:00:00-03:00').getTime())).toBe('uti');
    expect(setorNoInstante(b, new Date('2026-12-04T13:00:00-03:00').getTime())).toBe('enf');
    expect(lista.has('F')).toBe(false); // arquivada (A15)
    expect(lista.get('C')![0].fim).toBe(new Date('2026-12-04T09:00:00-03:00').getTime());
    expect(setorNoInstante([], 0)).toBeUndefined();
  });
});

describe('BL-40.1 leitos', () => {
  const r = gerar('leitos');

  it('R-RL1: a ocupação agora é a do Painel, no total e por setor', () => {
    const painel = calcularIndicadoresLeitos(
      { leitos, internacoes, solicitacoes: [], setores },
      MOMENTO,
    );
    expect(resumo(r)['Ocupação agora']).toBe(painel.percentual);
    expect(painel.percentual).toBe(50);
    const porSetor = secao(r, 'por-setor');
    expect(porSetor.linhas.map((l) => [l[0], l[1], l[2]])).toEqual([
      ['UTI', 2, 50],
      ['Enfermaria', 2, 50],
    ]);
  });

  it('ocupação média, pico, internações, altas, permanência e giro por setor', () => {
    const porSetor = secao(r, 'por-setor');
    const c = internacoes.find((i) => i.id === 'C')!;
    const d = internacoes.find((i) => i.id === 'D')!;
    expect(porSetor.linhas[0]).toEqual(['UTI', 2, 50, 15, 50, 3, 1, permanenciaMedia([d]), 0.5]);
    expect(porSetor.linhas[1]).toEqual([
      'Enfermaria',
      2,
      50,
      11.7,
      50,
      1,
      1,
      permanenciaMedia([c]),
      0.5,
    ]);
    expect(porSetor.total).toEqual([
      'Total',
      4,
      50,
      13.3,
      null,
      4,
      2,
      permanenciaMedia([c, d]),
      0.5,
    ]);
    expect(resumo(r)).toMatchObject({
      'Ocupação média no período': 13.3,
      'Internações no período': 4,
      'Altas no período': 2,
      'Permanência média (dias)': permanenciaMedia([c, d]),
      'Giro de leito': giroLeito(2, 4),
    });
  });

  it('censo da meia-noite por dia; hoje conta agora', () => {
    const porDia = secao(r, 'por-dia');
    const dia = (d: string) => porDia.linhas.find((l) => l[0] === d)!.slice(1);
    expect(porDia.linhas).toHaveLength(30);
    expect(dia('2026-11-20')).toEqual([1, 25]);
    expect(dia('2026-11-25')).toEqual([0, 0]);
    expect(dia('2026-12-03')).toEqual([2, 50]);
    expect(dia('2026-12-04')).toEqual([1, 25]);
    expect(dia('2026-12-07')).toEqual([2, 50]);
  });

  it('altas por tipo e higienização em andamento', () => {
    expect(secao(r, 'altas-por-tipo').linhas).toEqual([
      ['Melhorada', 1, 50],
      ['A pedido', 0, 0],
      ['Transferência para outro hospital', 0, 0],
      ['Óbito', 1, 50],
    ]);
    expect(secao(r, 'higienizacao').linhas).toEqual([
      ['ENF-02', 'Enfermaria', 'Terminal', 120, 60, 'Sim'],
    ]);
  });

  it('com setor: só ele, sem total', () => {
    const uti = gerar('leitos', { setorId: 'uti' });
    expect(resumo(uti)).toMatchObject({
      'Ocupação agora': 50,
      'Internações no período': 3,
      'Altas no período': 1,
      'Giro de leito': 0.5,
    });
    expect(secao(uti, 'por-setor').linhas).toHaveLength(1);
    expect(secao(uti, 'por-setor').total).toBeUndefined();
    expect(secao(uti, 'higienizacao').linhas).toEqual([]);
    expect(uti.filtros).toContainEqual({ rotulo: 'Setor', valor: 'UTI' });
  });

  it('sem setores cadastrados, usa os de partida', () => {
    const s = gerarRelatorio('leitos', {}, { leitos: [], internacoes: [] }, MOMENTO);
    expect(secao(s, 'por-setor').linhas.map((l) => l[0])).toEqual([
      'UTI',
      'Enfermaria',
      'Apartamento',
    ]);
    expect(resumo(s)['Permanência média (dias)']).toBeNull();
  });
});

describe('BL-40.2 emergência', () => {
  const r = gerar('emergencia');

  it('resumo: atendimentos, chamados, espera, acima do prazo e evasões', () => {
    expect(resumo(r)).toEqual({
      Atendimentos: 5,
      'Chamados pelo médico': 2,
      'Tempo médio até o chamado (min)': 18,
      'Acima do prazo': 3,
      Evasões: 2,
    });
  });

  it('por cor, com o tempo médio da função do Painel (R-RL1)', () => {
    const porCor = secao(r, 'por-cor');
    expect(porCor.linhas).toEqual([
      ['Vermelho', 1, 1, 5, 0, 1, 100, 0],
      ['Laranja', 0, 0, null, 10, 0, null, 0],
      ['Amarelo', 1, 1, 30, 60, 0, 0, 0],
      ['Verde', 1, 0, null, 120, 1, 100, 1],
      ['Azul', 1, 0, null, 240, 1, 100, 0],
      ['Sem classificação', 1, 0, null, null, 0, null, 1],
    ]);
    expect(porCor.total).toEqual(['Total', 5, 2, 18, null, 3, 75, 2]);
    const doPeriodo = atendimentos.slice(0, 5);
    expect(esperaMediaPorCor(doPeriodo, -Infinity, Infinity)).toEqual({ vermelho: 5, amarelo: 30 });
    // O Painel conta as últimas 24 h com a mesma função.
    expect(
      calcularIndicadoresEmergencia(doPeriodo, new Date('2026-12-02T09:00:00-03:00'))
        .esperaMediaPorCor,
    ).toEqual({
      vermelho: 5,
      amarelo: 30,
    });
  });

  it('acima do prazo: pelo chamado, pelo desfecho ou por agora', () => {
    expect(atendimentos.slice(0, 5).map((a) => acimaDoPrazo(a, MOMENTO))).toEqual([
      true,
      false,
      true,
      false,
      true,
    ]);
  });

  it('por desfecho e por dia', () => {
    expect(secao(r, 'por-desfecho').linhas).toEqual([
      ['Alta', 1, 20],
      ['Internação', 1, 20],
      ['Transferência', 0, 0],
      ['Óbito', 0, 0],
      ['Evasão', 2, 40],
      ['Em aberto', 1, 20],
    ]);
    const porDia = secao(r, 'por-dia');
    const dia = (d: string) => porDia.linhas.find((l) => l[0] === d)!.slice(1);
    expect(dia('2026-12-01')).toEqual([2, 1, 18]);
    expect(dia('2026-12-02')).toEqual([2, 0, null]);
    expect(dia('2026-12-07')).toEqual([1, 0, null]);
  });

  it('com cor: só ela, sem "sem classificação"', () => {
    const amarelo = gerar('emergencia', { cor: 'amarelo' });
    expect(secao(amarelo, 'por-cor').linhas).toEqual([['Amarelo', 1, 1, 30, 60, 0, 0, 0]]);
    expect(amarelo.filtros).toContainEqual({ rotulo: 'Cor', valor: 'Amarelo' });
  });
});

describe('BL-40.3 farmácia', () => {
  const r = gerar('farmacia');

  it('consumo por medicamento (dispensado − devolvido) e perdas', () => {
    expect(secao(r, 'consumo').linhas).toEqual([
      ['Dipirona 10 mg', '—', 0, 30, 5, 25, 2],
      ['Diazepam 10 mg', 'B1', 50, 10, 0, 10, 0],
    ]);
    expect(secao(r, 'consumo').total).toEqual(['Total', null, 50, 40, 5, 35, 2]);
    expect(resumo(r)).toEqual({
      Dispensações: 2,
      'Unidades consumidas': 35,
      'Perdas e descartes (unidades)': 2,
      'Medicamentos dispensados': 2,
    });
  });

  it('dispensações por setor (onde o paciente estava), sem as estornadas', () => {
    expect(secao(r, 'por-setor').linhas).toEqual([
      ['Enfermaria', 1, 25],
      ['Emergência', 1, 10],
    ]);
    expect(secao(r, 'perdas').linhas).toEqual([
      ['2026-12-04', 'Dipirona 10 mg', 'L1', 'Perda/avaria', 2, 'Ampola quebrada'],
    ]);
  });

  it('controlados: a mesma conta do livro (M28)', () => {
    expect(secao(r, 'controlados').linhas).toEqual([
      ['Diazepam 10 mg', 'B1', 0, 50, 10, 40],
      ['Morfina 10 mg', 'A1', 10, 0, 0, 10],
    ]);
    // Com o período antes da dispensação, o saldo final volta o que saiu depois.
    const antes = gerar('farmacia', { de: '2026-11-08', ate: '2026-12-04' });
    expect(secao(antes, 'controlados').linhas[0]).toEqual(['Diazepam 10 mg', 'B1', 0, 50, 0, 50]);
    const p = resolverPeriodo({ de: '2026-11-08', ate: '2026-12-04' }, '2026-12-07');
    expect(
      saldosDoPeriodo(
        [lotes[1]],
        movimentacoes.filter((m) => m.medicamentoId === 'm2'),
        p,
      ),
    ).toEqual({
      saldoInicial: 0,
      entradas: 50,
      saidas: 0,
      saldoFinal: 50,
    });
  });

  it('filtros: lista, só controlados e medicamento', () => {
    const b1 = gerar('farmacia', { lista: 'B1' });
    expect(secao(b1, 'consumo').linhas.map((l) => l[0])).toEqual(['Diazepam 10 mg']);
    expect(secao(b1, 'por-setor').linhas).toEqual([['Emergência', 1, 10]]);
    expect(secao(b1, 'controlados').linhas.map((l) => l[0])).toEqual(['Diazepam 10 mg']);
    expect(b1.filtros).toContainEqual({ rotulo: 'Controlados', valor: 'Lista B1' });
    const todos = gerar('farmacia', { lista: 'controlados' });
    expect(secao(todos, 'controlados').linhas).toHaveLength(2);
    const dipirona = gerar('farmacia', { medicamentoId: 'm1' });
    expect(secao(dipirona, 'controlados').linhas).toEqual([]);
    expect(dipirona.filtros).toContainEqual({ rotulo: 'Medicamento', valor: 'Dipirona 10 mg' });
  });
});

describe('BL-40.4 agenda', () => {
  const r = gerar('agenda');

  it('R-RL1: os números de calcularIndicadores (consultas sem canceladas, taxa de faltas)', () => {
    expect(resumo(r)).toEqual({
      Consultas: 4,
      Realizadas: 2,
      Faltas: 1,
      'Taxa de faltas': 33.3,
      Cancelamentos: 3,
    });
    expect(secao(r, 'por-medico').linhas).toEqual([
      ['Ana Souza', 'Cardiologia', 2, 1, 1, 50, 1],
      ['Bruno Lima', 'Ortopedia', 2, 1, 0, 0, 2],
    ]);
    expect(secao(r, 'por-medico').total).toEqual(['Total', null, 4, 2, 1, 33.3, 3]);
    expect(secao(r, 'por-departamento').linhas[0]).toEqual(['Cardiologia', 2, 1, 1, 50, 1]);
  });

  it('cancelamentos por motivo: junta sem acento e maiúsculas; sem motivo à parte', () => {
    expect(secao(r, 'por-motivo').linhas).toEqual([
      ['Paciente desistiu', 2, 66.7],
      ['Sem motivo informado', 1, 33.3],
    ]);
  });

  it(`até ${MAXIMO_MOTIVOS} motivos; o resto vira "Outros"`, () => {
    const muitas = Array.from({ length: MAXIMO_MOTIVOS + 2 }, (_, k) =>
      consulta(
        `x${k}`,
        'med-1',
        'cancelada',
        '2026-12-01T09:00',
        `Motivo ${String(k).padStart(2, '0')}`,
      ),
    );
    const linhas = secao(gerar('agenda', {}, { medicos, consultas: muitas }), 'por-motivo').linhas;
    expect(linhas).toHaveLength(MAXIMO_MOTIVOS + 1);
    expect(linhas.at(-1)!.slice(0, 2)).toEqual(['Outros 2 motivos', 2]);
  });

  it('filtros de médico e departamento; médico sem nome aparece pelo id', () => {
    const ana = gerar('agenda', { medicoId: 'med-1' });
    expect(secao(ana, 'por-medico').linhas).toHaveLength(1);
    expect(ana.filtros).toContainEqual({ rotulo: 'Médico', valor: 'Ana Souza' });
    const orto = gerar('agenda', { departamentoId: 'ortopedia' });
    expect(resumo(orto).Consultas).toBe(2);
    expect(orto.filtros).toContainEqual({ rotulo: 'Departamento', valor: 'Ortopedia' });
    const semNome = gerar('agenda', {}, { medicos: [], consultas });
    expect(secao(semNome, 'por-medico').linhas[0][0]).toBe('med-1');
  });
});

describe('BL-40.5 diagnósticos', () => {
  const r = gerar('diagnosticos');

  it('por capítulo e por categoria, só o CID principal', () => {
    const cap = secao(r, 'por-capitulo');
    expect(cap.linhas).toEqual([
      ['IX — Doenças do aparelho circulatório', 1, 0, 1],
      ['X — Doenças do aparelho respiratório', 2, 0, 2],
      [expect.stringMatching(/^XVIII — Sintomas, sinais/), 0, 1, 1],
    ]);
    expect(cap.total).toEqual(['Total', 3, 1, 4]);
    expect(cap.nota).toMatch(/DATASUS/);
    const cat = secao(r, 'por-categoria').linhas;
    expect(cat[0]).toEqual([expect.stringMatching(/^J18 — /), 'X', 2, 0, 2]);
    expect(cat.map((l) => String(l[0]).slice(0, 3))).toEqual(['J18', 'I10', 'R07']);
    expect(resumo(r)).toEqual({
      Internações: 4,
      'Internações com CID': 75,
      'Atendimentos da emergência': 5,
      'Atendimentos com CID': 20,
    });
  });

  it('com setor: só as internações que entraram nele', () => {
    const uti = gerar('diagnosticos', { setorId: 'uti' });
    expect(resumo(uti)).toMatchObject({ Internações: 3, 'Atendimentos da emergência': 0 });
    expect(secao(uti, 'por-categoria').nota).toMatch(/emergência não tem setor/);
  });

  it('sem a tabela nas opções, usa a registrada (Fase 35)', () => {
    registrarTabelaCid(tabelaCid);
    expect(gerarRelatorio('diagnosticos', {}, DADOS, MOMENTO).secoes).toHaveLength(2);
  });

  it('números romanos dos capítulos', () => {
    expect([1, 4, 9, 14, 18, 19, 22].map(romano)).toEqual([
      'I',
      'IV',
      'IX',
      'XIV',
      'XVIII',
      'XIX',
      'XXII',
    ]);
  });
});

describe('gerarRelatorio', () => {
  it('cabeçalho: título, período e filtros com nomes', () => {
    const r = gerar('leitos', { de: '2026-12-01', ate: '2026-12-07', setorId: 'enf', cor: 'azul' });
    expect(r).toMatchObject({
      tipo: 'leitos',
      titulo: 'Relatório de leitos',
      de: '2026-12-01',
      ate: '2026-12-07',
      geradoEm: MOMENTO.toISOString(),
    });
    expect(r.filtros).toEqual([
      { rotulo: 'Período', valor: '01/12/2026 a 07/12/2026' },
      { rotulo: 'Setor', valor: 'Enfermaria' },
    ]);
  });

  it('item do filtro que não existe: E-01 no campo', () => {
    const campos = (tipo: Parameters<typeof gerar>[0], f: object) =>
      Object.keys((capturar(() => gerar(tipo, f)) as ErroValidacao).campos);
    expect(campos('leitos', { setorId: 'nao' })).toEqual(['setorId']);
    expect(campos('farmacia', { medicamentoId: 'nao' })).toEqual(['medicamentoId']);
    expect(campos('agenda', { medicoId: 'nao' })).toEqual(['medicoId']);
    expect(campos('agenda', { departamentoId: 'nao' })).toEqual(['departamentoId']);
    expect(campos('x' as never, {})).toEqual(['tipo']);
  });
});

describe('formatação', () => {
  it('na tela e no PDF', () => {
    expect(formatarValor(1234, 'inteiro')).toBe('1.234');
    expect(formatarValor(2.5, 'decimal')).toBe('2,5');
    expect(formatarValor(72.5, 'percentual')).toBe('72,5%');
    expect(formatarValor(45, 'minutos')).toBe('45 min');
    expect(formatarValor('2026-12-07', 'data')).toBe('07/12/2026');
    expect(formatarValor(em('2026-12-07T01:00'), 'data')).toBe('07/12/2026');
    expect(formatarValor(null, 'inteiro')).toBe('—');
    expect(formatarValor('', 'texto')).toBe('—');
    expect(formatarValor('UTI', 'texto')).toBe('UTI');
  });

  it('no CSV: sem milhar, vírgula decimal, vazio vazio', () => {
    expect(valorCsv(1234.5, 'decimal')).toBe('1234,5');
    expect(valorCsv(72.5, 'percentual')).toBe('72,5%');
    expect(valorCsv(null, 'inteiro')).toBe('');
    expect(valorCsv('2026-12-07', 'data')).toBe('07/12/2026');
    expect(valorCsv('Texto', 'texto')).toBe('Texto');
  });
});

describe('BL-40.6 exportação', () => {
  const r = gerar('farmacia');

  it('CSV: BOM, ponto e vírgula, \\r\\n, cabeçalho e números do Excel em português', () => {
    const csv = relatorioEmCsv(r);
    expect(csv.startsWith('﻿MediCore — Operações Hospitalares\r\nRelatório de farmácia\r\n')).toBe(
      true,
    );
    expect(csv).toContain('\r\nPeríodo;08/11/2026 a 07/12/2026\r\n');
    expect(csv).toMatch(/\r\nGerado em;07\/12\/2026/);
    expect(csv).toContain(
      '\r\nMedicamento;Lista;Entradas;Dispensado;Devolvido;Consumo;Perdas e descartes\r\n',
    );
    expect(csv).toContain('\r\nDipirona 10 mg;—;0;30;5;25;2\r\n');
    expect(csv).toContain('\r\nTotal;;50;40;5;35;2\r\n');
    expect(csv).toContain('\r\n2026-12-04'.replace('2026-12-04', '04/12/2026'));
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('CSV: aspas quando precisa e proteção contra fórmula', () => {
    expect(celulaCsv('a;b')).toBe('"a;b"');
    expect(celulaCsv('diz "oi"')).toBe('"diz ""oi"""');
    expect(celulaCsv('=SOMA(A1)')).toBe("'=SOMA(A1)");
    expect(celulaCsv('-5', false)).toBe('-5');
    expect(celulaCsv('@x')).toBe("'@x");
  });

  it('ZIP: CRC-32 e estrutura legível', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const zip = criarZip(
      [{ nome: 'a.txt', conteudo: new TextEncoder().encode('olá') }],
      new Date(2026, 11, 7, 10, 30),
    );
    const v = new DataView(zip.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(zip.length - 12, true)).toBe(1);
  });

  it('XLSX: uma aba por tabela, números como número, datas do Excel', () => {
    const bytes = relatorioEmXlsx(gerar('leitos'));
    const texto = new TextDecoder().decode(bytes);
    expect(texto.slice(0, 2)).toBe('PK');
    expect(texto).toContain('xl/worksheets/sheet5.xml');
    expect(texto).toContain('<sheet name="Resumo"');
    expect(texto).toContain('<sheet name="Ocupação por dia"');
    expect(texto).toContain(`<v>${serieExcel('2026-12-07')}</v>`);
    expect(texto).toMatch(/<c r="A3" t="inlineStr"><is><t xml:space="preserve">UTI<\/t>/);
    expect(texto).toMatch(/<c r="B3"><v>2<\/v><\/c>/);
    // Cada arquivo do ZIP confere com o CRC guardado.
    const v = new DataView(bytes.buffer);
    let pos = 0;
    let arquivos = 0;
    while (v.getUint32(pos, true) === 0x04034b50) {
      const tamanho = v.getUint32(pos + 18, true);
      const nome = v.getUint16(pos + 26, true);
      const dados = bytes.subarray(pos + 30 + nome, pos + 30 + nome + tamanho);
      expect(crc32(dados)).toBe(v.getUint32(pos + 14, true));
      pos += 30 + nome + tamanho;
      arquivos++;
    }
    expect(arquivos).toBe(5 + 5);
  });

  it('XLSX: ajudas', () => {
    expect([0, 25, 26, 27, 701, 702].map(letraDaColuna)).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
      'ZZ',
      'AAA',
    ]);
    expect(serieExcel('2000-01-01')).toBe(36526);
    expect(xml('a<b & "c"\u0001')).toBe('a&lt;b &amp; &quot;c&quot;');
    const usados = new Set<string>();
    expect(nomeDeAba('Tabela: [x]/y', usados)).toBe('Tabela   x  y');
    const longo = 'Um título muito comprido demais para uma aba';
    expect(nomeDeAba(longo, usados)).toHaveLength(31);
    expect(nomeDeAba(longo, usados)).toMatch(/ \(2\)$/);
    expect(nomeDeAba('', usados)).toBe('Tabela');
  });

  it('PDF: estrutura válida, xref certo, acentos em WinAnsi, várias páginas', () => {
    const r1 = gerar('leitos', { de: '2025-12-08', ate: '2026-12-07' });
    const bytes = relatorioEmPdf(r1);
    const texto = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
    expect(texto.startsWith('%PDF-1.4')).toBe(true);
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(texto)![1]);
    expect(texto.slice(xref, xref + 4)).toBe('xref');
    const entradas = [...texto.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    entradas.forEach((pos, k) => expect(texto.slice(pos).startsWith(`${k + 1} 0 obj`)).toBe(true));
    const paginas = Number(/\/Count (\d+)/.exec(texto)![1]);
    expect(paginas).toBeGreaterThan(5);
    expect(texto).toContain(`(P\\341gina 1 de ${paginas})`);
    expect(texto).toContain('/Encoding /WinAnsiEncoding');
  });

  it('PDF: texto escapado, largura e corte', () => {
    expect(literalPdf('a(b)c\\')).toBe('(a\\(b\\)c\\\\)');
    expect(literalPdf('ção — €')).toBe('(\\347\\343o \\227 \\200)');
    expect(literalPdf('漢')).toBe('(?)');
    expect(larguraTexto('ab', 10)).toBeCloseTo(11.12);
    expect(larguraTexto('á', 10)).toBe(larguraTexto('a', 10));
    expect(larguraTexto('AB', 10, true)).toBeCloseTo(14.44);
    expect(caber('curto', 100, 10)).toBe('curto');
    expect(caber('um texto bem comprido', 40, 10)).toMatch(/…$/);
    expect(quebrar('uma frase com várias palavras', 50, 10).length).toBeGreaterThan(1);
  });

  it('exportarRelatorio: nome, tipo e conteúdo dos três formatos', () => {
    const csv = exportarRelatorio(r, 'csv');
    expect(csv.nome).toBe('relatorio-farmacia-2026-11-08-a-2026-12-07.csv');
    expect(csv.tipoMime).toBe('text/csv; charset=utf-8');
    expect(Array.from(csv.conteudo.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(exportarRelatorio(r, 'xlsx').tipoMime).toMatch(/spreadsheetml/);
    expect(exportarRelatorio(r, 'pdf').tipoMime).toBe('application/pdf');
    expect(nomeDoArquivo({ tipo: 'agenda', de: '2026-01-01', ate: '2026-01-31' }, 'pdf')).toBe(
      'relatorio-agenda-2026-01-01-a-2026-01-31.pdf',
    );
  });

  it('PDF de tabela vazia mostra o aviso', () => {
    const vazio = gerarRelatorio('agenda', {}, { medicos, consultas: [] }, MOMENTO);
    const texto = Array.from(relatorioEmPdf(vazio), (b) => String.fromCharCode(b)).join('');
    expect(texto).toContain('Nenhum registro no per\\355odo');
  });
});

describe('36.T.3 desempenho: 1 ano de dados em menos de 3 s por relatório', () => {
  it('com 15 mil internações, 60 mil atendimentos, 80 mil consultas e 150 mil movimentações', () => {
    const inicio = new Date('2025-12-08T00:00:00-03:00').getTime();
    const ano = 365 * 86_400_000;
    let semente = 42;
    const rand = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
    const iso = (t: number) => new Date(t).toISOString();
    const muitosLeitos = Array.from({ length: 300 }, (_, k) =>
      leito(`L-${k}`, k < 60 ? 'uti' : 'enf', rand() < 0.7 ? 'ocupado' : 'livre'),
    );
    const muitasInternacoes = Array.from({ length: 15_000 }, (_, k) => {
      const t = inicio + rand() * ano;
      const fim = t + (1 + rand() * 10) * 86_400_000;
      const encerrada = fim < MOMENTO.getTime();
      return internacao(`i${k}`, {
        leitoId: `L-${k % 300}`,
        inicio: iso(t),
        ...(encerrada
          ? {
              status: 'encerrada' as const,
              alta: { tipo: 'melhorada' as const, em: iso(fim), registradaEm: iso(fim) },
            }
          : {}),
        diagnostico: cid('J18.9', 'Pneumonia não especificada'),
        ...(k % 5 === 0
          ? {
              eventos: [
                {
                  tipo: 'transferida' as const,
                  em: iso(t + 3_600_000),
                  autor: 'x',
                  de: `L-${k % 300}`,
                  para: `L-${(k + 1) % 300}`,
                },
              ],
            }
          : {}),
      });
    });
    const cores = ['vermelho', 'laranja', 'amarelo', 'verde', 'azul'] as const;
    const muitosAtendimentos = Array.from({ length: 60_000 }, (_, k) => {
      const t = inicio + rand() * ano;
      return atendimento(`a${k}`, {
        risco: cores[k % 5],
        chegadaEm: iso(t),
        prazo: iso(t + 3_600_000),
        eventos: [{ tipo: 'chamado', em: iso(t + rand() * 7_200_000), autor: 'x' }],
        desfecho: desfecho('alta', '2026-01-01T00:00'),
        diagnostico: cid('R07.4', 'Dor torácica, não especificada'),
      });
    });
    const muitasConsultas = Array.from({ length: 80_000 }, (_, k) =>
      consulta(
        `c${k}`,
        k % 2 ? 'med-1' : 'med-2',
        (['concluida', 'faltou', 'cancelada'] as const)[k % 3],
        '2026-06-01T09:00',
        `Motivo ${k % 40}`,
      ),
    );
    const muitasMovimentacoes = Array.from(
      { length: 150_000 },
      (_, k) =>
        ({ ...movimentacoes[k % 6], id: `mv${k}`, em: iso(inicio + rand() * ano) }) as Movimentacao,
    );
    const dados: DadosRelatorio = {
      ...DADOS,
      leitos: muitosLeitos,
      internacoes: muitasInternacoes,
      atendimentos: muitosAtendimentos,
      consultas: muitasConsultas,
      movimentacoes: muitasMovimentacoes,
      dispensacoes: Array.from({ length: 20_000 }, (_, k) => ({
        ...dispensacoes[k % 2],
        id: `d${k}`,
        destino: { tipo: 'internacao' as const, id: `i${k % 15_000}` },
      })),
    };
    const f = { de: '2025-12-08', ate: '2026-12-07' };
    for (const tipo of ['leitos', 'emergencia', 'farmacia', 'agenda', 'diagnosticos'] as const) {
      const t0 = performance.now();
      const rel = gerarRelatorio(tipo, f, dados, MOMENTO, { tabelaCid });
      const ms = performance.now() - t0;
      expect(ms, `${tipo}: ${Math.round(ms)} ms`).toBeLessThan(3000);
      expect(rel.secoes.length).toBeGreaterThan(0);
    }
  }, 60_000);
});

describe('contrato e cliente', () => {
  it('o relatório gerado segue o contrato; filtros vazios somem', () => {
    for (const tipo of ['leitos', 'emergencia', 'farmacia', 'agenda', 'diagnosticos'] as const) {
      expect(esquemaRelatorio.safeParse(gerar(tipo)).success, tipo).toBe(true);
    }
    expect(filtrosRelatorio.parse({ de: '', ate: '2026-12-07', cor: 'azul', setorId: '' })).toEqual(
      {
        ate: '2026-12-07',
        cor: 'azul',
      },
    );
    expect(filtrosRelatorio.safeParse({ de: '07/12/2026' }).success).toBe(false);
    expect(filtrosRelatorio.safeParse({ lista: 'Z9' }).success).toBe(false);
    expect(consultaExportacao.safeParse({ formato: 'docx' }).success).toBe(false);
    expect(consultaExportacao.parse({ formato: 'pdf', lista: 'controlados' })).toEqual({
      formato: 'pdf',
      lista: 'controlados',
    });
  });

  it('o cliente pede o relatório com os filtros; a exportação é um endereço', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: {} }));
    await criarClienteRelatorios(transporte).gerar('farmacia', {
      de: '2026-12-01',
      lista: undefined,
      medicamentoId: '',
    });
    expect(transporte.mock.calls[0][0]).toMatchObject({
      metodo: 'GET',
      caminho: '/relatorios/farmacia',
      consulta: { de: '2026-12-01' },
    });
    expect(caminhoDaExportacao('leitos', { setorId: 'uti', de: '' }, 'xlsx')).toBe(
      '/relatorios/leitos/exportar?formato=xlsx&setorId=uti',
    );
  });
});
