/**
 * Fase 36 — Como cada valor de relatório aparece em texto (tela, CSV e PDF), no formato brasileiro.
 */
import type { TipoValor, ValorCelula } from '../types';
import { dataDoInstante, formatarData, formatarDataHora } from '../utils/datas';

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const umaCasa = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const semMilhar = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, useGrouping: false });

export const VAZIO = '—';

/** `AAAA-MM-DD` (ou um instante) → `dd/mm/aaaa`. */
export const dataDoValor = (v: string) => formatarData(v.length > 10 ? dataDoInstante(v) : v);

/** Para a tela e o PDF: `1.234`, `2,5`, `72,5%`, `45 min`, `07/12/2026`; vazio vira "—". */
export function formatarValor(v: ValorCelula, tipo: TipoValor): string {
  if (v === null || v === undefined || v === '') return VAZIO;
  if (typeof v === 'string') return tipo === 'data' ? dataDoValor(v) : v;
  switch (tipo) {
    case 'decimal':
      return decimal.format(v);
    case 'percentual':
      return `${umaCasa.format(v)}%`;
    case 'minutos':
      return `${inteiro.format(v)} min`;
    default:
      return inteiro.format(v);
  }
}

/**
 * Para o CSV (Excel em português): números sem separador de milhar e com vírgula decimal, que o
 * Excel lê como número; a porcentagem com `%`; vazio fica vazio.
 */
export function valorCsv(v: ValorCelula, tipo: TipoValor): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return tipo === 'data' ? dataDoValor(v) : v;
  return tipo === 'percentual' ? `${semMilhar.format(v)}%` : semMilhar.format(v);
}

export const formatarGeradoEm = (iso: string) => formatarDataHora(iso);
