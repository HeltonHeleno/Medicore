/**
 * Fase 43 (BL-11, D46) — Contas puras das visões de semana e mês da agenda: os dias, as faixas de
 * horário da grade, onde cada consulta cai, a contagem por dia e os dias com bloqueio. Usadas no
 * navegador e (a contagem) na API, para os números serem os mesmos.
 */
import type { BloqueioAgenda, MotivoBloqueio } from '../types';
import {
  dataDoInstante,
  horaDoInstante,
  horaDosMinutos,
  instanteNoFuso,
  minutosDaHora,
  somarDias,
  type DataIso,
} from './datas';
import { inicioDaSemana } from './entrada-data';

// A contagem do mês fica em `contagem-agenda` (vai no pacote inicial com o serviço).
export * from './contagem-agenda';

/** Cada linha da grade da semana cobre 30 min. */
export const PASSO_GRADE_MIN = 30;
/** A grade mostra pelo menos este horário, mesmo sem consultas. */
export const GRADE_PADRAO = { de: '07:00', ate: '19:00' } as const;

/** Os 7 dias (domingo a sábado) da semana de `data`. */
export const diasDaSemana = (data: DataIso): DataIso[] =>
  Array.from({ length: 7 }, (_, i) => somarDias(inicioDaSemana(data), i));

/** A linha da grade (HH:mm, múltiplo do passo) em que um instante cai, no fuso do hospital. */
export function linhaDoInstante(inicio: string, passoMin = PASSO_GRADE_MIN): string {
  const min = minutosDaHora(horaDoInstante(inicio));
  return horaDosMinutos(min - (min % passoMin));
}

/**
 * As linhas da grade: do padrão (07:00–19:00) ampliado para caber todas as consultas da semana.
 * `ate` é exclusivo (a última linha começa antes dele).
 */
export function linhasDaGrade(
  consultas: readonly { inicio: string }[],
  passoMin = PASSO_GRADE_MIN,
): string[] {
  let de = minutosDaHora(GRADE_PADRAO.de);
  let ate = minutosDaHora(GRADE_PADRAO.ate);
  for (const c of consultas) {
    const m = minutosDaHora(linhaDoInstante(c.inicio, passoMin));
    de = Math.min(de, m);
    ate = Math.max(ate, m + passoMin);
  }
  const linhas: string[] = [];
  for (let m = de; m < ate; m += passoMin) linhas.push(horaDosMinutos(m));
  return linhas;
}

/** Chave da célula da grade: `AAAA-MM-DD|HH:mm`. */
export const chaveCelula = (data: DataIso, linha: string) => `${data}|${linha}`;

/** Consultas por célula (dia × linha), na ordem em que vieram. */
export function agruparPorCelula<T extends { inicio: string }>(
  consultas: readonly T[],
  passoMin = PASSO_GRADE_MIN,
): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const c of consultas) {
    const chave = chaveCelula(dataDoInstante(c.inicio), linhaDoInstante(c.inicio, passoMin));
    mapa.set(chave, [...(mapa.get(chave) ?? []), c]);
  }
  return mapa;
}

export interface BloqueioDoDia {
  motivo: MotivoBloqueio;
  /** Do hospital todo (feriado), e não de um médico. */
  doHospital: boolean;
  /** Cobre o dia inteiro (00:00 a 24:00 no fuso do hospital). */
  diaInteiro: boolean;
}

/**
 * Dias com bloqueio (BL-10) entre os informados: os do hospital todo sempre; os de um médico só
 * quando a agenda está filtrada por ele. Com mais de um, vale o do hospital, depois o mais longo.
 */
export function bloqueiosPorDia(
  bloqueios: readonly Pick<BloqueioAgenda, 'medicoId' | 'inicio' | 'fim' | 'motivo'>[],
  dias: readonly DataIso[],
  medicoId?: string,
): Map<DataIso, BloqueioDoDia> {
  const mapa = new Map<DataIso, BloqueioDoDia>();
  for (const dia of dias) {
    const ini = instanteNoFuso(dia, '00:00').getTime();
    const fim = instanteNoFuso(somarDias(dia, 1), '00:00').getTime();
    let melhor: (BloqueioDoDia & { peso: number }) | undefined;
    for (const b of bloqueios) {
      if (b.medicoId !== null && b.medicoId !== medicoId) continue;
      const bIni = new Date(b.inicio).getTime();
      const bFim = new Date(b.fim).getTime();
      if (bIni >= fim || bFim <= ini) continue;
      const doHospital = b.medicoId === null;
      const diaInteiro = bIni <= ini && bFim >= fim;
      const peso = (doHospital ? 2 : 0) + (diaInteiro ? 1 : 0);
      if (!melhor || peso > melhor.peso)
        melhor = { motivo: b.motivo, doHospital, diaInteiro, peso };
    }
    if (melhor) {
      const { peso: _, ...resto } = melhor;
      mapa.set(dia, resto);
    }
  }
  return mapa;
}

/**
 * Arrastar (BL-11.3): o horário livre em que a consulta solta numa linha da grade começa — o
 * próprio início da linha ou o primeiro livre dentro dela. `null` se a linha não tem livre.
 */
export function horaParaSoltar(
  horarios: readonly { hora: string; livre: boolean }[],
  linha: string,
  passoMin = PASSO_GRADE_MIN,
): string | null {
  const de = minutosDaHora(linha);
  const livre = horarios.find((h) => {
    const m = minutosDaHora(h.hora);
    return h.livre && m >= de && m < de + passoMin;
  });
  return livre?.hora ?? null;
}
