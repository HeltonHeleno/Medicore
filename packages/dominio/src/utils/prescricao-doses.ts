/**
 * Fase 48 (BL-21) — A situação da prescrição e de cada dose, sem dependências pesadas: o sino da
 * enfermagem (doses atrasadas, A12) usa só isto.
 */
import type {
  Administracao,
  DosePlano,
  ItemPrescricao,
  Prescricao,
  SituacaoPrescricao,
} from '../types/prescricao';

const HORA = 3_600_000;
/** R-RX1: validade da prescrição. */
export const VALIDADE_PRESCRICAO_H = 24;
/** BL-21.3: atraso que vira alerta (A12). */
export const ATRASO_ALERTA_MIN = 60;
export const validadeDe = (assinadaEm: string) =>
  new Date(new Date(assinadaEm).getTime() + VALIDADE_PRESCRICAO_H * HORA).toISOString();

/** A situação de agora: a "vencida" é calculada (nada é gravado quando vence). */
export function situacaoAtual(p: Prescricao, agora: Date): SituacaoPrescricao | 'vencida' {
  if (p.situacao !== 'ativa') return p.situacao;
  return agora.getTime() >= new Date(p.validaAte).getTime() ? 'vencida' : 'ativa';
}

export const estaAtiva = (p: Prescricao, agora: Date) => situacaoAtual(p, agora) === 'ativa';

const registrosDo = (item: ItemPrescricao, horario: string) =>
  item.administracoes.filter((a) => a.horario === horario);

export interface EstadoDose {
  situacao: DosePlano['situacao'];
  /** O horário que vale (o aprazado ou o do último adiamento). */
  efetivo: string;
  registro?: Administracao;
  atrasoMin?: number;
}

/** A situação de um horário: o último registro decide; adiado volta a pendente no novo horário. */
export function estadoDose(item: ItemPrescricao, horario: string, agora: Date): EstadoDose {
  const regs = registrosDo(item, horario);
  const ultimo = regs.at(-1);
  if (ultimo && ultimo.situacao !== 'adiado') {
    return { situacao: ultimo.situacao, efetivo: horario, registro: ultimo };
  }
  const efetivo = ultimo?.adiadoPara ?? horario;
  const atraso = Math.floor((agora.getTime() - new Date(efetivo).getTime()) / 60_000);
  return {
    situacao: ultimo ? 'adiado' : 'pendente',
    efetivo,
    ...(ultimo ? { registro: ultimo } : {}),
    ...(atraso > ATRASO_ALERTA_MIN ? { atrasoMin: atraso } : {}),
  };
}

/** A12: as doses atrasadas há mais de 1 h (para o sino da enfermagem). */
export function dosesAtrasadas(
  prescricoes: readonly Prescricao[],
  agora: Date,
): { prescricao: Prescricao; item: ItemPrescricao; horario: string; atrasoMin: number }[] {
  const atrasadas = [];
  for (const p of prescricoes) {
    if (!estaAtiva(p, agora)) continue;
    for (const item of p.itens) {
      if (item.suspensao || !item.aprazamento) continue;
      for (const horario of item.aprazamento.horarios) {
        const e = estadoDose(item, horario, agora);
        if (e.atrasoMin) atrasadas.push({ prescricao: p, item, horario, atrasoMin: e.atrasoMin });
      }
    }
  }
  return atrasadas;
}
