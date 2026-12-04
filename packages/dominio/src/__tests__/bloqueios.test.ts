/** Fase 31 (D36, BL-10.2–10.4, R-AG2) — Regras dos bloqueios de agenda. */
import { esquemaBloqueio } from '../schemas/bloqueio';
import type { BloqueioAgenda } from '../types';
import {
  atingidaPor,
  bloqueioVigente,
  consultasAtingidas,
  estaEmBloqueio,
  intervalosBloqueados,
  periodoDoBloqueio,
  valeParaMedico,
} from '../utils/bloqueios';
import { descreverPeriodo, entradaDoBloqueio } from '../utils/bloqueios-texto';
import { instanteNoFuso } from '../utils/datas';

const iso = (data: string, hora: string) => instanteNoFuso(data, hora).toISOString();
const agora = new Date(iso('2026-12-01', '10:00'));

const bloqueio = (b: Partial<BloqueioAgenda> = {}): BloqueioAgenda => ({
  id: 'b1',
  criadoEm: agora.toISOString(),
  atualizadoEm: agora.toISOString(),
  versao: 1,
  medicoId: 'm1',
  inicio: iso('2026-12-07', '00:00'),
  fim: iso('2026-12-12', '00:00'),
  motivo: 'ferias',
  autor: 'Ana',
  ...b,
});

const consulta = (
  c: Partial<{
    medicoId: string;
    inicio: string;
    duracaoMin: number;
    status: 'agendada' | 'cancelada' | 'concluida' | 'faltou';
  }> = {},
) => ({
  medicoId: 'm1',
  inicio: iso('2026-12-08', '09:00'),
  duracaoMin: 30,
  status: 'agendada' as const,
  ...c,
});

describe('período do bloqueio', () => {
  it('sem hora: do começo do primeiro dia ao fim do último (no fuso do hospital)', () => {
    expect(periodoDoBloqueio({ de: '2026-12-07', ate: '2026-12-11' })).toEqual({
      inicio: '2026-12-07T03:00:00.000Z',
      fim: '2026-12-12T03:00:00.000Z',
    });
  });
  it('com hora: o instante exato (bloqueio parcial do dia)', () => {
    expect(
      periodoDoBloqueio({ de: '2026-12-07', horaDe: '14:00', ate: '2026-12-07', horaAte: '18:00' }),
    ).toEqual({ inicio: '2026-12-07T17:00:00.000Z', fim: '2026-12-07T21:00:00.000Z' });
  });
});

describe('a quem vale', () => {
  it('do médico ou do hospital todo', () => {
    expect(valeParaMedico({ medicoId: 'm1' }, 'm1')).toBe(true);
    expect(valeParaMedico({ medicoId: 'm1' }, 'm2')).toBe(false);
    expect(valeParaMedico({ medicoId: null }, 'm2')).toBe(true);
    const lista = [
      bloqueio(),
      bloqueio({ id: 'b2', medicoId: 'm2' }),
      bloqueio({ id: 'b3', medicoId: null }),
    ];
    expect(intervalosBloqueados(lista, 'm1')).toHaveLength(2);
  });
});

describe('consultas atingidas (BL-10.3, R-AG2)', () => {
  it('agendada, do médico (ou de qualquer um, no feriado), dentro do período e ainda por acontecer', () => {
    const b = bloqueio();
    expect(atingidaPor(consulta(), b, agora)).toBe(true);
    expect(atingidaPor(consulta({ medicoId: 'm2' }), b, agora)).toBe(false);
    expect(atingidaPor(consulta({ medicoId: 'm2' }), bloqueio({ medicoId: null }), agora)).toBe(
      true,
    );
    expect(atingidaPor(consulta({ status: 'cancelada' }), b, agora)).toBe(false);
    expect(atingidaPor(consulta({ inicio: iso('2026-12-12', '09:00') }), b, agora)).toBe(false);
    // Encostada no começo: 23:30–00:00 do dia anterior não é atingida; 23:45–00:15 é.
    expect(atingidaPor(consulta({ inicio: iso('2026-12-06', '23:30') }), b, agora)).toBe(false);
    expect(atingidaPor(consulta({ inicio: iso('2026-12-06', '23:45') }), b, agora)).toBe(true);
  });

  it('as que já terminaram não entram: não há o que reagendar', () => {
    const passado = bloqueio({ inicio: iso('2026-11-30', '00:00') });
    expect(atingidaPor(consulta({ inicio: iso('2026-11-30', '09:00') }), passado, agora)).toBe(
      false,
    );
    // Em andamento (começou 9:45, termina 10:15): ainda conta.
    expect(atingidaPor(consulta({ inicio: iso('2026-12-01', '09:45') }), passado, agora)).toBe(
      true,
    );
  });

  it('lista e selo "Em bloqueio"', () => {
    const cs = [consulta(), consulta({ inicio: iso('2026-12-15', '09:00') })];
    expect(consultasAtingidas(cs, bloqueio(), agora)).toEqual([cs[0]]);
    expect(estaEmBloqueio(cs[0]!, [bloqueio()], agora)).toBe(true);
    expect(estaEmBloqueio(cs[1]!, [bloqueio()], agora)).toBe(false);
    expect(estaEmBloqueio(cs[0]!, [], agora)).toBe(false);
  });

  it('vigente: ainda não terminou', () => {
    expect(bloqueioVigente(bloqueio(), agora)).toBe(true);
    expect(bloqueioVigente(bloqueio({ fim: iso('2026-12-01', '10:00') }), agora)).toBe(false);
  });
});

describe('esquemaBloqueio (formulário)', () => {
  const base = { medicoId: 'm1', de: '2026-12-07', ate: '2026-12-11', motivo: 'ferias' };
  const erros = (x: object) => {
    const r = esquemaBloqueio.safeParse(x);
    return Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]));
  };

  it('aceita um bloqueio de médico e um do hospital todo (médico vazio vira null)', () => {
    expect(esquemaBloqueio.parse(base).medicoId).toBe('m1');
    expect(esquemaBloqueio.parse({ ...base, medicoId: '' }).medicoId).toBeNull();
    expect(
      esquemaBloqueio.parse({ ...base, medicoId: undefined, horaDe: '' }).horaDe,
    ).toBeUndefined();
  });

  it('recusa fim antes do início, bloqueio longo demais e motivo ausente (E-01)', () => {
    expect(erros({ ...base, ate: '2026-12-06' }).ate).toBe(
      'O fim do bloqueio deve ser depois do início',
    );
    expect(erros({ ...base, ate: '2026-12-07', horaDe: '14:00', horaAte: '13:00' }).horaAte).toBe(
      'O fim do bloqueio deve ser depois do início',
    );
    expect(erros({ ...base, ate: '2028-01-01' }).ate).toBe(
      'Um bloqueio pode ter no máximo 366 dias',
    );
    expect(erros({ ...base, motivo: '' }).motivo).toBe('Selecione uma opção');
  });
});

describe('texto do período e volta ao formulário (BL-10.4)', () => {
  const de = (e: Parameters<typeof periodoDoBloqueio>[0]) => bloqueio(periodoDoBloqueio(e));

  it('um dia, vários dias, parte de um dia e de um dia ao outro com hora', () => {
    expect(descreverPeriodo(de({ de: '2026-12-07', ate: '2026-12-07' }))).toBe('07/12/2026');
    expect(descreverPeriodo(de({ de: '2026-12-07', ate: '2026-12-11' }))).toBe(
      '07/12/2026 a 11/12/2026',
    );
    expect(
      descreverPeriodo(
        de({ de: '2026-12-07', horaDe: '14:00', ate: '2026-12-07', horaAte: '18:00' }),
      ),
    ).toBe('07/12/2026, 14:00–18:00');
    expect(
      descreverPeriodo(
        de({ de: '2026-12-07', horaDe: '22:00', ate: '2026-12-08', horaAte: '06:00' }),
      ),
    ).toBe('07/12/2026 · 22:00 a 08/12/2026 · 06:00');
  });

  it('a entrada do formulário volta igual à que gerou o bloqueio', () => {
    for (const e of [
      { de: '2026-12-07', ate: '2026-12-11' },
      { de: '2026-12-07', horaDe: '14:00', ate: '2026-12-07', horaAte: '18:00' },
    ]) {
      expect(entradaDoBloqueio({ ...de(e), observacao: 'x' })).toEqual({
        medicoId: 'm1',
        motivo: 'ferias',
        observacao: 'x',
        ...e,
      });
    }
    expect(entradaDoBloqueio(bloqueio({ medicoId: null })).medicoId).toBeNull();
  });
});
