/**
 * Fase 31 (BL-10.2, BL-10.4) — O período de um bloqueio para ler e de volta para o formulário.
 * Separado de `bloqueios.ts` (as regras, que a agenda usa em toda tela) para os textos dos
 * bloqueios não entrarem no pacote inicial.
 */
import { tbl } from '../i18n/pt-BR/bloqueios';
import type { BloqueioAgenda, EntradaBloqueio } from '../types';
import { dataDoInstante, formatarData, formatarDataHora, horaDoInstante, somarDias } from './datas';

/**
 * O período para ler: "07/12/2026" (um dia inteiro), "07/12/2026 a 11/12/2026" (dias inteiros),
 * "07/12/2026, 14:00–18:00" (parte de um dia) ou as duas datas com hora.
 */
export function descreverPeriodo(b: Pick<BloqueioAgenda, 'inicio' | 'fim'>): string {
  const meiaNoite = (iso: string) => horaDoInstante(iso) === '00:00';
  const de = dataDoInstante(b.inicio);
  if (meiaNoite(b.inicio) && meiaNoite(b.fim)) {
    const ate = somarDias(dataDoInstante(b.fim), -1);
    return ate === de
      ? tbl.periodo.dia(formatarData(de))
      : tbl.periodo.dias(formatarData(de), formatarData(ate));
  }
  if (dataDoInstante(b.fim) === de) {
    return tbl.periodo.mesmoDia(formatarData(de), horaDoInstante(b.inicio), horaDoInstante(b.fim));
  }
  return tbl.periodo.instantes(formatarDataHora(b.inicio), formatarDataHora(b.fim));
}

/** A entrada do formulário de volta a partir do bloqueio gravado (para encurtar). */
export function entradaDoBloqueio(b: BloqueioAgenda): EntradaBloqueio {
  const deMeiaNoite = horaDoInstante(b.inicio) === '00:00';
  const ateMeiaNoite = horaDoInstante(b.fim) === '00:00';
  return {
    medicoId: b.medicoId,
    de: dataDoInstante(b.inicio),
    ...(deMeiaNoite ? {} : { horaDe: horaDoInstante(b.inicio) }),
    ate: ateMeiaNoite ? somarDias(dataDoInstante(b.fim), -1) : dataDoInstante(b.fim),
    ...(ateMeiaNoite ? {} : { horaAte: horaDoInstante(b.fim) }),
    motivo: b.motivo,
    ...(b.observacao ? { observacao: b.observacao } : {}),
  };
}
