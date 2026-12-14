/**
 * Fase 43 (BL-11.2) — Contagem de consultas por dia da visão do mês. Separada do resto do
 * calendário porque o serviço de consultas (no pacote inicial) e a API a usam; as visões ficam nos
 * pedaços carregados sob demanda.
 */
import type { StatusConsulta } from '../types';
import { dataDoInstante, dataValida, diferencaDias, somarDias, type DataIso } from './datas';

/** A grade do mês vai de 1 a 6 semanas (42 dias). */
export const MAXIMO_DIAS_CONTAGEM = 42;

/** O período da contagem vale? (datas válidas, início antes do fim, até 42 dias) */
export const periodoDeContagemValido = (de: string, ate: string) =>
  dataValida(de) && dataValida(ate) && de <= ate && diferencaDias(de, ate) < MAXIMO_DIAS_CONTAGEM;

export const MENSAGEM_PERIODO_CONTAGEM =
  'Período da contagem: até 42 dias, com o início antes do fim.';

export interface ContagemDia {
  data: DataIso;
  total: number;
  agendadas: number;
}

/** Visão do mês: quantas consultas (e quantas ainda agendadas) em cada dia de `de` a `ate`. */
export function contarPorDia(
  consultas: readonly { inicio: string; status: StatusConsulta }[],
  de: DataIso,
  ate: DataIso,
): ContagemDia[] {
  const mapa = new Map<DataIso, ContagemDia>();
  for (let d = de; d <= ate; d = somarDias(d, 1)) mapa.set(d, { data: d, total: 0, agendadas: 0 });
  for (const c of consultas) {
    const dia = mapa.get(dataDoInstante(c.inicio));
    if (!dia) continue;
    dia.total++;
    if (c.status === 'agendada') dia.agendadas++;
  }
  return [...mapa.values()];
}
