/** Fase 40 (BL-17, D44) — Máscaras, conversões e contas do calendário do campo de data. */
import { describe, expect, it } from 'vitest';
import {
  dataBrParaIso,
  dataHoraBrParaIso,
  diaPorExtenso,
  fimDaSemana,
  foraDaFaixa,
  horaValida,
  inicioDaSemana,
  isoParaDataBr,
  isoParaDataHoraBr,
  limitarNaFaixa,
  mascararData,
  mascararDataHora,
  mascararHora,
  mesmoMes,
  semanasDoMes,
  somarMeses,
  tituloDoMes,
} from '../utils/entrada-data';

describe('máscaras', () => {
  it.each([
    ['', ''],
    ['2', '2'],
    ['23', '23'],
    ['231', '23/1'],
    ['2311', '23/11'],
    ['23112', '23/11/2'],
    ['23112026', '23/11/2026'],
    ['23/11/2026999', '23/11/2026'],
    ['ab23-11', '23/11'],
    ['2026-11-23', '23/11/2026'],
  ])('data %s → %s', (de, para) => expect(mascararData(de)).toBe(para));

  it.each([
    ['', ''],
    ['9', '9'],
    ['093', '09:3'],
    ['0930', '09:30'],
    ['09:305', '09:30'],
  ])('hora %s → %s', (de, para) => expect(mascararHora(de)).toBe(para));

  it.each([
    ['23112026', '23/11/2026'],
    ['231120261', '23/11/2026 1'],
    ['231120261430', '23/11/2026 14:30'],
    ['2026-11-23T14:30', '23/11/2026 14:30'],
    ['2026-11-23T14:30:00.000Z', '23/11/2026 14:30'],
  ])('data e hora %s → %s', (de, para) => expect(mascararDataHora(de)).toBe(para));
});

describe('conversões', () => {
  it('data: só a completa e existente', () => {
    expect(dataBrParaIso('23/11/2026')).toBe('2026-11-23');
    expect(dataBrParaIso('29/02/2028')).toBe('2028-02-29');
    expect(dataBrParaIso('29/02/2027')).toBeNull();
    expect(dataBrParaIso('31/04/2026')).toBeNull();
    expect(dataBrParaIso('23/11/20')).toBeNull();
    expect(isoParaDataBr('2026-11-23')).toBe('23/11/2026');
    expect(isoParaDataBr('texto')).toBe('texto');
  });

  it('hora e data e hora', () => {
    expect(horaValida('00:00')).toBe(true);
    expect(horaValida('23:59')).toBe(true);
    expect(horaValida('24:00')).toBe(false);
    expect(horaValida('12:60')).toBe(false);
    expect(horaValida('9:30')).toBe(false);
    expect(dataHoraBrParaIso('23/11/2026 14:30')).toBe('2026-11-23T14:30');
    expect(dataHoraBrParaIso('23/11/2026')).toBeNull();
    expect(dataHoraBrParaIso('31/11/2026 14:30')).toBeNull();
    expect(isoParaDataHoraBr('2026-11-23T14:30')).toBe('23/11/2026 14:30');
    expect(isoParaDataHoraBr('')).toBe('');
  });
});

describe('calendário', () => {
  it('semanas de domingo a sábado, completando com os meses vizinhos', () => {
    const nov = semanasDoMes('2026-11-23');
    expect(nov).toHaveLength(5);
    expect(nov[0]![0]).toBe('2026-11-01'); // 01/11/2026 é domingo
    expect(nov.at(-1)!.at(-1)).toBe('2026-12-05');
    const fev = semanasDoMes('2026-02-10'); // fevereiro de 2026 começa num domingo: 4 semanas
    expect(fev).toHaveLength(4);
    expect(semanasDoMes('2026-08-01')).toHaveLength(6);
    expect(semanasDoMes('2026-08-01')[0]![0]).toBe('2026-07-26');
  });

  it('somar meses mantém o dia, ou o último do mês', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(somarMeses('2026-11-23', -12)).toBe('2025-11-23');
    expect(somarMeses('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('semana, faixa e textos', () => {
    expect(inicioDaSemana('2026-11-25')).toBe('2026-11-22');
    expect(fimDaSemana('2026-11-25')).toBe('2026-11-28');
    expect(foraDaFaixa('2026-11-01', '2026-11-09')).toBe(true);
    expect(foraDaFaixa('2026-11-30', undefined, '2026-11-09')).toBe(true);
    expect(foraDaFaixa('2026-11-09', '2026-11-09', '2026-11-09')).toBe(false);
    expect(limitarNaFaixa('2026-11-01', '2026-11-09')).toBe('2026-11-09');
    expect(limitarNaFaixa('2026-12-01', undefined, '2026-11-30')).toBe('2026-11-30');
    expect(limitarNaFaixa('2026-11-15', '2026-11-09', '2026-11-30')).toBe('2026-11-15');
    expect(mesmoMes('2026-11-01', '2026-11-30')).toBe(true);
    expect(mesmoMes('2026-11-30', '2026-12-01')).toBe(false);
    expect(tituloDoMes('2026-11-23')).toBe('novembro de 2026');
    expect(diaPorExtenso('2026-11-23')).toBe('segunda-feira, 23 de novembro de 2026');
  });
});
