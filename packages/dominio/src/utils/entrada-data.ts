/**
 * Fase 40 (BL-17, D44) — O campo de data próprio: máscara `dd/mm/aaaa` (e `hh:mm`), conversão
 * para o valor interno (`AAAA-MM-DD`, `HH:mm`, `AAAA-MM-DDTHH:mm`, o mesmo dos campos nativos) e
 * as contas do calendário. Tudo em UTC sobre a data de calendário (sem fuso).
 *
 * O texto colado ou preenchido no formato interno (`2026-11-23`) também é aceito: vira
 * `23/11/2026`.
 */
import { tcd } from '../i18n/pt-BR/campo-data';
import { dataValida, diaDaSemana, somarDias, type DataIso } from './datas';

const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const digitos = (t: string) => t.replace(/\D/g, '');

/** Digitação → `dd/mm/aaaa` (só dígitos; as barras entram sozinhas). */
export function mascararData(texto: string): string {
  const iso = ISO_DATA.exec(texto.trim());
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const d = digitos(texto).slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** Digitação → `hh:mm`. */
export function mascararHora(texto: string): string {
  const d = digitos(texto).slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
}

/** Digitação → `dd/mm/aaaa hh:mm`. */
export function mascararDataHora(texto: string): string {
  const iso = ISO_DATA_HORA.exec(texto.trim());
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]} ${iso[4]}:${iso[5]}`;
  const d = digitos(texto).slice(0, 12);
  const data = mascararData(d.slice(0, 8));
  return d.length <= 8 ? data : `${data} ${mascararHora(d.slice(8))}`;
}

/** `dd/mm/aaaa` → `AAAA-MM-DD`, ou `null` se incompleta ou inexistente (31/02). */
export function dataBrParaIso(texto: string): DataIso | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return dataValida(iso) ? iso : null;
}

/** `AAAA-MM-DD` → `dd/mm/aaaa` (outro texto volta como está). */
export function isoParaDataBr(iso: string): string {
  const m = ISO_DATA.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** `hh:mm` de 00:00 a 23:59. */
export const horaValida = (texto: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);

/** `dd/mm/aaaa hh:mm` → `AAAA-MM-DDTHH:mm`, ou `null`. */
export function dataHoraBrParaIso(texto: string): string | null {
  const [data = '', hora = ''] = texto.trim().split(/\s+/);
  const iso = dataBrParaIso(data);
  return iso && horaValida(hora) ? `${iso}T${hora}` : null;
}

/** `AAAA-MM-DDTHH:mm` → `dd/mm/aaaa hh:mm` (outro texto volta como está). */
export function isoParaDataHoraBr(iso: string): string {
  const m = ISO_DATA_HORA.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : iso;
}

// ─────────── calendário ───────────

const partes = (iso: DataIso) => {
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number];
  return { ano: a, mes: m, dia: d };
};
const paraIso = (ano: number, mes: number, dia: number) =>
  `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
const diasNoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** Soma meses mantendo o dia (31/01 + 1 mês → 28 ou 29/02). */
export function somarMeses(iso: DataIso, meses: number): DataIso {
  const { ano, mes, dia } = partes(iso);
  const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const a = alvo.getUTCFullYear();
  const m = alvo.getUTCMonth() + 1;
  return paraIso(a, m, Math.min(dia, diasNoMes(a, m)));
}

/** Domingo da semana da data. */
export const inicioDaSemana = (iso: DataIso) => somarDias(iso, -diaDaSemana(iso));
/** Sábado da semana da data. */
export const fimDaSemana = (iso: DataIso) => somarDias(iso, 6 - diaDaSemana(iso));

/** As semanas do mês da data (de domingo a sábado), com os dias de fora para completar. */
export function semanasDoMes(iso: DataIso): DataIso[][] {
  const { ano, mes } = partes(iso);
  const primeiro = paraIso(ano, mes, 1);
  const ultimo = paraIso(ano, mes, diasNoMes(ano, mes));
  const semanas: DataIso[][] = [];
  for (let d = inicioDaSemana(primeiro); d <= ultimo; d = somarDias(d, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(d, i)));
  }
  return semanas;
}

export const mesmoMes = (a: DataIso, b: DataIso) => a.slice(0, 7) === b.slice(0, 7);

/** A data fica fora de `min`..`max` (as duas opcionais, inclusivas)? */
export const foraDaFaixa = (iso: DataIso, min?: string, max?: string) =>
  (!!min && iso < min) || (!!max && iso > max);

/** Leva a data para dentro da faixa. */
export function limitarNaFaixa(iso: DataIso, min?: string, max?: string): DataIso {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

/** "novembro de 2026". */
export function tituloDoMes(iso: DataIso): string {
  const { ano, mes } = partes(iso);
  return tcd.mesAno(tcd.meses[mes - 1]!, ano);
}

/** "segunda-feira, 23 de novembro de 2026". */
export function diaPorExtenso(iso: DataIso): string {
  const { ano, mes, dia } = partes(iso);
  return tcd.diaPorExtenso(tcd.diasLongos[diaDaSemana(iso)]!, dia, tcd.meses[mes - 1]!, ano);
}
