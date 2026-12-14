/** Fase 44 (BL-12, D47) — Lista de espera (A25, vagas liberadas) e encaixe (R-EN1, R-EN2). */
import { definirParametrosEmVigor } from '../config/registro-parametros';
import { esquemaAgendamento } from '../schemas/consulta';
import { esquemaEspera, esquemaSaidaEspera } from '../schemas/espera';
import type { BloqueioAgenda, Consulta, ItemEspera } from '../types';
import { instanteNoFuso } from '../utils/datas';
import { consultasSobrepostas, encaixeEmBloqueio, encaixesDoDia } from '../utils/encaixe';
import {
  compararEspera,
  diasEsperando,
  pedidoRepetido,
  pedidosAtendidos,
  periodoDoInstante,
  situacaoEspera,
  sugerirParaVaga,
  vagasLiberadas,
  venceEm,
} from '../utils/espera';
import { gerarNotificacoes } from '../utils/notificacoes';

const AGORA = new Date('2026-11-09T09:00:00-03:00');
const em = (data: string, hora: string) => instanteNoFuso(data, hora).toISOString();

const item = (extra: Partial<ItemEspera> = {}): ItemEspera => ({
  id: 'esp-1',
  versao: 1,
  criadoEm: em('2026-11-01', '10:00'),
  atualizadoEm: em('2026-11-01', '10:00'),
  pacienteId: 'pac-a',
  medicoId: 'med-1',
  departamentoId: 'cardiologia',
  periodos: ['manha', 'tarde'],
  prioridade: 'normal',
  autor: 'Recepção',
  ...extra,
});

const consulta = (extra: Partial<Consulta> = {}): Consulta => ({
  id: 'con-1',
  versao: 1,
  criadoEm: em('2026-11-01', '10:00'),
  atualizadoEm: em('2026-11-01', '10:00'),
  pacienteId: 'pac-x',
  medicoId: 'med-1',
  departamentoId: 'cardiologia',
  inicio: em('2026-11-12', '10:00'),
  duracaoMin: 30,
  tipo: 'primeira_vez',
  status: 'agendada',
  eventos: [{ tipo: 'agendada', em: em('2026-11-01', '10:00') }],
  ...extra,
});

const cancelada = (extra: Partial<Consulta> = {}) =>
  consulta({
    status: 'cancelada',
    eventos: [
      { tipo: 'agendada', em: em('2026-11-01', '10:00') },
      { tipo: 'cancelada', em: em('2026-11-08', '15:00'), detalhe: 'Paciente desmarcou' },
    ],
    ...extra,
  });

afterEach(() => definirParametrosEmVigor({}));

describe('situação na lista (BL-12.4)', () => {
  it('aguardando até a validade; vencida depois; encerrada ao sair', () => {
    const i = item();
    expect(venceEm(i)).toBe('2027-01-30');
    expect(situacaoEspera(i, AGORA)).toBe('aguardando');
    expect(situacaoEspera(i, new Date('2027-01-31T12:00:00-03:00'))).toBe('vencida');
    definirParametrosEmVigor({ 'agenda.esperaValidadeDias': 7 });
    expect(situacaoEspera(i, AGORA)).toBe('vencida');
    expect(
      situacaoEspera(
        { ...i, saida: { motivo: 'desistiu', em: AGORA.toISOString(), autor: 'x' } },
        AGORA,
      ),
    ).toBe('encerrada');
    expect(diasEsperando(i, AGORA)).toBe(8);
    expect(
      diasEsperando(
        { ...i, saida: { motivo: 'outro', em: em('2026-11-03', '08:00'), autor: 'x' } },
        AGORA,
      ),
    ).toBe(2);
  });

  it('R-LE1: pedido repetido só se ainda aguarda, pelo mesmo médico ou departamento', () => {
    const lista = [item(), item({ id: 'esp-2', medicoId: null, departamentoId: 'pediatria' })];
    expect(
      pedidoRepetido(
        lista,
        { pacienteId: 'pac-a', medicoId: 'med-1', departamentoId: 'cardiologia' },
        AGORA,
      )?.id,
    ).toBe('esp-1');
    expect(
      pedidoRepetido(
        lista,
        { pacienteId: 'pac-a', medicoId: null, departamentoId: 'pediatria' },
        AGORA,
      )?.id,
    ).toBe('esp-2');
    expect(
      pedidoRepetido(
        lista,
        { pacienteId: 'pac-a', medicoId: null, departamentoId: 'cardiologia' },
        AGORA,
      ),
    ).toBeUndefined();
    expect(
      pedidoRepetido(
        lista,
        { pacienteId: 'pac-b', medicoId: 'med-1', departamentoId: 'cardiologia' },
        AGORA,
      ),
    ).toBeUndefined();
    definirParametrosEmVigor({ 'agenda.esperaValidadeDias': 7 });
    expect(
      pedidoRepetido(
        lista,
        { pacienteId: 'pac-a', medicoId: 'med-1', departamentoId: 'cardiologia' },
        AGORA,
      ),
    ).toBeUndefined();
  });

  it('ao agendar, saem os pedidos do paciente que a consulta atende', () => {
    const lista = [
      item(),
      item({ id: 'esp-2', medicoId: null }),
      item({ id: 'esp-3', medicoId: 'med-2' }),
      item({ id: 'esp-4', pacienteId: 'pac-b' }),
      item({ id: 'esp-5', saida: { motivo: 'desistiu', em: AGORA.toISOString(), autor: 'x' } }),
    ];
    const atendidos = pedidosAtendidos(lista, {
      pacienteId: 'pac-a',
      medicoId: 'med-1',
      departamentoId: 'cardiologia',
    });
    expect(atendidos.map((i) => i.id)).toEqual(['esp-1', 'esp-2']);
  });
});

describe('A25 — sugestão para um horário liberado', () => {
  const vaga = {
    medicoId: 'med-1',
    departamentoId: 'cardiologia',
    inicio: em('2026-11-12', '10:00'),
    pacienteId: 'pac-x',
  };

  it('compatíveis em ordem de prioridade e de espera; período, médico e situação conferidos', () => {
    const lista = [
      item({ id: 'normal-antigo', pacienteId: 'p1', criadoEm: em('2026-10-01', '08:00') }),
      item({
        id: 'urgente',
        pacienteId: 'p2',
        prioridade: 'urgente',
        criadoEm: em('2026-11-08', '08:00'),
      }),
      item({ id: 'alta', pacienteId: 'p3', prioridade: 'alta' }),
      item({ id: 'normal-novo', pacienteId: 'p4', criadoEm: em('2026-11-05', '08:00') }),
      item({ id: 'departamento', pacienteId: 'p5', medicoId: null }),
      item({ id: 'so-tarde', pacienteId: 'p6', periodos: ['tarde'] }),
      item({ id: 'outro-medico', pacienteId: 'p7', medicoId: 'med-2' }),
      item({ id: 'outro-depto', pacienteId: 'p8', medicoId: null, departamentoId: 'pediatria' }),
      item({
        id: 'saiu',
        pacienteId: 'p9',
        saida: { motivo: 'desistiu', em: AGORA.toISOString(), autor: 'x' },
      }),
      item({ id: 'quem-cancelou', pacienteId: 'pac-x' }),
      item({ id: 'vencido', pacienteId: 'p10', criadoEm: em('2026-01-01', '08:00') }),
    ];
    expect(sugerirParaVaga(lista, vaga, AGORA).map((i) => i.id)).toEqual([
      'urgente',
      'alta',
      'normal-antigo',
      'departamento',
      'normal-novo',
    ]);
    expect(
      sugerirParaVaga(lista, { ...vaga, inicio: em('2026-11-12', '14:00') }, AGORA).map(
        (i) => i.id,
      ),
    ).toContain('so-tarde');
    expect(periodoDoInstante(em('2026-11-12', '11:55'))).toBe('manha');
    expect(periodoDoInstante(em('2026-11-12', '12:00'))).toBe('tarde');
    expect(compararEspera(item({ id: 'a' }), item({ id: 'b' }))).toBeLessThan(0);
  });
});

describe('vagas liberadas (BL-12.3)', () => {
  it('cancelada no futuro e o horário antigo do reagendamento, se ainda livres', () => {
    const reag = consulta({
      id: 'con-r',
      inicio: em('2026-11-13', '15:00'),
      eventos: [
        { tipo: 'agendada', em: em('2026-11-01', '10:00') },
        {
          tipo: 'reagendada',
          em: em('2026-11-08', '16:00'),
          de: em('2026-11-12', '11:00'),
          para: em('2026-11-13', '15:00'),
        },
      ],
    });
    const vagas = vagasLiberadas([cancelada(), reag], AGORA);
    expect(vagas).toEqual([
      expect.objectContaining({
        consultaId: 'con-1',
        inicio: em('2026-11-12', '10:00'),
        causa: 'cancelada',
        em: em('2026-11-08', '15:00'),
      }),
      expect.objectContaining({
        consultaId: 'con-r',
        inicio: em('2026-11-12', '11:00'),
        causa: 'reagendada',
      }),
    ]);
  });

  it('não é vaga: passado, já ocupado, encaixe, bloqueio, médico inativo, fora da grade', () => {
    const ocupante = consulta({
      id: 'con-2',
      inicio: em('2026-11-12', '10:15'),
      encaixe: { justificativa: 'pedido do médico' },
    });
    expect(vagasLiberadas([cancelada(), ocupante], AGORA)).toEqual([]);
    expect(vagasLiberadas([cancelada({ inicio: em('2026-11-08', '10:00') })], AGORA)).toEqual([]);
    expect(vagasLiberadas([cancelada({ encaixe: { justificativa: 'x' } })], AGORA)).toEqual([]);
    const bloqueio: BloqueioAgenda = {
      id: 'b',
      versao: 1,
      criadoEm: AGORA.toISOString(),
      atualizadoEm: AGORA.toISOString(),
      medicoId: null,
      inicio: em('2026-11-12', '00:00'),
      fim: em('2026-11-13', '00:00'),
      motivo: 'feriado',
      autor: 'x',
    };
    expect(vagasLiberadas([cancelada()], AGORA, { bloqueios: [bloqueio] })).toEqual([]);
    expect(vagasLiberadas([cancelada()], AGORA, { ativos: new Set(['med-2']) })).toEqual([]);
    const semQuinta = { duracaoPadraoMin: 30, semana: [[], [], [], [], [], [], []] } as never;
    expect(
      vagasLiberadas([cancelada()], AGORA, { disponibilidades: new Map([['med-1', semQuinta]]) }),
    ).toEqual([]);
  });

  it('o mesmo horário aparece uma vez, com a liberação mais recente', () => {
    const a = cancelada({ id: 'con-a' });
    const b = cancelada({
      id: 'con-b',
      eventos: [{ tipo: 'cancelada', em: em('2026-11-09', '08:00') }],
    });
    expect(vagasLiberadas([a, b], AGORA).map((v) => v.consultaId)).toEqual(['con-b']);
  });

  it('vira notificação da agenda só com alguém compatível na lista, sem dado clínico', () => {
    const medicos = [
      {
        id: 'med-1',
        nome: 'Paulo Mendes',
        tratamento: 'dr',
        ativo: true,
        disponibilidade: undefined,
      },
    ] as never;
    const sem = gerarNotificacoes(
      { consultas: [cancelada()], medicos, espera: [] },
      ['agenda'],
      AGORA,
    );
    expect(sem).toEqual([]);
    const com = gerarNotificacoes(
      {
        consultas: [cancelada()],
        medicos,
        espera: [item(), item({ id: 'esp-2', pacienteId: 'pac-b' })],
      },
      ['agenda'],
      AGORA,
    );
    expect(com).toEqual([
      expect.objectContaining({
        chave: `vaga-med-1-${em('2026-11-12', '10:00')}`,
        grupo: 'agenda',
        titulo: 'Horário liberado: 2 pacientes na lista de espera',
        link: '/consultas/espera?vaga=con-1',
        obrigatoria: false,
      }),
    ]);
    expect(com[0]!.local).toContain('12/11/2026');
    expect(
      gerarNotificacoes(
        { consultas: [cancelada()], medicos, espera: [item()] },
        ['estoque'],
        AGORA,
      ),
    ).toEqual([]);
  });
});

describe('encaixe (R-EN1, R-EN2)', () => {
  it('bloqueio, contagem do dia e sobreposição', () => {
    const b = {
      inicio: new Date(em('2026-11-12', '09:00')).getTime(),
      fim: new Date(em('2026-11-12', '12:00')).getTime(),
    };
    expect(encaixeEmBloqueio(em('2026-11-12', '11:45'), 30, [b])).toBe(true);
    expect(encaixeEmBloqueio(em('2026-11-12', '12:00'), 30, [b])).toBe(false);
    const lista = [
      consulta({ id: 'e1', encaixe: { justificativa: 'x' } }),
      consulta({ id: 'e2', encaixe: { justificativa: 'x' }, status: 'cancelada' }),
      consulta({ id: 'e3', encaixe: { justificativa: 'x' }, inicio: em('2026-11-13', '10:00') }),
      consulta({ id: 'e4', encaixe: { justificativa: 'x' }, medicoId: 'med-2' }),
      consulta({ id: 'r1' }),
    ];
    expect(encaixesDoDia(lista, 'med-1', '2026-11-12')).toBe(1);
    expect(encaixesDoDia(lista, 'med-1', '2026-11-12', 'e1')).toBe(0);
    expect(
      consultasSobrepostas(lista, 'med-1', em('2026-11-12', '10:15'), 15).map((c) => c.id),
    ).toEqual(['e1', 'r1']);
  });

  it('esquema: justificativa obrigatória só no encaixe', () => {
    const base = {
      pacienteId: 'p',
      medicoId: 'm',
      data: '2026-11-12',
      hora: '10:15',
      duracaoMin: 15,
      tipo: 'retorno',
    };
    expect(esquemaAgendamento.safeParse(base).success).toBe(true);
    const sem = esquemaAgendamento.safeParse({ ...base, encaixe: true, justificativaEncaixe: ' ' });
    expect(sem.success).toBe(false);
    expect(sem.error?.issues[0]?.path).toEqual(['justificativaEncaixe']);
    expect(
      esquemaAgendamento.safeParse({ ...base, encaixe: true, justificativaEncaixe: 'abc' }).success,
    ).toBe(false);
    expect(
      esquemaAgendamento.safeParse({
        ...base,
        encaixe: true,
        justificativaEncaixe: 'Pedido do médico',
      }).data,
    ).toMatchObject({ encaixe: true, justificativaEncaixe: 'Pedido do médico' });
  });
});

describe('esquemas da lista de espera', () => {
  it('médico ou departamento; períodos em ordem; motivo "outro" com detalhe', () => {
    const base = {
      pacienteId: 'p',
      medicoId: '',
      periodos: ['tarde', 'manha'],
      prioridade: 'alta',
    };
    const semDepto = esquemaEspera.safeParse(base);
    expect(semDepto.error?.issues[0]?.path).toEqual(['departamentoId']);
    expect(esquemaEspera.safeParse({ ...base, departamentoId: 'cardiologia' }).data).toMatchObject({
      medicoId: null,
      periodos: ['manha', 'tarde'],
    });
    expect(esquemaEspera.safeParse({ ...base, medicoId: 'm', periodos: [] }).success).toBe(false);
    expect(esquemaSaidaEspera.safeParse({ motivo: 'desistiu' }).success).toBe(true);
    expect(esquemaSaidaEspera.safeParse({ motivo: 'outro' }).error?.issues[0]?.path).toEqual([
      'detalhe',
    ]);
    expect(esquemaSaidaEspera.safeParse({ motivo: 'agendado' }).success).toBe(false);
  });
});
