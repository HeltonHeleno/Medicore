/**
 * Algoritmos de agenda (A1, A2, A3, A5) e transições de status (R-S1–R-S3).
 * Funções puras: recebem tudo por parâmetro (inclusive "agora"), o que facilita testar.
 */
import { BUSCA_PROXIMO_DIA_MAX } from '../config/limites';
import { parametro } from '../config/registro-parametros';
import type {
  DiaSemana,
  Disponibilidade,
  DisponibilidadeAntiga,
  HorarioAgenda,
  JanelaAtendimento,
  MotivoHorarioIndisponivel,
  StatusConsulta,
} from '../types';
import {
  dataDoInstante,
  diaDaSemana,
  horaDoInstante,
  horaDosMinutos,
  instanteNoFuso,
  minutosDaHora,
  somarDias,
  type DataIso,
} from './datas';

/** Intervalo em milissegundos desde a época, semiaberto: [inicio, fim). */
export interface Intervalo {
  inicio: number;
  fim: number;
}

/** A2: dois intervalos semiabertos se sobrepõem? 10:00–10:30 e 10:30–11:00 NÃO se sobrepõem. */
export const sobrepoe = (a: Intervalo, b: Intervalo): boolean =>
  a.inicio < b.fim && b.inicio < a.fim;

export const intervaloDe = (inicioIso: string, duracaoMin: number): Intervalo => {
  const inicio = new Date(inicioIso).getTime();
  return { inicio, fim: inicio + duracaoMin * 60000 };
};

/** Fase 31 (D36): as janelas de atendimento do médico neste dia da semana, em ordem. */
export const janelasDoDia = (d: Disponibilidade, data: DataIso): JanelaAtendimento[] =>
  d.semana[diaDaSemana(data)] ?? [];

/** O médico atende nesta data (tem ao menos uma janela no dia da semana)? */
export const atendeNoDia = (d: Disponibilidade, data: DataIso): boolean =>
  janelasDoDia(d, data).length > 0;

/** Os dias da semana com atendimento (0 = domingo). */
export const diasDeAtendimento = (d: Disponibilidade): DiaSemana[] =>
  d.semana.flatMap((janelas, dia) => (janelas.length > 0 ? [dia as DiaSemana] : []));

/**
 * Migração da Fase 31: o horário único com pausa vira, em cada dia marcado, uma janela (sem
 * pausa) ou duas (antes e depois da pausa). Os horários livres ficam iguais.
 */
export function disponibilidadeDoFormatoAntigo(a: DisponibilidadeAntiga): Disponibilidade {
  const janelas: JanelaAtendimento[] = a.pausa
    ? [
        { inicio: a.inicio, fim: a.pausa.inicio },
        { inicio: a.pausa.fim, fim: a.fim },
      ]
    : [{ inicio: a.inicio, fim: a.fim }];
  const dias = new Set<number>(a.diasSemana);
  return {
    semana: Array.from({ length: 7 }, (_, dia) =>
      dias.has(dia) ? janelas.map((j) => ({ ...j })) : [],
    ),
    duracaoPadraoMin: a.duracaoPadraoMin,
  };
}

/** O registro ainda está no formato anterior à Fase 31? */
export const ehDisponibilidadeAntiga = (d: unknown): d is DisponibilidadeAntiga =>
  typeof d === 'object' && d !== null && 'diasSemana' in d && !('semana' in d);

/** Lê qualquer um dos dois formatos (para dados que ainda não passaram pela migração). */
export const disponibilidadeAtual = (
  d: Disponibilidade | DisponibilidadeAntiga,
): Disponibilidade => (ehDisponibilidadeAntiga(d) ? disponibilidadeDoFormatoAntigo(d) : d);

const minutosDaJanela = (j: JanelaAtendimento): Intervalo => ({
  inicio: minutosDaHora(j.inicio),
  fim: minutosDaHora(j.fim),
});

export interface ParametrosHorarios {
  disponibilidade: Disponibilidade;
  data: DataIso;
  duracaoMin: number;
  /** Consultas agendadas do médico (já sem a consulta sendo reagendada). */
  ocupacoesMedico: Intervalo[];
  /** Consultas agendadas do paciente, se já escolhido. */
  ocupacoesPaciente?: Intervalo[];
  /** Fase 31: bloqueios da agenda que valem para o médico (dele e do hospital todo). */
  bloqueios?: Intervalo[];
  agora: Date;
}

/**
 * A19 (antes A1): os horários do dia, janela por janela, com o motivo de cada indisponível.
 * Horários = janelas do dia da semana − bloqueios − consultas do médico (e do paciente).
 * A grade de cada janela começa no início dela e avança de `duracaoPadraoMin`; a consulta pode
 * ser mais longa e não pode passar do fim da janela.
 */
export function gerarHorarios(p: ParametrosHorarios): HorarioAgenda[] {
  const d = p.disponibilidade;
  const limitePassado = p.agora.getTime() - parametro('agenda.toleranciaPassadoMin') * 60000;
  const horarios: HorarioAgenda[] = [];

  for (const janela of janelasDoDia(d, p.data)) {
    const { inicio: iniJanela, fim: fimJanela } = minutosDaJanela(janela);
    for (let t = iniJanela; t < fimJanela; t += d.duracaoPadraoMin) {
      const hora = horaDosMinutos(t);
      const inicio = instanteNoFuso(p.data, hora);
      const intervalo = { inicio: inicio.getTime(), fim: inicio.getTime() + p.duracaoMin * 60000 };

      let motivo: MotivoHorarioIndisponivel | undefined;
      if (t + p.duracaoMin > fimJanela) motivo = 'fora_expediente';
      else if (intervalo.inicio < limitePassado) motivo = 'passado';
      else if (p.bloqueios?.some((b) => sobrepoe(b, intervalo))) motivo = 'bloqueio';
      else if (p.ocupacoesMedico.some((o) => sobrepoe(o, intervalo))) motivo = 'medico_ocupado';
      else if (p.ocupacoesPaciente?.some((o) => sobrepoe(o, intervalo)))
        motivo = 'paciente_ocupado';

      horarios.push({ hora, inicio: inicio.toISOString(), livre: !motivo, motivo });
    }
  }
  return horarios;
}

/**
 * R-C2: a consulta [inicio, inicio+duração) cabe numa janela do dia e fora dos bloqueios?
 * Devolve o motivo se não couber: `pausa` quando cai entre duas janelas do dia.
 */
export function motivoForaDaDisponibilidade(
  d: Disponibilidade,
  inicioIso: string,
  duracaoMin: number,
  bloqueios: readonly Intervalo[] = [],
): 'fora_expediente' | 'pausa' | 'bloqueio' | null {
  const janelas = janelasDoDia(d, dataDoInstante(inicioIso)).map(minutosDaJanela);
  if (janelas.length === 0) return 'fora_expediente';
  const ini = minutosDaHora(horaDoInstante(inicioIso));
  const fim = ini + duracaoMin;
  if (!janelas.some((j) => ini >= j.inicio && fim <= j.fim)) {
    const dentroDoDia = ini >= janelas[0].inicio && fim <= janelas[janelas.length - 1].fim;
    return dentroDoDia ? 'pausa' : 'fora_expediente';
  }
  if (bloqueios.some((b) => sobrepoe(b, intervaloDe(inicioIso, duracaoMin)))) return 'bloqueio';
  return null;
}

/** A3: quais consultas deixariam de caber numa nova disponibilidade. */
export function consultasForaDaDisponibilidade<T extends { inicio: string; duracaoMin: number }>(
  d: Disponibilidade,
  consultas: readonly T[],
): T[] {
  return consultas.filter((c) => motivoForaDaDisponibilidade(d, c.inicio, c.duracaoMin) !== null);
}

/**
 * A5: próximo dia (a partir de `data + 1`) em que `temHorarioLivre(dia)` é verdadeiro,
 * procurando até `max` dias. `null` se não houver.
 */
export function proximoDiaLivre(
  data: DataIso,
  temHorarioLivre: (dia: DataIso) => boolean,
  max = BUSCA_PROXIMO_DIA_MAX,
): DataIso | null {
  for (let i = 1; i <= max; i++) {
    const dia = somarDias(data, i);
    if (temHorarioLivre(dia)) return dia;
  }
  return null;
}

/**
 * R-S1–R-S3: transições permitidas.
 * - Só `agendada` muda de status.
 * - `concluida` e `faltou` só a partir do início.
 * - `cancelada` a qualquer momento.
 */
export function podeTransitar(
  atual: StatusConsulta,
  novo: StatusConsulta,
  agora: Date,
  inicioIso: string,
): boolean {
  if (atual !== 'agendada') return false;
  if (novo === 'cancelada') return true;
  if (novo === 'concluida' || novo === 'faltou')
    return agora.getTime() >= new Date(inicioIso).getTime();
  return false;
}

/** R-C7: agendada e já terminou sem registro. */
export const estaAtrasada = (status: StatusConsulta, fimIso: string, agora: Date): boolean =>
  status === 'agendada' && new Date(fimIso).getTime() < agora.getTime();

/**
 * Quantos horários a grade oferece em cada dia da semana, sem consultas marcadas (A19 "vazio").
 * Usado na prévia do formulário de médico. Índice 0 = domingo.
 */
export function horariosPorDiaDaSemana(d: Disponibilidade): number[] {
  // Uma semana qualquer no futuro distante: nenhum horário é "passado".
  const domingoReferencia = '2030-01-06';
  return Array.from(
    { length: 7 },
    (_, dia) =>
      gerarHorarios({
        disponibilidade: d,
        data: somarDias(domingoReferencia, dia),
        duracaoMin: d.duracaoPadraoMin,
        ocupacoesMedico: [],
        agora: new Date(0),
      }).filter((h) => h.livre).length,
  );
}
