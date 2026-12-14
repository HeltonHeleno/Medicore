/** Fase 43 (BL-11) — Contas das visões de semana e mês da agenda. */
import { describe, expect, it } from 'vitest';
import {
  agruparPorCelula,
  bloqueiosPorDia,
  chaveCelula,
  contarPorDia,
  diasDaSemana,
  horaParaSoltar,
  linhaDoInstante,
  linhasDaGrade,
  periodoDeContagemValido,
} from '../utils/calendario-agenda';
import { instanteNoFuso } from '../utils/datas';

const em = (data: string, hora: string) => instanteNoFuso(data, hora).toISOString();

describe('semana', () => {
  it('domingo a sábado da semana da data', () => {
    // 16/11/2026 é segunda-feira.
    expect(diasDaSemana('2026-11-16')).toEqual([
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
    ]);
    expect(diasDaSemana('2026-11-15')[0]).toBe('2026-11-15');
    expect(diasDaSemana('2026-11-21')[6]).toBe('2026-11-21');
  });

  it('a consulta cai na linha de 30 min em que começa, no fuso do hospital', () => {
    expect(linhaDoInstante(em('2026-11-16', '10:15'))).toBe('10:00');
    expect(linhaDoInstante(em('2026-11-16', '10:30'))).toBe('10:30');
    expect(linhaDoInstante(em('2026-11-16', '23:59'))).toBe('23:30');
    expect(linhaDoInstante(em('2026-11-16', '10:20'), 15)).toBe('10:15');
  });

  it('a grade vai de 07:00 a 19:00 e cresce para caber as consultas', () => {
    const padrao = linhasDaGrade([]);
    expect(padrao[0]).toBe('07:00');
    expect(padrao.at(-1)).toBe('18:30');
    expect(padrao).toHaveLength(24);
    const ampliada = linhasDaGrade([
      { inicio: em('2026-11-16', '06:10') },
      { inicio: em('2026-11-17', '20:45') },
    ]);
    expect(ampliada[0]).toBe('06:00');
    expect(ampliada.at(-1)).toBe('20:30');
  });

  it('agrupa por dia e linha, mantendo a ordem', () => {
    const cs = [
      { id: 'a', inicio: em('2026-11-16', '10:00') },
      { id: 'b', inicio: em('2026-11-16', '10:15') },
      { id: 'c', inicio: em('2026-11-17', '10:00') },
    ];
    const g = agruparPorCelula(cs);
    expect(g.get(chaveCelula('2026-11-16', '10:00'))!.map((c) => c.id)).toEqual(['a', 'b']);
    expect(g.get(chaveCelula('2026-11-17', '10:00'))!.map((c) => c.id)).toEqual(['c']);
    expect(g.size).toBe(2);
  });
});

describe('mês', () => {
  it('conta por dia, todos os dias do período (zeros incluídos)', () => {
    const r = contarPorDia(
      [
        { inicio: em('2026-11-16', '09:00'), status: 'agendada' },
        { inicio: em('2026-11-16', '23:30'), status: 'concluida' }, // ainda dia 16 no fuso
        { inicio: em('2026-11-18', '08:00'), status: 'cancelada' },
        { inicio: em('2026-11-30', '08:00'), status: 'agendada' }, // fora do período
      ],
      '2026-11-16',
      '2026-11-18',
    );
    expect(r).toEqual([
      { data: '2026-11-16', total: 2, agendadas: 1 },
      { data: '2026-11-17', total: 0, agendadas: 0 },
      { data: '2026-11-18', total: 1, agendadas: 0 },
    ]);
  });

  it('período da contagem: até 42 dias, início antes do fim', () => {
    expect(periodoDeContagemValido('2026-11-01', '2026-12-12')).toBe(true); // 42 dias
    expect(periodoDeContagemValido('2026-11-01', '2026-12-13')).toBe(false);
    expect(periodoDeContagemValido('2026-11-02', '2026-11-01')).toBe(false);
    expect(periodoDeContagemValido('2026-11-31', '2026-12-01')).toBe(false);
  });

  it('dias bloqueados: do hospital sempre; do médico só filtrado por ele; o do hospital vence', () => {
    const dias = ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'];
    const bloqueios = [
      // Feriado do hospital, dia 20 inteiro.
      {
        medicoId: null,
        inicio: em('2026-11-20', '00:00'),
        fim: em('2026-11-21', '00:00'),
        motivo: 'feriado' as const,
      },
      // Férias do médico, 19 à tarde até o fim do dia 21.
      {
        medicoId: 'm1',
        inicio: em('2026-11-19', '13:00'),
        fim: em('2026-11-22', '00:00'),
        motivo: 'ferias' as const,
      },
      // De outro médico: nunca aparece para m1.
      {
        medicoId: 'm2',
        inicio: em('2026-11-22', '08:00'),
        fim: em('2026-11-22', '12:00'),
        motivo: 'congresso' as const,
      },
    ];
    const semFiltro = bloqueiosPorDia(bloqueios, dias);
    expect([...semFiltro.keys()]).toEqual(['2026-11-20']);
    expect(semFiltro.get('2026-11-20')).toEqual({
      motivo: 'feriado',
      doHospital: true,
      diaInteiro: true,
    });

    const m1 = bloqueiosPorDia(bloqueios, dias, 'm1');
    expect(m1.get('2026-11-19')).toEqual({
      motivo: 'ferias',
      doHospital: false,
      diaInteiro: false,
    });
    expect(m1.get('2026-11-20')!.motivo).toBe('feriado');
    expect(m1.get('2026-11-21')).toEqual({ motivo: 'ferias', doHospital: false, diaInteiro: true });
    expect(m1.has('2026-11-22')).toBe(false); // fim é exclusivo
  });
});

describe('arrastar', () => {
  const horarios = [
    { hora: '10:00', livre: false },
    { hora: '10:20', livre: true },
    { hora: '10:40', livre: true },
    { hora: '11:00', livre: true },
  ];
  it('o primeiro livre que começa dentro da linha', () => {
    expect(horaParaSoltar(horarios, '10:00')).toBe('10:20');
    expect(horaParaSoltar(horarios, '10:30')).toBe('10:40');
    expect(horaParaSoltar(horarios, '11:00')).toBe('11:00');
    expect(horaParaSoltar(horarios, '09:30')).toBeNull();
    expect(horaParaSoltar([{ hora: '10:00', livre: false }], '10:00')).toBeNull();
  });
});
