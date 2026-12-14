/**
 * Fase 44 (BL-12.1, D47) — Regras do encaixe, as mesmas no navegador e na API.
 *
 * O encaixe é uma consulta fora da grade: pode sobrepor outra consulta do médico e ficar fora do
 * expediente. Continuam valendo o horário passado (R-C1), a antecedência (R-C8) e a agenda do
 * paciente (R-C4). Além disso:
 *
 * - **R-EN1**: nunca num bloqueio da agenda (conferido à parte: a disponibilidade diz "fora do
 *   expediente" antes de olhar o bloqueio);
 * - **R-EN2**: no máximo `agenda.encaixesPorDia` encaixes por médico e dia (canceladas não contam).
 */
import type { Consulta } from '../types';
import { intervaloDe, sobrepoe, type Intervalo } from './agenda';
import { dataDoInstante, type DataIso } from './datas';

/** R-EN1: o intervalo do encaixe cruza algum bloqueio do médico (ou do hospital todo)? */
export const encaixeEmBloqueio = (
  inicio: string,
  duracaoMin: number,
  bloqueios: readonly Intervalo[],
): boolean => bloqueios.some((b) => sobrepoe(b, intervaloDe(inicio, duracaoMin)));

/** R-EN2: encaixes do médico no dia, sem os cancelados e sem a própria consulta. */
export const encaixesDoDia = (
  consultas: readonly Pick<Consulta, 'id' | 'medicoId' | 'inicio' | 'status' | 'encaixe'>[],
  medicoId: string,
  data: DataIso,
  ignorarId?: string,
): number =>
  consultas.filter(
    (c) =>
      c.encaixe &&
      c.status !== 'cancelada' &&
      c.medicoId === medicoId &&
      c.id !== ignorarId &&
      dataDoInstante(c.inicio) === data,
  ).length;

/** Para o aviso do formulário (D47): as consultas agendadas que o encaixe sobrepõe. */
export const consultasSobrepostas = <
  T extends Pick<Consulta, 'id' | 'medicoId' | 'inicio' | 'duracaoMin' | 'status'>,
>(
  consultas: readonly T[],
  medicoId: string,
  inicio: string,
  duracaoMin: number,
  ignorarId?: string,
): T[] => {
  const intervalo = intervaloDe(inicio, duracaoMin);
  return consultas.filter(
    (c) =>
      c.status === 'agendada' &&
      c.medicoId === medicoId &&
      c.id !== ignorarId &&
      sobrepoe(intervaloDe(c.inicio, c.duracaoMin), intervalo),
  );
};
