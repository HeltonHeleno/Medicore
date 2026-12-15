/** Fase 50 (BL-31, D53) — Painel de chamada: últimas 5 chamadas, sem dado pessoal; espera por cor. */
import { esquemaChamar } from '../schemas/emergencia';
import type { Atendimento, EventoAtendimento } from '../types';
import { atendimentoDoPainel, painelChamada } from '../utils/painel-chamada';

const AGORA = new Date('2026-11-09T12:40:00.000Z');
const min = (m: number) => new Date(AGORA.getTime() - m * 60_000).toISOString();

const atendimento = (n: number, extra: Partial<Atendimento> = {}): Atendimento =>
  ({
    id: `at-${n}`,
    numero: `E-${String(n).padStart(4, '0')}`,
    chegadaEm: min(120),
    modoChegada: 'meios_proprios',
    queixa: 'Dor torácica intensa',
    risco: 'amarelo',
    triagens: [],
    reavaliacoes: [],
    status: 'em_atendimento',
    eventos: [],
    provisorio: undefined,
    pacienteId: 'p-1',
    criadoEm: min(120),
    atualizadoEm: min(1),
    versao: 1,
    ...extra,
  }) as Atendimento;

const chamado = (m: number, sala?: string): EventoAtendimento => ({
  tipo: 'chamado',
  em: min(m),
  autor: 'Ana',
  medicoId: 'med-1',
  ...(sala ? { sala } : {}),
});

describe('painelChamada', () => {
  it('as 5 mais recentes primeiro, só com número e sala (D53)', () => {
    const lista = Array.from({ length: 7 }, (_, i) =>
      atendimento(i + 1, { eventos: [chamado(70 - i * 10, `Consultório ${i + 1}`)] }),
    );
    const p = painelChamada(lista, AGORA);
    expect(p.chamadas.map((c) => c.numero)).toEqual([
      'E-0007',
      'E-0006',
      'E-0005',
      'E-0004',
      'E-0003',
    ]);
    expect(p.chamadas[0]).toEqual({
      chave: `E-0007:${min(10)}`,
      numero: 'E-0007',
      sala: 'Consultório 7',
      em: min(10),
    });
    // A cor só aparece na espera média por cor, nunca na chamada de alguém.
    const texto = JSON.stringify(p.chamadas);
    for (const proibido of ['Dor torácica', 'p-1', 'pacienteId', 'queixa', 'amarelo"', 'Ana']) {
      expect(texto.includes(proibido), proibido).toBe(false);
    }
  });

  it('fora: chamadas sem sala ou com mais de 12 h (adiantada de outro relógio entra)', () => {
    const p = painelChamada(
      [
        atendimento(1, { eventos: [chamado(5)] }),
        atendimento(2, { eventos: [chamado(13 * 60, 'Consultório 1')] }),
        atendimento(3, { eventos: [chamado(-5, 'Consultório 2')] }),
        atendimento(4, { eventos: [chamado(30, 'Consultório 3'), chamado(3, 'Consultório 4')] }),
      ],
      AGORA,
    );
    expect(p.chamadas.map((c) => [c.numero, c.sala])).toEqual([
      ['E-0003', 'Consultório 2'],
      ['E-0004', 'Consultório 4'],
      ['E-0004', 'Consultório 3'],
    ]);
  });

  it('espera média por cor (a do Painel) e quantos aguardam', () => {
    const p = painelChamada(
      [
        atendimento(1, {
          risco: 'verde',
          chegadaEm: min(100),
          eventos: [chamado(40, 'Consultório 1')],
        }),
        atendimento(2, {
          risco: 'verde',
          chegadaEm: min(60),
          eventos: [chamado(40, 'Consultório 1')],
        }),
        atendimento(3, { risco: 'verde', status: 'aguardando_atendimento' }),
        atendimento(4, { risco: 'vermelho', status: 'aguardando_atendimento' }),
      ],
      AGORA,
    );
    expect(p.esperas.find((e) => e.cor === 'verde')).toEqual({
      cor: 'verde',
      mediaMin: 40,
      aguardando: 1,
    });
    expect(p.esperas.find((e) => e.cor === 'vermelho')).toEqual({
      cor: 'vermelho',
      mediaMin: null,
      aguardando: 1,
    });
    expect(p.esperas.map((e) => e.cor)).toEqual([
      'vermelho',
      'laranja',
      'amarelo',
      'verde',
      'azul',
    ]);
    expect(p.geradoEm).toBe(AGORA.toISOString());
  });

  it('o que entra na conta: aguardando ou chegou nas últimas 24 h', () => {
    expect(atendimentoDoPainel(atendimento(1, { chegadaEm: min(25 * 60) }), AGORA)).toBe(false);
    expect(
      atendimentoDoPainel(
        atendimento(1, { chegadaEm: min(25 * 60), status: 'aguardando_atendimento' }),
        AGORA,
      ),
    ).toBe(true);
    expect(atendimentoDoPainel(atendimento(1), AGORA)).toBe(true);
  });

  it('esquema do chamado: a sala é da lista', () => {
    expect(esquemaChamar.safeParse({ medicoId: 'm', sala: 'Consultório 2' }).success).toBe(true);
    expect(esquemaChamar.safeParse({ medicoId: 'm' }).success).toBe(true);
    expect(esquemaChamar.safeParse({ medicoId: 'm', sala: 'Banheiro' }).success).toBe(false);
  });
});
