/**
 * Fase 36 (BL-40) — Peças comuns dos relatórios: período (R-RL3), dias do período no fuso do
 * hospital, onde estava cada internação em cada instante e a montagem das tabelas.
 */
import { ErroValidacao } from '../erros';
import { trl } from '../i18n/pt-BR/relatorios';
import type { Acao } from '../permissoes';
import type {
  CampoFiltro,
  ColunaRelatorio,
  FiltrosRelatorio,
  Internacao,
  Leito,
  TipoRelatorio,
  TipoValor,
  ValorCelula,
} from '../types';
import { dataValida, diferencaDias, instanteNoFuso, somarDias } from '../utils/datas';

/** R-RL3: até 12 meses por relatório (366 dias, para caber um ano bissexto). */
export const MAXIMO_DIAS_RELATORIO = 366;
export const MESES_RELATORIO = 12;
/** Período padrão: os últimos 30 dias, com hoje. */
export const DIAS_PADRAO = 30;

/** Os filtros que cada relatório aceita (além do período). */
export const FILTROS_DO_TIPO: Record<TipoRelatorio, readonly CampoFiltro[]> = {
  leitos: ['setorId'],
  emergencia: ['cor'],
  farmacia: ['medicamentoId', 'lista'],
  agenda: ['medicoId', 'departamentoId'],
  diagnosticos: ['setorId'],
};

/** D41: a Farmácia vê só o relatório da farmácia; os outros são de Gestão e Administrador. */
export const PERMISSAO_DO_TIPO: Record<TipoRelatorio, Acao> = {
  leitos: 'relatorios.ver',
  emergencia: 'relatorios.ver',
  farmacia: 'relatorios.farmacia',
  agenda: 'relatorios.ver',
  diagnosticos: 'relatorios.ver',
};

export interface Periodo {
  de: string;
  ate: string;
  /** Início do primeiro dia e fim (exclusivo) do último, em milissegundos. */
  inicio: number;
  fim: number;
  /** Os dias, em ordem, e onde cada um começa (mais o fim do último). */
  dias: string[];
  limites: number[];
}

/** Resolve o período (padrão: últimos 30 dias) e confere as regras (E-01, R-RL3). */
export function resolverPeriodo(
  filtros: Pick<FiltrosRelatorio, 'de' | 'ate'>,
  hoje: string,
): Periodo {
  const ate = filtros.ate || hoje;
  const de = filtros.de || somarDias(ate, -(DIAS_PADRAO - 1));
  if (!dataValida(de)) throw new ErroValidacao({ de: trl.erros.dataInvalida });
  if (!dataValida(ate)) throw new ErroValidacao({ ate: trl.erros.dataInvalida });
  if (de > ate) throw new ErroValidacao({ de: trl.erros.periodoInvertido });
  if (ate > hoje) throw new ErroValidacao({ ate: trl.erros.ateFuturo });
  const n = diferencaDias(de, ate) + 1;
  if (n > MAXIMO_DIAS_RELATORIO) {
    throw new ErroValidacao({ de: trl.erros.periodoLongo(MESES_RELATORIO) });
  }
  const dias = Array.from({ length: n }, (_, k) => somarDias(de, k));
  const limites = [...dias, somarDias(ate, 1)].map((d) => instanteNoFuso(d, '00:00').getTime());
  return { de, ate, inicio: limites[0], fim: limites[n], dias, limites };
}

/** Só os filtros do tipo, sem os vazios. */
export function filtrosDoTipo(tipo: TipoRelatorio, f: FiltrosRelatorio): FiltrosRelatorio {
  const r: FiltrosRelatorio = {};
  if (f.de) r.de = f.de;
  if (f.ate) r.ate = f.ate;
  for (const campo of FILTROS_DO_TIPO[tipo]) {
    const v = f[campo];
    if (v) (r as Record<string, unknown>)[campo] = v;
  }
  return r;
}

export const ms = (instante: string) => new Date(instante).getTime();

export const noPeriodo = (p: Periodo, instante: string | undefined) => {
  if (!instante) return false;
  const t = ms(instante);
  return t >= p.inicio && t < p.fim;
};

/** Índice do dia do período em que o instante cai (-1 fora do período). Busca binária. */
export function indiceDoDia(p: Periodo, t: number): number {
  if (t < p.inicio || t >= p.fim) return -1;
  let lo = 0;
  let hi = p.dias.length - 1;
  while (lo < hi) {
    const meio = (lo + hi + 1) >> 1;
    if (p.limites[meio] <= t) lo = meio;
    else hi = meio - 1;
  }
  return lo;
}

// ─────────── onde estava cada internação (transferências) ───────────

export interface Estadia {
  internacao: Internacao;
  setorId: string | undefined;
  inicio: number;
  /** Fim exclusivo (alta ou transferência); `Infinity` se ainda está lá. */
  fim: number;
}

/**
 * As estadias de cada internação, por setor: do início até a 1ª transferência, e assim por diante.
 * Os eventos `transferida` guardam os códigos dos leitos, que não mudam depois do uso (R-ES1).
 */
export function estadias(internacoes: readonly Internacao[], leitos: readonly Leito[]): Estadia[] {
  const porCodigo = new Map(leitos.map((l) => [l.codigo, l]));
  const porId = new Map(leitos.map((l) => [l.id, l]));
  const r: Estadia[] = [];
  for (const i of internacoes) {
    if (i.arquivado) continue;
    const fim = i.status === 'encerrada' && i.alta ? ms(i.alta.em) : Number.POSITIVE_INFINITY;
    const transferencias = (i.eventos ?? [])
      .filter((e) => e.tipo === 'transferida')
      .sort((a, b) => a.em.localeCompare(b.em));
    let setor =
      (transferencias[0]?.de ? porCodigo.get(transferencias[0].de)?.setorId : undefined) ??
      porId.get(i.leitoId)?.setorId;
    let desde = ms(i.inicio);
    for (const t of transferencias) {
      const em = ms(t.em);
      r.push({ internacao: i, setorId: setor, inicio: desde, fim: Math.min(em, fim) });
      setor = (t.para ? porCodigo.get(t.para)?.setorId : undefined) ?? setor;
      desde = em;
    }
    r.push({ internacao: i, setorId: setor, inicio: desde, fim });
  }
  return r;
}

/** O setor da internação num instante (o da estadia que o cobre; ou o da última). */
export function setorNoInstante(lista: readonly Estadia[], t: number): string | undefined {
  const cobre = lista.find((e) => e.inicio <= t && t < e.fim);
  return (cobre ?? lista[lista.length - 1])?.setorId;
}

export function agruparEstadias(lista: readonly Estadia[]): Map<string, Estadia[]> {
  const m = new Map<string, Estadia[]>();
  for (const e of lista) {
    const id = e.internacao.id;
    const grupo = m.get(id) ?? [];
    grupo.push(e);
    m.set(id, grupo);
  }
  return m;
}

// ─────────── montagem ───────────

export const col = (rotulo: string, tipo: TipoValor = 'inteiro'): ColunaRelatorio => ({
  rotulo,
  tipo,
});

/** Porcentagem com uma casa (0–100); `null` sem base. */
export const porcento = (a: number, b: number): number | null =>
  b > 0 ? Math.round((a / b) * 1000) / 10 : null;

export const media = (lista: readonly number[]): number | null =>
  lista.length > 0 ? Math.round(lista.reduce((s, x) => s + x, 0) / lista.length) : null;

export const soma = (linhas: readonly ValorCelula[][], coluna: number): number =>
  linhas.reduce((s, l) => s + (typeof l[coluna] === 'number' ? (l[coluna] as number) : 0), 0);

/** Contagem por chave, na ordem em que as chaves aparecem. */
export function contar<T>(lista: readonly T[], chave: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of lista) {
    const k = chave(x);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/** "Todos" quando o filtro está vazio. */
export const ouTodos = (valor: string | undefined) => valor || trl.filtros.todos;
