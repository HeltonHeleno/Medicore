import type { Disponibilidade, DisponibilidadeAntiga } from '../types';
import {
  atendeNoDia,
  consultasForaDaDisponibilidade,
  diasDeAtendimento,
  disponibilidadeAtual,
  disponibilidadeDoFormatoAntigo,
  ehDisponibilidadeAntiga,
  estaAtrasada,
  gerarHorarios,
  horariosPorDiaDaSemana,
  intervaloDe,
  janelasDoDia,
  motivoForaDaDisponibilidade,
  podeTransitar,
  proximoDiaLivre,
  sobrepoe,
} from '../utils/agenda';
import { instanteNoFuso } from '../utils/datas';

// Segunda a sexta, 08:00–12:00, pausa 10:00–10:30, consultas de 30 min: no formato da Fase 31,
// duas janelas por dia (08:00–10:00 e 10:30–12:00).
const disp: Disponibilidade = disponibilidadeDoFormatoAntigo({
  diasSemana: [1, 2, 3, 4, 5],
  inicio: '08:00',
  fim: '12:00',
  pausa: { inicio: '10:00', fim: '10:30' },
  duracaoPadraoMin: 30,
});
const SEGUNDA = '2026-11-02';
const iso = (data: string, hora: string) => instanteNoFuso(data, hora).toISOString();
const antes = new Date('2026-11-01T12:00:00-03:00'); // domingo, dia anterior

describe('A2 — sobreposição', () => {
  it('intervalos que apenas se tocam não conflitam', () => {
    const a = intervaloDe(iso(SEGUNDA, '10:00'), 30);
    const b = intervaloDe(iso(SEGUNDA, '10:30'), 30);
    expect(sobrepoe(a, b)).toBe(false);
    expect(sobrepoe(a, intervaloDe(iso(SEGUNDA, '10:29'), 30))).toBe(true);
    expect(sobrepoe(intervaloDe(iso(SEGUNDA, '09:00'), 120), a)).toBe(true); // um contém o outro
  });
});

describe('A1 — horários do dia', () => {
  const horarios = (extra: Partial<Parameters<typeof gerarHorarios>[0]> = {}) =>
    gerarHorarios({
      disponibilidade: disp,
      data: SEGUNDA,
      duracaoMin: 30,
      ocupacoesMedico: [],
      agora: antes,
      ...extra,
    });

  it('gera a grade janela por janela; o intervalo entre elas não aparece', () => {
    const h = horarios();
    expect(h.map((x) => x.hora)).toEqual([
      '08:00',
      '08:30',
      '09:00',
      '09:30',
      '10:30',
      '11:00',
      '11:30',
    ]);
    // Os mesmos 7 horários livres do formato antigo (a pausa 10:00 não era livre).
    expect(h.filter((x) => x.livre)).toHaveLength(7);
    expect(h[0].inicio).toBe('2026-11-02T11:00:00.000Z');
  });

  it('consulta mais longa que a grade: não pode passar do fim da janela', () => {
    const h = horarios({ duracaoMin: 60 });
    expect(h.find((x) => x.hora === '09:30')?.motivo).toBe('fora_expediente');
    expect(h.find((x) => x.hora === '10:30')?.livre).toBe(true);
    expect(h.find((x) => x.hora === '11:30')?.motivo).toBe('fora_expediente');
    expect(h.find((x) => x.hora === '11:00')?.livre).toBe(true);
  });

  it('dia sem atendimento não tem horários', () => {
    expect(horarios({ data: '2026-11-01' })).toEqual([]); // domingo
  });

  it('horário passado, com tolerância de 5 minutos (R-C1)', () => {
    const h = horarios({ agora: new Date(iso(SEGUNDA, '09:04')) });
    expect(h.find((x) => x.hora === '09:00')?.livre).toBe(true); // 4 min atrás: ainda dá
    expect(h.find((x) => x.hora === '08:30')?.motivo).toBe('passado');
  });

  it('médico e paciente ocupados (R-C3, R-C4)', () => {
    const h = horarios({
      ocupacoesMedico: [intervaloDe(iso(SEGUNDA, '08:30'), 30)],
      ocupacoesPaciente: [intervaloDe(iso(SEGUNDA, '11:00'), 45)],
    });
    expect(h.find((x) => x.hora === '08:30')?.motivo).toBe('medico_ocupado');
    expect(h.find((x) => x.hora === '09:00')?.livre).toBe(true);
    expect(h.find((x) => x.hora === '11:00')?.motivo).toBe('paciente_ocupado');
    expect(h.find((x) => x.hora === '11:30')?.motivo).toBe('paciente_ocupado');
  });
});

describe('R-C2 e A3 — disponibilidade', () => {
  it('identifica o motivo de não caber', () => {
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '08:00'), 30)).toBeNull();
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '07:30'), 30)).toBe('fora_expediente');
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '11:45'), 30)).toBe('fora_expediente');
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '09:45'), 30)).toBe('pausa');
    expect(motivoForaDaDisponibilidade(disp, iso('2026-11-07', '09:00'), 30)).toBe(
      'fora_expediente',
    ); // sábado
  });

  it('lista as consultas que ficariam fora de uma nova disponibilidade', () => {
    const consultas = [
      { id: '1', inicio: iso(SEGUNDA, '08:00'), duracaoMin: 30 },
      { id: '2', inicio: iso('2026-11-06', '09:00'), duracaoMin: 30 }, // sexta
    ];
    const novaDisp: Disponibilidade = {
      ...disp,
      semana: disp.semana.map((js, dia) => (dia === 5 ? [] : js)),
    };
    expect(consultasForaDaDisponibilidade(novaDisp, consultas).map((c) => c.id)).toEqual(['2']);
  });
});

describe('A5 — próximo dia livre', () => {
  it('procura a partir do dia seguinte', () => {
    expect(proximoDiaLivre(SEGUNDA, (d) => d === '2026-11-04')).toBe('2026-11-04');
  });
  it('devolve null quando não acha no limite', () => {
    expect(proximoDiaLivre(SEGUNDA, () => false, 10)).toBeNull();
  });
});

describe('R-S1–R-S3 — transições', () => {
  const inicio = iso(SEGUNDA, '10:30');
  const antesDoInicio = new Date(iso(SEGUNDA, '10:29'));
  const depois = new Date(iso(SEGUNDA, '10:30'));

  it('cancelar é permitido a qualquer momento enquanto agendada', () => {
    expect(podeTransitar('agendada', 'cancelada', antesDoInicio, inicio)).toBe(true);
  });
  it('concluir e falta só a partir do início', () => {
    expect(podeTransitar('agendada', 'concluida', antesDoInicio, inicio)).toBe(false);
    expect(podeTransitar('agendada', 'concluida', depois, inicio)).toBe(true);
    expect(podeTransitar('agendada', 'faltou', depois, inicio)).toBe(true);
  });
  it('status finais não mudam', () => {
    for (const final of ['concluida', 'cancelada', 'faltou'] as const) {
      expect(podeTransitar(final, 'cancelada', depois, inicio)).toBe(false);
    }
  });
  it('atrasada = agendada cujo fim já passou (R-C7)', () => {
    const fim = iso(SEGUNDA, '11:00');
    expect(estaAtrasada('agendada', fim, new Date(iso(SEGUNDA, '11:01')))).toBe(true);
    expect(estaAtrasada('agendada', fim, new Date(iso(SEGUNDA, '10:59')))).toBe(false);
    expect(estaAtrasada('concluida', fim, new Date(iso(SEGUNDA, '12:00')))).toBe(false);
  });
});

describe('prévia do médico: horários por dia da semana', () => {
  it('conta os horários de cada dia', () => {
    expect(horariosPorDiaDaSemana(disp)).toEqual([0, 7, 7, 7, 7, 7, 0]);
    const variada: Disponibilidade = {
      semana: [
        [],
        [{ inicio: '08:00', fim: '12:00' }],
        [],
        [{ inicio: '14:00', fim: '15:00' }],
        [],
        [],
        [],
      ],
      duracaoPadraoMin: 60,
    };
    expect(horariosPorDiaDaSemana(variada)).toEqual([0, 4, 0, 1, 0, 0, 0]);
  });
});

describe('Fase 31 — janelas por dia e migração do formato antigo (D36)', () => {
  it('converte: sem pausa vira uma janela; com pausa, duas; só nos dias marcados', () => {
    const semPausa = disponibilidadeDoFormatoAntigo({
      diasSemana: [2, 4],
      inicio: '13:00',
      fim: '19:00',
      duracaoPadraoMin: 30,
    });
    expect(semPausa.semana).toEqual([
      [],
      [],
      [{ inicio: '13:00', fim: '19:00' }],
      [],
      [{ inicio: '13:00', fim: '19:00' }],
      [],
      [],
    ]);
    expect(janelasDoDia(disp, SEGUNDA)).toEqual([
      { inicio: '08:00', fim: '10:00' },
      { inicio: '10:30', fim: '12:00' },
    ]);
    expect(diasDeAtendimento(disp)).toEqual([1, 2, 3, 4, 5]);
    expect(atendeNoDia(disp, '2026-11-01')).toBe(false);
  });

  it('reconhece o formato antigo e lê os dois', () => {
    const antiga: DisponibilidadeAntiga = {
      diasSemana: [1],
      inicio: '08:00',
      fim: '09:00',
      duracaoPadraoMin: 30,
    };
    expect(ehDisponibilidadeAntiga(antiga)).toBe(true);
    expect(ehDisponibilidadeAntiga(disp)).toBe(false);
    expect(ehDisponibilidadeAntiga(null)).toBe(false);
    expect(disponibilidadeAtual(antiga).semana[1]).toEqual([{ inicio: '08:00', fim: '09:00' }]);
    expect(disponibilidadeAtual(disp)).toBe(disp);
  });

  it('cada dia com as suas janelas: segunda de manhã, quarta à tarde', () => {
    const d: Disponibilidade = {
      semana: [
        [],
        [{ inicio: '08:00', fim: '09:00' }],
        [],
        [{ inicio: '14:00', fim: '15:00' }],
        [],
        [],
        [],
      ],
      duracaoPadraoMin: 30,
    };
    const no = (data: string) =>
      gerarHorarios({
        disponibilidade: d,
        data,
        duracaoMin: 30,
        ocupacoesMedico: [],
        agora: antes,
      }).map((h) => h.hora);
    expect(no(SEGUNDA)).toEqual(['08:00', '08:30']);
    expect(no('2026-11-03')).toEqual([]); // terça: sem expediente
    expect(no('2026-11-04')).toEqual(['14:00', '14:30']);
    expect(motivoForaDaDisponibilidade(d, iso('2026-11-04', '08:00'), 30)).toBe('fora_expediente');
  });
});

describe('A19 — bloqueios', () => {
  const horarios = (bloqueios: { inicio: number; fim: number }[], data = SEGUNDA) =>
    gerarHorarios({
      disponibilidade: disp,
      data,
      duracaoMin: 30,
      ocupacoesMedico: [intervaloDe(iso(SEGUNDA, '11:00'), 30)],
      bloqueios,
      agora: antes,
    });
  const bloqueio = (de: string, ate: string) => ({
    inicio: new Date(de).getTime(),
    fim: new Date(ate).getTime(),
  });

  it('bloqueio parcial do dia: só os horários que cruzam ficam indisponíveis', () => {
    const h = horarios([bloqueio(iso(SEGUNDA, '09:15'), iso(SEGUNDA, '10:45'))]);
    expect(h.filter((x) => x.motivo === 'bloqueio').map((x) => x.hora)).toEqual([
      '09:00',
      '09:30',
      '10:30',
    ]);
    expect(h.find((x) => x.hora === '08:30')?.livre).toBe(true);
    // O bloqueio vem antes da consulta marcada no motivo; fora dele, a consulta continua.
    expect(h.find((x) => x.hora === '11:00')?.motivo).toBe('medico_ocupado');
  });

  it('bloqueio do dia inteiro (ou do hospital todo): nenhum horário livre', () => {
    const h = horarios([bloqueio(iso(SEGUNDA, '00:00'), iso('2026-11-03', '00:00'))]);
    expect(h.every((x) => !x.livre && x.motivo === 'bloqueio')).toBe(true);
  });

  it('virada de dia: um bloqueio das 22:00 às 09:00 pega o começo da manhã seguinte', () => {
    const noite = bloqueio(iso('2026-11-01', '22:00'), iso(SEGUNDA, '09:00'));
    const h = horarios([noite]);
    expect(h.filter((x) => x.motivo === 'bloqueio').map((x) => x.hora)).toEqual(['08:00', '08:30']);
    expect(h.find((x) => x.hora === '09:00')?.livre).toBe(true);
  });

  it('R-C2: agendar dentro de um bloqueio é recusado; fora dele, não', () => {
    const b = [bloqueio(iso(SEGUNDA, '09:00'), iso(SEGUNDA, '10:00'))];
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '09:30'), 30, b)).toBe('bloqueio');
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '08:30'), 30, b)).toBeNull();
    // O expediente vem primeiro: fora dele, o motivo é o expediente.
    expect(motivoForaDaDisponibilidade(disp, iso(SEGUNDA, '07:00'), 30, b)).toBe('fora_expediente');
  });
});
