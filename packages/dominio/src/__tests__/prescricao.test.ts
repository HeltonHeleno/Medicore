import { describe, expect, it, vi } from 'vitest';
import type { RequisicaoApi } from '../cliente/cadastros';
import { criarClientePrescricao } from '../cliente/prescricao';
import {
  planoDeCuidados as contratoPlano,
  prescricaoDetalhada as contratoPrescricao,
} from '../contrato/prescricao';
import { ErroConflito, ErroValidacao } from '../erros';
import { esquemaAdministracao, esquemaItemPrescricao } from '../schemas/prescricao';
import { doseMaximaDe, esquemaDispensacao, esquemaMedicamento } from '../schemas/farmacia';
import type { Medicamento } from '../types/farmacia';
import type { ItemPrescricao, Prescricao } from '../types/prescricao';
import {
  administrar,
  ajustarHorario,
  aprazarItem,
  assumir,
  encerrar,
  foraDaPrescricao,
  motivoDaAlta,
  reabrir,
  novaPrescricao,
  substituir,
  suspenderItem,
  ultimaDaInternacao,
} from '../utils/prescricao-acoes';
import {
  alertasDoItem,
  aprazar,
  dosesAtrasadas,
  dosesNas24h,
  estadoDose,
  horaDaDose,
  montarItem,
  planoDeCuidados,
  plantaoDe,
  posologia,
  registrarDose,
  situacaoAtual,
} from '../utils/prescricao';

// 09:40 em São Paulo (UTC−3).
const AGORA = new Date('2026-11-09T12:40:00.000Z');
const autor = { autor: 'Dra. Ana', autorId: 'u1' };
const enf = { autor: 'Enf. Bia', autorId: 'u2' };
const h = (iso: string) => new Date(iso).toISOString();
const mais = (min: number, base = AGORA) => new Date(base.getTime() + min * 60_000);

const med = (x: Partial<Medicamento> = {}): Medicamento => ({
  id: 'm1',
  criadoEm: '',
  atualizadoEm: '',
  versao: 1,
  nome: 'Dipirona sódica',
  principioAtivo: 'Dipirona sódica',
  concentracao: '500 mg',
  forma: 'comprimido',
  unidade: 'comprimido',
  estoqueMinimo: 0,
  ativo: true,
  ...x,
});

const dadosItem = (x: Record<string, unknown> = {}) =>
  esquemaItemPrescricao.parse({
    medicamentoId: 'm1',
    dose: 500,
    unidade: 'mg',
    via: 'oral',
    frequencia: { tipo: 'intervalo', horas: 8 },
    ...x,
  });

const item = (x: Partial<ItemPrescricao> = {}): ItemPrescricao => ({
  id: 'i1',
  medicamentoId: 'm1',
  medicamentoNome: 'Dipirona sódica 500 mg',
  dose: 500,
  unidade: 'mg',
  via: 'oral',
  frequencia: { tipo: 'intervalo', horas: 8 },
  alertas: {},
  administracoes: [],
  ...x,
});

const prescricao = (itens: ItemPrescricao[] = [item()], agora = AGORA): Prescricao =>
  novaPrescricao({
    id: 'p1',
    agora,
    autor,
    internacao: { id: 'int1', pacienteId: 'pac1' },
    medicoId: 'med1',
    itens,
  });

const aplicar = (p: Prescricao, mudanca: Partial<Prescricao> | null) => ({ ...p, ...mudanca });

describe('R-RX1 — validade e situação', () => {
  it('vale 24 h e vence sozinha', () => {
    const p = prescricao();
    expect(p.validaAte).toBe('2026-11-10T12:40:00.000Z');
    expect(situacaoAtual(p, AGORA)).toBe('ativa');
    expect(situacaoAtual(p, new Date(p.validaAte))).toBe('vencida');
    expect(situacaoAtual({ ...p, situacao: 'encerrada' }, AGORA)).toBe('encerrada');
    expect(p.eventos[0]).toMatchObject({ tipo: 'assinada', autor: 'Dra. Ana' });
    expect(p.responsavelId).toBe('med1');
  });
});

describe('plantões (D51)', () => {
  it('diurno 7h–19h, noturno 19h–7h, no fuso do hospital', () => {
    expect(plantaoDe(AGORA)).toEqual({
      nome: 'diurno',
      inicio: '2026-11-09T10:00:00.000Z',
      fim: '2026-11-09T22:00:00.000Z',
    });
    expect(plantaoDe(new Date('2026-11-09T23:00:00Z'))).toEqual({
      nome: 'noturno',
      inicio: '2026-11-09T22:00:00.000Z',
      fim: '2026-11-10T10:00:00.000Z',
    });
    expect(plantaoDe(new Date('2026-11-10T05:00:00Z'))).toEqual({
      nome: 'noturno',
      inicio: '2026-11-09T22:00:00.000Z',
      fim: '2026-11-10T10:00:00.000Z',
    });
  });
});

describe('BL-21.1 — montar o item e os alertas', () => {
  const paciente = { alergias: 'Dipirona' };
  it('sem alertas', () => {
    const i = montarItem(dadosItem({ observacao: 'Se febre' }), med(), {}, 0, 'i1');
    expect(i).toMatchObject({ medicamentoNome: 'Dipirona sódica 500 mg', alertas: {} });
    expect(i.observacao).toBe('Se febre');
    expect(i.duracaoDias).toBeUndefined();
  });
  it('alergia exige justificativa no campo do item', () => {
    expect(() => montarItem(dadosItem(), med(), paciente, 2, 'i1')).toThrow(ErroValidacao);
    try {
      montarItem(dadosItem({ justificativaAlergia: 'curta' }), med(), paciente, 2, 'i1');
    } catch (e) {
      expect((e as ErroValidacao).campos).toHaveProperty(['itens.2.justificativaAlergia']);
    }
    const i = montarItem(
      dadosItem({ justificativaAlergia: 'Sem alternativa, reação leve antiga' }),
      med(),
      paciente,
      0,
      'i1',
    );
    expect(i.alertas.alergia?.justificativa).toMatch(/alternativa/);
  });
  it('dose acima da máxima (mesma unidade) exige justificativa; controlado é marcado', () => {
    const m = med({ doseMaxima: { valor: 1, unidade: 'g' }, controlado: { lista: 'B1' } });
    expect(montarItem(dadosItem({ dose: 2, unidade: 'mg' }), m, {}, 0, 'i').alertas).toEqual({
      controlado: 'B1',
    });
    expect(() => montarItem(dadosItem({ dose: 2, unidade: 'g' }), m, {}, 1, 'i')).toThrow(
      ErroValidacao,
    );
    const i = montarItem(
      dadosItem({ dose: 2, unidade: 'g', duracaoDias: 3, justificativaDose: 'Dose de ataque' }),
      m,
      {},
      0,
      'i',
    );
    expect(i.alertas.doseMaxima).toEqual({ maxima: '1 g', justificativa: 'Dose de ataque' });
    expect(i.duracaoDias).toBe(3);
    expect(alertasDoItem({ dose: 2, unidade: 'g' }, m, paciente)).toEqual({
      alergia: 'dipirona',
      doseMaxima: '1 g',
      controlado: 'B1',
    });
    expect(alertasDoItem({ dose: 1, unidade: 'g' }, med(), {})).toEqual({
      alergia: undefined,
      doseMaxima: undefined,
      controlado: undefined,
    });
  });
  it('posologia em texto', () => {
    expect(posologia(item())).toBe('500 mg · oral · 8/8 h');
  });
});

describe('A21 — aprazamento', () => {
  const p = prescricao();
  it('a cada 8 h até o fim da validade', () => {
    const horarios = aprazar(item(), h('2026-11-09T13:00:00Z'), p);
    expect(horarios).toEqual([
      '2026-11-09T13:00:00.000Z',
      '2026-11-09T21:00:00.000Z',
      '2026-11-10T05:00:00.000Z',
    ]);
  });
  it('dose única: só o primeiro; a duração corta antes da validade', () => {
    expect(aprazar(item({ frequencia: { tipo: 'unica' } }), h('2026-11-09T13:00:00Z'), p)).toEqual([
      '2026-11-09T13:00:00.000Z',
    ]);
    const curta = item({ frequencia: { tipo: 'intervalo', horas: 1 }, duracaoDias: 1 });
    expect(aprazar(curta, h('2026-11-09T13:00:00Z'), p)).toHaveLength(24);
    const longa = item({ frequencia: { tipo: 'intervalo', horas: 6 }, duracaoDias: 5 });
    expect(aprazar(longa, h('2026-11-09T13:00:00Z'), p)).toHaveLength(4);
  });
  it('"se necessário" não tem horário; início fora da validade é E-01', () => {
    const sn = item({ frequencia: { tipo: 'se_necessario', condicao: 'dor' } });
    expect(() => aprazar(sn, h('2026-11-09T13:00:00Z'), p)).toThrow(ErroConflito);
    expect(() => aprazar(item(), h('2026-11-09T11:00:00Z'), p)).toThrow(ErroValidacao);
    expect(() => aprazar(item(), p.validaAte, p)).toThrow(ErroValidacao);
    expect(() => aprazar(item(), 'x', p)).toThrow(ErroValidacao);
    // Até 1 h antes da assinatura (a dose dada na urgência) vale.
    expect(aprazar(item(), h('2026-11-09T11:40:00Z'), p)[0]).toBe('2026-11-09T11:40:00.000Z');
  });
});

describe('BL-21.2/21.3 — ações', () => {
  const inicio = h('2026-11-09T13:00:00Z');
  const aprazada = () => aplicar(prescricao(), aprazarItem(prescricao(), 'i1', inicio, AGORA, enf));

  it('aprazar uma vez; item inexistente ou suspenso não', () => {
    const p = aprazada();
    expect(p.itens[0].aprazamento).toMatchObject({ autor: 'Enf. Bia', ajustes: [] });
    expect(p.eventos.at(-1)?.tipo).toBe('aprazada');
    expect(() => aprazarItem(p, 'i1', inicio, AGORA, enf)).toThrow(ErroConflito);
    expect(() => aprazarItem(p, 'x', inicio, AGORA, enf)).toThrow(ErroValidacao);
    const s = aplicar(p, suspenderItem(p, 'i1', 'Sem febre', AGORA, autor));
    expect(() => aprazarItem(s, 'i1', inicio, AGORA, enf)).toThrow(ErroConflito);
    expect(() => suspenderItem(s, 'i1', 'De novo', AGORA, autor)).toThrow(ErroConflito);
    const vencida = mais(24 * 60 + 1);
    expect(() => aprazarItem(prescricao(), 'i1', inicio, vencida, enf)).toThrow(ErroConflito);
  });

  it('ajustar troca um horário pendente (com motivo) e reordena', () => {
    const p = aprazada();
    const de = '2026-11-09T21:00:00.000Z';
    const ok = aplicar(
      p,
      ajustarHorario(p, 'i1', { de, para: h('2026-11-09T22:00:00Z'), motivo: 'Exame' }, AGORA, enf),
    );
    expect(ok.itens[0].aprazamento?.horarios[1]).toBe('2026-11-09T22:00:00.000Z');
    expect(ok.itens[0].aprazamento?.ajustes[0]).toMatchObject({ de, motivo: 'Exame' });
    const ajuste = (x: { de: string; para: string }, base = p) =>
      ajustarHorario(base, 'i1', { ...x, motivo: 'Exame' }, AGORA, enf);
    expect(() => ajuste({ de: 'x', para: de })).toThrow(ErroValidacao);
    expect(() => ajuste({ de, para: '2026-11-09T13:00:00.000Z' })).toThrow(ErroValidacao);
    expect(() => ajuste({ de, para: p.validaAte })).toThrow(ErroValidacao);
    expect(() => ajuste({ de, para: 'nada' })).toThrow(ErroValidacao);
    expect(() => ajuste({ de, para: de }, prescricao())).toThrow(ErroConflito);
    const dada = aplicar(
      p,
      administrar(p, 'i1', { horario: de, situacao: 'administrado' }, AGORA, enf, 'a1'),
    );
    expect(() => ajuste({ de, para: h('2026-11-09T23:00:00Z') }, dada)).toThrow(ErroConflito);
    const s = aplicar(p, suspenderItem(p, 'i1', 'Sem febre', AGORA, autor));
    expect(() => ajuste({ de, para: h('2026-11-09T23:00:00Z') }, s)).toThrow(ErroConflito);
  });

  it('checar: administrado, não administrado, adiado — e não duas vezes', () => {
    const p = aprazada();
    const h1 = '2026-11-09T13:00:00.000Z';
    const reg = (x: Record<string, unknown>, base = p, quando = AGORA) =>
      aplicar(
        base,
        administrar(
          base,
          'i1',
          esquemaAdministracao.parse({ horario: h1, ...x }),
          quando,
          enf,
          'a',
        ),
      );
    const dada = reg({ situacao: 'administrado', realizadaEm: h('2026-11-09T13:05:00Z') });
    expect(estadoDose(dada.itens[0], h1, AGORA).situacao).toBe('administrado');
    expect(() => reg({ situacao: 'administrado' }, dada)).toThrow(ErroConflito);
    const recusa = reg({ situacao: 'nao_administrado', motivo: 'outro', detalhe: 'Vomitou' });
    expect(recusa.itens[0].administracoes[0]).toMatchObject({
      motivo: 'outro',
      detalhe: 'Vomitou',
    });
    const jejum = reg({ situacao: 'nao_administrado', motivo: 'jejum' });
    expect(jejum.itens[0].administracoes[0].detalhe).toBeUndefined();
    const adiada = reg({ situacao: 'adiado', adiadoPara: h('2026-11-09T14:00:00Z') });
    const e = estadoDose(adiada.itens[0], h1, mais(60 * 3));
    expect(e).toMatchObject({ situacao: 'adiado', efetivo: '2026-11-09T14:00:00.000Z' });
    expect(e.atrasoMin).toBe(100);
    // Adiar de novo: depois do adiamento anterior.
    expect(() =>
      reg({ situacao: 'adiado', adiadoPara: h('2026-11-09T13:30:00Z') }, adiada),
    ).toThrow(ErroValidacao);
    expect(() => reg({ situacao: 'adiado', adiadoPara: p.validaAte })).toThrow(ErroValidacao);
    expect(reg({ situacao: 'administrado' }, adiada).itens[0].administracoes).toHaveLength(2);
    expect(() =>
      administrar(
        p,
        'i1',
        { horario: h('2026-11-09T14:00:00Z'), situacao: 'administrado' },
        AGORA,
        enf,
        'a',
      ),
    ).toThrow(ErroValidacao);
    expect(() => administrar(p, 'i1', { situacao: 'administrado' }, AGORA, enf, 'a')).toThrow(
      ErroValidacao,
    );
    expect(() => reg({ situacao: 'administrado' }, prescricao())).toThrow(ErroConflito);
    const s = aplicar(p, suspenderItem(p, 'i1', 'Parar', AGORA, autor));
    expect(() => reg({ situacao: 'administrado' }, s)).toThrow(ErroConflito);
    expect(() => reg({ situacao: 'administrado' }, p, mais(25 * 60))).toThrow(ErroConflito);
  });

  it('"se necessário": só administrado, sem horário', () => {
    const p = prescricao([item({ frequencia: { tipo: 'se_necessario', condicao: 'dor' } })]);
    const reg = registrarDose(p, p.itens[0], { situacao: 'administrado' }, AGORA, enf, 'a');
    expect(reg).toMatchObject({ situacao: 'administrado', realizadaEm: AGORA.toISOString() });
    expect(reg.horario).toBeUndefined();
    expect(() =>
      registrarDose(
        p,
        p.itens[0],
        { situacao: 'nao_administrado', motivo: 'recusa' },
        AGORA,
        enf,
        'a',
      ),
    ).toThrow(ErroValidacao);
  });

  it('assumir (troca de plantão): muda o responsável, não a assinatura', () => {
    const p = prescricao();
    const a = aplicar(p, assumir(p, 'med2', 'Dr. Caio', AGORA, autor));
    expect(a).toMatchObject({ responsavelId: 'med2', medicoId: 'med1' });
    expect(a.eventos.at(-1)).toMatchObject({ tipo: 'assumida', detalhe: 'Dr. Caio' });
    expect(() => assumir(a, 'med2', 'Dr. Caio', AGORA, autor)).toThrow(ErroConflito);
  });

  it('encerrar na alta; substituir na renovação; a última da internação', () => {
    const p = prescricao();
    const e = aplicar(p, encerrar(p, 'alta', AGORA, autor));
    expect(e).toMatchObject({ situacao: 'encerrada', encerramento: { motivo: 'alta' } });
    expect(encerrar(e, 'alta', AGORA, autor)).toBeNull();
    expect(reabrir(e, AGORA.toISOString(), AGORA, autor)).toMatchObject({ situacao: 'ativa' });
    expect(reabrir(e, 'outro', AGORA, autor)).toBeNull();
    expect(reabrir(p, AGORA.toISOString(), AGORA, autor)).toBeNull();
    expect(['melhorada', 'obito', 'transferencia'].map(motivoDaAlta)).toEqual([
      'alta',
      'obito',
      'transferencia_externa',
    ]);
    expect(substituir(p, AGORA, autor)).toMatchObject({
      situacao: 'substituida',
      encerramento: { motivo: 'renovada' },
    });
    const nova = { ...p, id: 'p2', criadoEm: mais(10).toISOString() };
    expect(ultimaDaInternacao([p, nova], 'int1')?.id).toBe('p2');
    expect(ultimaDaInternacao([p], 'outra')).toBeUndefined();
    // No mesmo instante: a renovação vem antes da que ela renovou.
    const renov = { ...p, id: 'p3', renovadaDe: 'p1' };
    expect(ultimaDaInternacao([renov, p], 'int1')?.id).toBe('p3');
    expect(ultimaDaInternacao([p, renov], 'int1')?.id).toBe('p3');
    expect(ultimaDaInternacao([p, { ...p, id: 'p4' }], 'int1')?.id).toBe('p1');
  });

  it('renovação continua o aprazamento do mesmo item', () => {
    const p = aprazada();
    const depois = mais(23 * 60);
    const r = novaPrescricao({
      id: 'p2',
      agora: depois,
      autor,
      internacao: { id: 'int1', pacienteId: 'pac1' },
      medicoId: 'med1',
      itens: [
        item(),
        item({ id: 'i2', frequencia: { tipo: 'unica' } }),
        item({ id: 'i3', medicamentoId: 'm9' }),
      ],
      anterior: p,
    });
    expect(r.renovadaDe).toBe('p1');
    expect(r.eventos[0].tipo).toBe('renovada');
    expect(r.itens[0].aprazamento?.horarios[0]).toBe('2026-11-10T13:00:00.000Z');
    expect(r.itens[0].aprazamento?.autor).toBe('Enf. Bia');
    expect(r.itens[1].aprazamento).toBeUndefined();
    expect(r.itens[2].aprazamento).toBeUndefined();
    // Renovada bem depois de vencer: pula os horários perdidos.
    const tarde = novaPrescricao({
      id: 'p3',
      agora: mais(40 * 60),
      autor,
      internacao: { id: 'int1', pacienteId: 'pac1' },
      medicoId: 'med1',
      itens: [item()],
      anterior: p,
    });
    expect(tarde.itens[0].aprazamento?.horarios[0]).toBe('2026-11-11T05:00:00.000Z');
    // A sequência que cairia depois da nova validade não é aprazada.
    const semAutorId = {
      ...p,
      itens: [
        {
          ...p.itens[0],
          aprazamento: { em: '', autor: 'X', horarios: ['2026-11-12T12:00:00.000Z'], ajustes: [] },
        },
      ],
    };
    const r2 = novaPrescricao({
      id: 'p4',
      agora: AGORA,
      autor,
      internacao: { id: 'int1', pacienteId: 'pac1' },
      medicoId: 'med1',
      itens: [item()],
      anterior: semAutorId,
    });
    expect(r2.itens[0].aprazamento).toBeUndefined();
    const r3 = novaPrescricao({
      id: 'p5',
      agora: AGORA,
      autor,
      internacao: { id: 'int1', pacienteId: 'pac1' },
      medicoId: 'med1',
      itens: [item()],
      anterior: {
        ...p,
        itens: [
          {
            ...p.itens[0],
            aprazamento: {
              em: '',
              autor: 'X',
              horarios: ['2026-11-09T12:00:00.000Z'],
              ajustes: [],
            },
          },
        ],
      },
    });
    expect(r3.itens[0].aprazamento).toMatchObject({ autor: 'X' });
    expect(r3.itens[0].aprazamento?.autorId).toBeUndefined();
  });

  it('BL-21.4: fora da prescrição e doses nas próximas 24 h', () => {
    const p = aprazada();
    expect(foraDaPrescricao(p, ['m1', 'm2'])).toEqual(['m2']);
    expect(dosesNas24h(p.itens[0], AGORA)).toBe(3);
    expect(dosesNas24h(item(), AGORA)).toBe(3);
    expect(dosesNas24h(item({ frequencia: { tipo: 'unica' } }), AGORA)).toBe(1);
    expect(
      dosesNas24h(item({ frequencia: { tipo: 'se_necessario', condicao: 'dor' } }), AGORA),
    ).toBe(0);
    expect(
      dosesNas24h({ ...p.itens[0], suspensao: { em: '', autor: '', motivo: '' } }, AGORA),
    ).toBe(0);
    const dada = aplicar(
      p,
      administrar(
        p,
        'i1',
        { horario: p.itens[0].aprazamento!.horarios[0], situacao: 'administrado' },
        AGORA,
        enf,
        'a',
      ),
    );
    expect(dosesNas24h(dada.itens[0], AGORA)).toBe(2);
    expect(dosesNas24h(p.itens[0], mais(-24 * 60))).toBe(0);
  });
});

describe('plano de cuidados e atrasos (BL-21.3, A12)', () => {
  const ctx = {
    pacienteNome: () => 'Maria',
    leitoDaInternacao: (id: string) =>
      id === 'int1' ? { codigo: 'UTI-01', setorId: 's1' } : undefined,
  };
  const montar = () => {
    // Assinada às 07:40; a primeira dose às 08:00 ficou para trás.
    const base = prescricao(
      [
        item(),
        item({ id: 'i2', medicamentoNome: 'B', frequencia: { tipo: 'intervalo', horas: 12 } }),
        item({ id: 'i3', frequencia: { tipo: 'se_necessario', condicao: 'dor' } }),
        item({ id: 'i4', frequencia: { tipo: 'unica' } }),
      ],
      mais(-120),
    );
    let p = aplicar(base, aprazarItem(base, 'i1', h('2026-11-09T11:00:00Z'), AGORA, enf));
    p = aplicar(p, aprazarItem(p, 'i2', h('2026-11-09T21:00:00Z'), AGORA, enf));
    p = aplicar(p, suspenderItem(p, 'i4', 'Não precisa', AGORA, autor));
    p = aplicar(p, administrar(p, 'i3', { situacao: 'administrado' }, AGORA, enf, 'sn'));
    return p;
  };

  it('doses do plantão, atrasadas, a aprazar e "se necessário"', () => {
    const p = montar();
    const outra = { ...prescricao([item({ id: 'z' })]), id: 'p9', internacaoId: 'int9' };
    const plano = planoDeCuidados([p, outra], AGORA, ctx);
    // 08:00 (atrasada 1h40), 16:00; a das 00:00 (do noturno) fica fora; B 18:00.
    expect(plano.doses.map((d) => [d.itemId, horaDaDose(d.horario), d.atrasoMin])).toEqual([
      ['i1', '08:00', 100],
      ['i1', '16:00', undefined],
      ['i2', '18:00', undefined],
    ]);
    expect(plano.aAprazar).toEqual([]);
    expect(plano.seNecessario).toHaveLength(1);
    expect(plano.seNecessario[0].ultima).toBe(AGORA.toISOString());
    expect(planoDeCuidados([p], AGORA, ctx, 'outro-setor').doses).toEqual([]);
    // Registrada no plantão: aparece com o registro; mesmo horário em dois leitos, por leito.
    const h16 = p.itens[0].aprazamento!.horarios[1];
    const dada = aplicar(
      p,
      administrar(p, 'i1', { horario: h16, situacao: 'administrado' }, AGORA, enf, 'r'),
    );
    const vizinho = { ...dada, id: 'p8', internacaoId: 'int0' };
    const ctx2 = {
      ...ctx,
      leitoDaInternacao: (id: string) =>
        id === 'int0' ? { codigo: 'UTI-00', setorId: 's1' } : ctx.leitoDaInternacao(id),
    };
    const doses = planoDeCuidados([dada, vizinho], AGORA, ctx2).doses.filter(
      (d) => d.horario === h16,
    );
    expect(doses.map((d) => [d.leitoCodigo, d.situacao, d.registro?.id])).toEqual([
      ['UTI-00', 'administrado', 'r'],
      ['UTI-01', 'administrado', 'r'],
    ]);
    expect(planoDeCuidados([p], mais(25 * 60), ctx).doses).toEqual([]);
  });

  it('pendente de antes do plantão aparece; registrada de antes não; a aprazar', () => {
    const p = montar();
    const noite = new Date('2026-11-09T23:00:00Z');
    const plano = planoDeCuidados([p], noite, ctx);
    expect(plano.plantao.nome).toBe('noturno');
    expect(plano.doses.map((d) => horaDaDose(d.horario))).toEqual([
      '08:00',
      '16:00',
      '18:00',
      '00:00',
      '06:00',
    ]);
    const dada = aplicar(
      p,
      administrar(
        p,
        'i1',
        { horario: p.itens[0].aprazamento!.horarios[0], situacao: 'administrado' },
        AGORA,
        enf,
        'x',
      ),
    );
    expect(planoDeCuidados([dada], noite, ctx).doses.map((d) => horaDaDose(d.horario))).toEqual([
      '16:00',
      '18:00',
      '00:00',
      '06:00',
    ]);
    const nova = prescricao([item({ id: 'n1' }), item({ id: 'n2', medicamentoNome: 'Z' })]);
    expect(planoDeCuidados([nova], AGORA, ctx).aAprazar.map((a) => a.itemId)).toEqual(['n1', 'n2']);
    const semUltima = prescricao([
      item({ frequencia: { tipo: 'se_necessario', condicao: 'febre' } }),
    ]);
    expect(planoDeCuidados([semUltima], AGORA, ctx).seNecessario[0].ultima).toBeUndefined();
  });

  it('A12: atrasadas há mais de 1 h', () => {
    const p = montar();
    expect(dosesAtrasadas([p], AGORA).map((a) => a.atrasoMin)).toEqual([100]);
    expect(dosesAtrasadas([p], mais(25 * 60))).toEqual([]);
    expect(dosesAtrasadas([prescricao()], AGORA)).toEqual([]);
  });
});

describe('esquemas', () => {
  it('administração exige motivo, detalhe e novo horário', () => {
    expect(esquemaAdministracao.safeParse({ situacao: 'nao_administrado' }).success).toBe(false);
    expect(
      esquemaAdministracao.safeParse({ situacao: 'nao_administrado', motivo: 'outro' }).success,
    ).toBe(false);
    expect(esquemaAdministracao.safeParse({ situacao: 'adiado' }).success).toBe(false);
  });
  it('frequência: intervalo da lista; "se necessário" com condição', () => {
    expect(dadosItem({ frequencia: { tipo: 'intervalo', horas: '6' } }).frequencia).toEqual({
      tipo: 'intervalo',
      horas: 6,
    });
    expect(() => dadosItem({ frequencia: { tipo: 'intervalo', horas: 5 } })).toThrow();
    expect(() => dadosItem({ frequencia: { tipo: 'se_necessario', condicao: '' } })).toThrow();
  });
  it('dose máxima: os dois campos ou nenhum; fora da prescrição pede justificativa', () => {
    const m = {
      nome: 'Xarope',
      principioAtivo: 'Ambroxol',
      concentracao: '1 mg',
      forma: 'comprimido',
      unidade: 'comprimido',
      estoqueMinimo: 0,
    };
    expect(esquemaMedicamento.safeParse({ ...m, doseMaximaValor: 4 }).success).toBe(false);
    const ok = esquemaMedicamento.parse({ ...m, doseMaximaValor: 4, doseMaximaUnidade: 'g' });
    expect(doseMaximaDe(ok)).toEqual({ valor: 4, unidade: 'g' });
    expect(doseMaximaDe(esquemaMedicamento.parse(m))).toBeUndefined();
    const d = {
      pacienteId: 'p',
      medicoSolicitanteId: 'm',
      itens: [{ medicamentoId: 'm1', quantidade: 1 }],
    };
    expect(
      esquemaDispensacao.safeParse({
        ...d,
        alertasConfirmados: [{ tipo: 'fora_da_prescricao', medicamentoId: 'm1' }],
      }).success,
    ).toBe(false);
  });
});

describe('cliente e contrato', () => {
  it('o cliente chama as rotas com a versão no If-Match', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: {} }));
    const c = criarClientePrescricao(transporte);
    const entrada = { internacaoId: 'int1', itens: [] };
    await c.listarPrescricoes('int1');
    await c.obterPrescricao('p1');
    await c.planoDeCuidados('s1');
    await c.sugestaoDispensacao('p1');
    await c.prescrever(entrada, { senha: 'x' });
    await c.renovar('p1', entrada, { senha: 'x', codigo: '1' }, 3);
    await c.assumir('p1', 4, 'med2');
    await c.suspenderItem('p1', 'i1', 'motivo', 5);
    await c.aprazarItem('p1', 'i1', 'inicio', 6);
    await c.ajustarHorario('p1', 'i1', { de: 'a', para: 'b', motivo: 'm' }, 7);
    await c.administrar('p1', 'i1', { situacao: 'administrado' }, 8);
    expect(
      transporte.mock.calls.map(([r]) => [
        r.metodo,
        r.caminho,
        r.versao ?? null,
        r.consulta && Object.keys(r.consulta).length ? r.consulta : null,
      ]),
    ).toEqual([
      ['GET', '/prescricoes', null, { internacaoId: 'int1' }],
      ['GET', '/prescricoes/p1', null, null],
      ['GET', '/prescricoes/plano', null, { setorId: 's1' }],
      ['GET', '/prescricoes/p1/dispensacao', null, null],
      ['POST', '/prescricoes', null, null],
      ['POST', '/prescricoes/p1/renovar', 3, null],
      ['POST', '/prescricoes/p1/assumir', 4, null],
      ['POST', '/prescricoes/p1/itens/i1/suspender', 5, null],
      ['POST', '/prescricoes/p1/itens/i1/aprazar', 6, null],
      ['POST', '/prescricoes/p1/itens/i1/ajustar', 7, null],
      ['POST', '/prescricoes/p1/itens/i1/administracoes', 8, null],
    ]);
    expect(transporte.mock.calls[5]![0].corpo).toEqual({
      ...entrada,
      assinatura: { senha: 'x', codigo: '1' },
    });
  });

  it('o contrato aceita a prescrição e o plano montados pelo domínio', () => {
    const p = aplicar(
      prescricao(),
      aprazarItem(prescricao(), 'i1', h('2026-11-09T13:00:00Z'), AGORA, enf),
    );
    const det = {
      ...p,
      situacaoAtual: 'ativa',
      pacienteNome: 'Maria',
      medicoNome: 'Dra.',
      responsavelNome: 'Dra.',
    };
    expect(contratoPrescricao.safeParse(det).success).toBe(true);
    const plano = planoDeCuidados([p], AGORA, {
      pacienteNome: () => 'Maria',
      leitoDaInternacao: () => ({ codigo: 'UTI-01', setorId: 's1' }),
    });
    expect(contratoPlano.safeParse(plano).success).toBe(true);
  });
});
