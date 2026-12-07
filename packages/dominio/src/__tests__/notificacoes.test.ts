/**
 * Fase 37 (BL-44, D42, 37.T.1) — Notificações derivadas: cada situação gera um aviso só para os
 * perfis certos, sem dado clínico, com chave estável; preferências e leitura por usuário.
 */
import type { RequisicaoApi } from '../cliente/cadastros';
import { criarClienteNotificacoes } from '../cliente/notificacoes';
import { entradaLidas, listaNotificacoes, preferenciasNotificacao } from '../contrato/notificacoes';
import type {
  Atendimento,
  BloqueioAgenda,
  Consulta,
  Leito,
  Lote,
  Medicamento,
  Medico,
  SolicitacaoLeito,
} from '../types';
import {
  gerarNotificacoes,
  gruposDosPerfis,
  notificacoesDoUsuario,
  PERFIS_DO_GRUPO,
} from '../utils/notificacoes';
import { GRUPOS_NOTIFICACAO } from '../types/notificacao';
import { PERFIS } from '../permissoes';

const MOMENTO = new Date('2026-12-07T15:00:00-03:00');
const em = (s: string) => new Date(`${s}-03:00`).toISOString();
const base = (id: string, quando = '2026-12-01T08:00') => ({
  id,
  criadoEm: em(quando),
  atualizadoEm: em(quando),
  versao: 1,
});

const atendimentos = [
  {
    ...base('a1'),
    numero: 'E-0001',
    pacienteId: 'pac-ana',
    chegadaEm: em('2026-12-07T14:50'),
    modoChegada: 'samu',
    queixa: 'Dor torácica',
    risco: 'vermelho',
    prazo: em('2026-12-07T14:50'),
    triagens: [],
    reavaliacoes: [],
    status: 'aguardando_atendimento',
    eventos: [],
  },
  {
    ...base('a2'),
    numero: 'E-0002',
    provisorio: { descricao: 'Homem de camisa azul', sexo: 'masculino', idadeAproximada: 40 },
    chegadaEm: em('2026-12-07T14:00'),
    modoChegada: 'meios_proprios',
    queixa: 'Falta de ar',
    risco: 'amarelo',
    prazo: em('2026-12-07T15:00'),
    triagens: [
      {
        em: em('2026-12-07T14:05'),
        profissional: 'Enf. X',
        risco: 'amarelo',
        sinais: { spo2: 85 },
        autor: 'x',
      },
    ],
    reavaliacoes: [],
    status: 'em_atendimento',
    eventos: [],
  },
] as unknown as Atendimento[];
const pacientes = new Map([
  ['pac-ana', { id: 'pac-ana', nome: 'Ana Souza', dataNascimento: '1980-01-01' } as never],
]);
const leitos = [
  {
    ...base('l1'),
    codigo: 'ENF-01',
    setorId: 'enfermaria',
    perfil: 'adulto',
    isolamento: false,
    status: 'higienizacao',
    desde: em('2026-12-07T12:00'),
    higienizacao: { tipo: 'terminal' },
  },
] as Leito[];
const solicitacao = (id: string, prioridade: SolicitacaoLeito['prioridade'], status = 'pendente') =>
  ({
    ...base(id, '2026-12-07T13:00'),
    origem: 'emergencia',
    pacienteId: 'pac-ana',
    setorDesejado: 'uti',
    precaucao: 'padrao',
    motivo: 'Infarto agudo',
    prioridade,
    status,
    autor: 'x',
  }) as SolicitacaoLeito;
const solicitacoes = [
  solicitacao('s1', 'laranja'),
  solicitacao('s2', 'vermelho'),
  solicitacao('s3', 'verde', 'reservada'),
];
const medicamento = (id: string, nome: string, estoqueMinimo: number, ativo = true) =>
  ({
    ...base(id),
    nome,
    principioAtivo: nome,
    concentracao: '10 mg',
    forma: 'comprimido',
    unidade: 'comprimido',
    estoqueMinimo,
    ativo,
  }) as Medicamento;
const medicamentos = [
  medicamento('m1', 'Dipirona', 20),
  medicamento('m2', 'Morfina', 5),
  medicamento('m3', 'Omeprazol', 10),
  medicamento('m4', 'Inativo', 10, false),
];
const lote = (
  id: string,
  medicamentoId: string,
  quantidadeAtual: number,
  validade = '2027-12-31',
) =>
  ({
    ...base(id, '2026-12-03T10:00'),
    medicamentoId,
    numero: id.toUpperCase(),
    validade,
    quantidadeInicial: 100,
    quantidadeAtual,
    entradaEm: em('2026-11-01T10:00'),
    saldoArquivado: 0,
  }) as Lote;
const lotes = [
  lote('l-a', 'm1', 12),
  lote('l-b', 'm3', 50),
  lote('l-c', 'm3', 7, '2026-12-01'),
  lote('l-d', 'm3', 0, '2026-11-01'),
];
const medicos = [{ ...base('med-1'), nome: 'Helena Duarte', tratamento: 'Dra.' }] as Medico[];
const bloqueio = (id: string, medicoId: string | null, fim = '2026-12-20T00:00') =>
  ({
    ...base(id, '2026-12-05T09:00'),
    medicoId,
    inicio: em('2026-12-10T00:00'),
    fim: em(fim),
    motivo: 'ferias',
    autor: 'x',
  }) as BloqueioAgenda;
const consulta = (id: string, medicoId: string, quando: string) =>
  ({
    ...base(id),
    pacienteId: 'pac-ana',
    medicoId,
    departamentoId: 'cardiologia',
    inicio: em(quando),
    duracaoMin: 30,
    tipo: 'retorno',
    status: 'agendada',
    eventos: [],
  }) as Consulta;

const DADOS = {
  atendimentos,
  pacientes,
  leitos,
  solicitacoes,
  medicamentos,
  lotes,
  medicos,
  bloqueios: [
    bloqueio('b1', 'med-1'),
    bloqueio('b2', null),
    bloqueio('b3', 'med-1', '2026-12-06T00:00'),
  ],
  consultas: [
    consulta('c1', 'med-1', '2026-12-11T09:00'),
    consulta('c2', 'med-1', '2026-12-12T09:00'),
    consulta('c3', 'med-2', '2026-12-25T09:00'),
  ],
};
const todas = gerarNotificacoes(DADOS, GRUPOS_NOTIFICACAO, MOMENTO);
const por = (chave: string) => todas.find((n) => n.chave === chave)!;

describe('quem recebe (D42)', () => {
  it('cada grupo vai para os perfis que cuidam daquilo', () => {
    expect(gruposDosPerfis(['enfermagem'])).toEqual(['emergencia']);
    expect(gruposDosPerfis(['medico'])).toEqual(['emergencia']);
    expect(gruposDosPerfis(['nir'])).toEqual(['leitos', 'pedidos_leito']);
    expect(gruposDosPerfis(['gestao'])).toEqual(['leitos']);
    expect(gruposDosPerfis(['farmacia'])).toEqual(['estoque']);
    expect(gruposDosPerfis(['recepcao'])).toEqual(['agenda']);
    expect(gruposDosPerfis(['administrador'])).toEqual([]);
    expect(gruposDosPerfis([...PERFIS])).toEqual([...GRUPOS_NOTIFICACAO]);
    for (const g of GRUPOS_NOTIFICACAO) expect(PERFIS_DO_GRUPO[g].length).toBeGreaterThan(0);
  });
});

describe('BL-44.1 gerar (derivadas, sem duplicar)', () => {
  it('alertas da emergência (A12): vermelho e sinais são obrigatórios; sinais sem dizer quais', () => {
    expect(por('alerta-vermelho-a1')).toMatchObject({
      grupo: 'emergencia',
      prioridade: 'alta',
      obrigatoria: true,
      link: '/emergencia/a1',
    });
    expect(por('alerta-sinais-a2')).toMatchObject({
      grupo: 'emergencia',
      titulo: 'Sinais vitais de atenção',
      obrigatoria: true,
      link: '/emergencia/a2',
    });
  });

  it('37.1.2: nenhum texto traz nome de paciente, queixa, motivo ou sinal', () => {
    const texto = JSON.stringify(todas);
    for (const proibido of [
      'Ana Souza',
      'Homem de camisa',
      'Dor torácica',
      'Falta de ar',
      'Infarto',
      'SpO',
      'Saturação',
    ]) {
      expect(texto).not.toContain(proibido);
    }
  });

  it('leitos: higienização atrasada leva ao leito', () => {
    expect(por('alerta-higienizacao-l1')).toMatchObject({
      grupo: 'leitos',
      prioridade: 'baixa',
      obrigatoria: false,
      link: '/leitos/l1',
    });
  });

  it('pedidos de leito pendentes: vermelho é obrigatório; o reservado não avisa', () => {
    expect(por('pedido-s1')).toMatchObject({
      grupo: 'pedidos_leito',
      prioridade: 'media',
      titulo: 'Pedido de leito para UTI',
      local: 'prioridade laranja',
      link: '/leitos',
    });
    expect(por('pedido-s2')).toMatchObject({ prioridade: 'alta', obrigatoria: true });
    expect(todas.some((n) => n.chave === 'pedido-s3')).toBe(false);
  });

  it('estoque: baixo, zerado (obrigatório) e lote vencido com saldo', () => {
    expect(por('estoque-m1-baixo')).toMatchObject({
      grupo: 'estoque',
      prioridade: 'media',
      titulo: 'Estoque baixo: Dipirona 10 mg',
      local: 'Disponível: 12 (mínimo 20)',
      link: '/farmacia/medicamentos/m1',
      desde: em('2026-12-03T10:00'),
    });
    expect(por('estoque-m2-zerado')).toMatchObject({ prioridade: 'alta', obrigatoria: true });
    expect(por('vencido-l-c')).toMatchObject({
      titulo: 'Lote L-C vencido com saldo: Omeprazol 10 mg',
      local: 'Saldo: 7',
      desde: em('2026-12-02T00:00'),
      link: '/farmacia/vencimentos',
    });
    const chaves = todas.map((n) => n.chave);
    expect(chaves).not.toContain('estoque-m3-baixo'); // 50 disponíveis, mínimo 10
    expect(chaves.some((c) => c.includes('m4'))).toBe(false); // inativo
    expect(chaves).not.toContain('vencido-l-d'); // sem saldo
  });

  it('agenda: bloqueio vigente com consultas atingidas', () => {
    expect(por('bloqueio-b1')).toMatchObject({
      grupo: 'agenda',
      titulo: '2 consultas em período bloqueado',
      local: 'Dra. Helena Duarte',
      link: '/consultas/bloqueios?bloqueio=b1',
    });
    expect(por('bloqueio-b2')).toMatchObject({
      titulo: '2 consultas em período bloqueado',
      local: 'Hospital todo',
    });
    expect(todas.some((n) => n.chave === 'bloqueio-b3')).toBe(false); // já terminou
  });

  it('ordem: alta primeiro, depois a mais recente; só os grupos pedidos', () => {
    expect(todas.findIndex((n) => n.prioridade !== 'alta')).toBe(
      todas.filter((n) => n.prioridade === 'alta').length,
    );
    expect(gerarNotificacoes(DADOS, ['estoque'], MOMENTO).map((n) => n.grupo)).toEqual([
      'estoque',
      'estoque',
      'estoque',
    ]);
    expect(gerarNotificacoes({}, GRUPOS_NOTIFICACAO, MOMENTO)).toEqual([]);
    // A mesma situação dá a mesma chave (não duplica entre as consultas a cada 30 s).
    expect(gerarNotificacoes(DADOS, GRUPOS_NOTIFICACAO, MOMENTO).map((n) => n.chave)).toEqual(
      todas.map((n) => n.chave),
    );
  });
});

describe('BL-44.2–44.4 lista do usuário', () => {
  it('só os grupos do perfil; desligado some, menos as obrigatórias; lida pela chave', () => {
    const farmacia = notificacoesDoUsuario(todas, {
      grupos: ['estoque'],
      desligados: ['estoque'],
      lidas: new Set(),
    });
    expect(farmacia.itens.map((n) => n.chave)).toEqual(['estoque-m2-zerado']);
    const nir = notificacoesDoUsuario(todas, {
      grupos: ['leitos', 'pedidos_leito'],
      desligados: [],
      lidas: new Set(['pedido-s1']),
    });
    expect(nir.itens.map((n) => [n.chave, n.lida])).toEqual([
      ['pedido-s2', false],
      ['pedido-s1', true],
      ['alerta-higienizacao-l1', false],
    ]);
    expect(nir.naoLidas).toBe(2);
    expect(listaNotificacoes.safeParse(nir).success).toBe(true);
    expect(notificacoesDoUsuario(todas, { grupos: [], desligados: [], lidas: new Set() })).toEqual({
      itens: [],
      naoLidas: 0,
    });
  });
});

describe('contrato e cliente', () => {
  it('marcar como lidas: chaves ou todas; preferências sem repetir', () => {
    expect(entradaLidas.parse({ chaves: ['a'] })).toEqual({ chaves: ['a'] });
    expect(entradaLidas.parse({ todas: true })).toEqual({ todas: true });
    expect(entradaLidas.safeParse({ chaves: [] }).success).toBe(false);
    expect(entradaLidas.safeParse({ todas: false }).success).toBe(false);
    expect(entradaLidas.safeParse({ chaves: ['a'], todas: true }).success).toBe(false);
    expect(preferenciasNotificacao.parse({ desligados: ['agenda', 'agenda'] })).toEqual({
      desligados: ['agenda'],
    });
    expect(preferenciasNotificacao.safeParse({ desligados: ['outro'] }).success).toBe(false);
  });

  it('o cliente chama as quatro rotas', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: {} }));
    const c = criarClienteNotificacoes(transporte);
    await c.listar();
    await c.marcarLidas({ todas: true });
    await c.preferencias();
    await c.salvarPreferencias({ desligados: ['agenda'] });
    expect(transporte.mock.calls.map(([r]) => [r.metodo, r.caminho, r.corpo])).toEqual([
      ['GET', '/notificacoes', undefined],
      ['POST', '/notificacoes/lidas', { todas: true }],
      ['GET', '/notificacoes/preferencias', undefined],
      ['PUT', '/notificacoes/preferencias', { desligados: ['agenda'] }],
    ]);
  });
});
