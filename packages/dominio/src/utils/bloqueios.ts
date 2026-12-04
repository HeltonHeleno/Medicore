/**
 * Fase 31 (D36, BL-10.2–10.4) — Regras dos bloqueios de agenda, iguais no navegador e na API.
 * Um bloqueio nunca cancela nada (R-AG2): as consultas agendadas que caem nele aparecem como
 * "a reagendar" até alguém reagendar ou cancelar cada uma; desfazer ou encurtar o bloqueio as
 * devolve ao normal, sem nenhum passo a mais (é tudo calculado).
 */
import type { BloqueioAgenda, Consulta, EntradaBloqueio } from '../types';
import { intervaloDe, sobrepoe, type Intervalo } from './agenda';
import { instanteNoFuso, somarDias } from './datas';

/** O período do bloqueio em instantes (ISO, UTC): sem hora, do começo do dia `de` ao fim do `ate`. */
export function periodoDoBloqueio(e: Pick<EntradaBloqueio, 'de' | 'horaDe' | 'ate' | 'horaAte'>): {
  inicio: string;
  fim: string;
} {
  const inicio = instanteNoFuso(e.de, e.horaDe ?? '00:00');
  const fim = e.horaAte
    ? instanteNoFuso(e.ate, e.horaAte)
    : instanteNoFuso(somarDias(e.ate, 1), '00:00');
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

export const intervaloDoBloqueio = (b: Pick<BloqueioAgenda, 'inicio' | 'fim'>): Intervalo => ({
  inicio: new Date(b.inicio).getTime(),
  fim: new Date(b.fim).getTime(),
});

/** O bloqueio vale para este médico (é dele ou do hospital todo)? */
export const valeParaMedico = (b: Pick<BloqueioAgenda, 'medicoId'>, medicoId: string): boolean =>
  b.medicoId === null || b.medicoId === medicoId;

/** Os intervalos bloqueados de um médico (para A19). */
export const intervalosBloqueados = (
  bloqueios: readonly BloqueioAgenda[],
  medicoId: string,
): Intervalo[] => bloqueios.filter((b) => valeParaMedico(b, medicoId)).map(intervaloDoBloqueio);

type ConsultaDoBloqueio = Pick<Consulta, 'medicoId' | 'inicio' | 'duracaoMin' | 'status'>;

/**
 * BL-10.3: a consulta está agendada, ainda não terminou e cai neste bloqueio. As que já
 * terminaram ficam de fora: não há mais o que reagendar.
 */
export function atingidaPor(
  c: ConsultaDoBloqueio,
  b: Pick<BloqueioAgenda, 'medicoId' | 'inicio' | 'fim'>,
  agora: Date,
): boolean {
  if (c.status !== 'agendada' || !valeParaMedico(b, c.medicoId)) return false;
  const intervalo = intervaloDe(c.inicio, c.duracaoMin);
  return intervalo.fim > agora.getTime() && sobrepoe(intervalo, intervaloDoBloqueio(b));
}

/** As consultas que um bloqueio atinge (nenhuma é alterada). */
export const consultasAtingidas = <T extends ConsultaDoBloqueio>(
  consultas: readonly T[],
  b: Pick<BloqueioAgenda, 'medicoId' | 'inicio' | 'fim'>,
  agora: Date,
): T[] => consultas.filter((c) => atingidaPor(c, b, agora));

/** Selo "Em bloqueio" (31.3.2): alguma dos bloqueios atinge a consulta? */
export const estaEmBloqueio = (
  c: ConsultaDoBloqueio,
  bloqueios: readonly BloqueioAgenda[],
  agora: Date,
): boolean => bloqueios.some((b) => atingidaPor(c, b, agora));

/** O bloqueio ainda não terminou. */
export const bloqueioVigente = (b: Pick<BloqueioAgenda, 'fim'>, agora: Date): boolean =>
  new Date(b.fim).getTime() > agora.getTime();
