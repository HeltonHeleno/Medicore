/**
 * BL-40.3 — Relatório da farmácia: consumo por medicamento, dispensações por setor, perdas e
 * descartes e o resumo dos controlados (as mesmas contas do livro de controlados, M28).
 */
import { trl } from '../i18n/pt-BR/relatorios';
import type {
  Dispensacao,
  FiltroLista,
  Internacao,
  Leito,
  Lote,
  Medicamento,
  Movimentacao,
  SecaoRelatorio,
  Setor,
  TipoMovimentacao,
  ValorCelula,
} from '../types';
import { dataDoInstante } from '../utils/datas';
import { nomeSetor } from '../utils/estrutura';
import { SETORES_PADRAO } from '../config/setores';
import {
  agruparEstadias,
  col,
  estadias,
  ms,
  noPeriodo,
  setorNoInstante,
  soma,
  type Periodo,
} from './comum';

const tf = trl.farmacia;
const c = tf.colunas;

const POSITIVOS: readonly TipoMovimentacao[] = ['entrada', 'devolucao', 'ajuste_positivo'];
export const sinalMovimentacao = (tipo: TipoMovimentacao) => (POSITIVOS.includes(tipo) ? 1 : -1);
const PERDAS: readonly TipoMovimentacao[] = ['perda', 'descarte_vencido', 'ajuste_negativo'];

export const nomeDoMedicamento = (m: Pick<Medicamento, 'nome' | 'concentracao'>) =>
  `${m.nome} ${m.concentracao}`;

export interface DadosFarmacia {
  medicamentos: readonly Medicamento[];
  lotes: readonly Lote[];
  /** As movimentações desde o início do período (as de depois entram no saldo dos controlados). */
  movimentacoes: readonly Movimentacao[];
  dispensacoes: readonly Dispensacao[];
  internacoes: readonly Internacao[];
  leitos: readonly Leito[];
  setores?: readonly Setor[];
}

/**
 * Saldos do período de um medicamento (M28): saldo final = saldo atual − o que mudou depois do
 * período; saldo inicial = final − entradas + saídas. É a conta do livro de controlados.
 */
export function saldosDoPeriodo(
  lotes: readonly Lote[],
  movimentacoes: readonly Movimentacao[],
  p: Pick<Periodo, 'inicio' | 'fim'>,
) {
  const atual = lotes.reduce((s, l) => s + l.quantidadeAtual, 0);
  let depois = 0;
  let entradas = 0;
  let saidas = 0;
  for (const x of movimentacoes) {
    const t = ms(x.em);
    if (t >= p.fim) depois += sinalMovimentacao(x.tipo) * x.quantidade;
    else if (t >= p.inicio) {
      if (sinalMovimentacao(x.tipo) > 0) entradas += x.quantidade;
      else saidas += x.quantidade;
    }
  }
  const saldoFinal = atual - depois;
  return { saldoInicial: saldoFinal - entradas + saidas, entradas, saidas, saldoFinal };
}

export function relatorioFarmacia(
  d: DadosFarmacia,
  p: Periodo,
  medicamentoId: string | undefined,
  lista: FiltroLista | undefined,
) {
  const entra = (m: Medicamento | undefined) =>
    !!m &&
    (!medicamentoId || m.id === medicamentoId) &&
    (!lista || (lista === 'controlados' ? !!m.controlado : m.controlado?.lista === lista));
  const porId = new Map(d.medicamentos.map((m) => [m.id, m]));
  const movs = d.movimentacoes.filter((x) => entra(porId.get(x.medicamentoId)));
  const doPeriodo = movs.filter((x) => noPeriodo(p, x.em));

  // ─── consumo por medicamento ───
  const porMed = new Map<string, Record<TipoMovimentacao, number>>();
  for (const x of doPeriodo) {
    const r =
      porMed.get(x.medicamentoId) ??
      ({
        entrada: 0,
        dispensacao: 0,
        devolucao: 0,
        ajuste_positivo: 0,
        ajuste_negativo: 0,
        perda: 0,
        descarte_vencido: 0,
      } as Record<TipoMovimentacao, number>);
    r[x.tipo] += x.quantidade;
    porMed.set(x.medicamentoId, r);
  }
  const linhasConsumo: ValorCelula[][] = [...porMed]
    .map(([id, r]) => {
      const m = porId.get(id)!;
      return [
        nomeDoMedicamento(m),
        m.controlado?.lista ?? '—',
        r.entrada,
        r.dispensacao,
        r.devolucao,
        r.dispensacao - r.devolucao,
        r.perda + r.descarte_vencido + r.ajuste_negativo,
      ] as ValorCelula[];
    })
    .sort(
      (a, b) => (b[5] as number) - (a[5] as number) || String(a[0]).localeCompare(String(b[0])),
    );
  const consumo: SecaoRelatorio = {
    id: 'consumo',
    titulo: tf.consumo,
    colunas: [
      col(c.medicamento, 'texto'),
      col(c.lista, 'texto'),
      col(c.entradas),
      col(c.dispensado),
      col(c.devolvido),
      col(c.consumo),
      col(c.perdas),
    ],
    linhas: linhasConsumo,
    ...(linhasConsumo.length > 1
      ? {
          total: [trl.tela.total, null, ...[2, 3, 4, 5, 6].map((k) => soma(linhasConsumo, k))],
        }
      : {}),
    grafico: { rotulo: 0, valor: 5 },
  };

  // ─── dispensações por setor ───
  const setores = d.setores?.length ? d.setores : SETORES_PADRAO;
  const internacoes = new Map(d.internacoes.map((i) => [i.id, i]));
  const porInternacao = agruparEstadias(estadias(d.internacoes, d.leitos));
  const dispensacoes = d.dispensacoes.filter(
    (x) =>
      !x.arquivado &&
      x.status === 'realizada' &&
      noPeriodo(p, x.em) &&
      x.itens.some((i) => entra(porId.get(i.medicamentoId))),
  );
  const porSetor = new Map<string, { n: number; unidades: number }>();
  for (const x of dispensacoes) {
    let nome = tf.emergencia;
    if (x.destino.tipo === 'internacao') {
      const i = internacoes.get(x.destino.id);
      const s = i ? setorNoInstante(porInternacao.get(i.id) ?? [], ms(x.em)) : undefined;
      nome = s ? nomeSetor(setores, s) : tf.semSetor;
    }
    const r = porSetor.get(nome) ?? { n: 0, unidades: 0 };
    r.n++;
    r.unidades += x.itens
      .filter((i) => entra(porId.get(i.medicamentoId)))
      .reduce((s, i) => s + i.quantidade - i.devolvido, 0);
    porSetor.set(nome, r);
  }
  const linhasSetor: ValorCelula[][] = [...porSetor]
    .map(([nome, r]) => [nome, r.n, r.unidades])
    .sort((a, b) => (b[1] as number) - (a[1] as number));
  const dispensacoesPorSetor: SecaoRelatorio = {
    id: 'por-setor',
    titulo: tf.porSetor,
    colunas: [col(c.setor, 'texto'), col(c.dispensacoes), col(c.unidades)],
    linhas: linhasSetor,
    ...(linhasSetor.length > 1
      ? { total: [trl.tela.total, soma(linhasSetor, 1), soma(linhasSetor, 2)] }
      : {}),
    grafico: { rotulo: 0, valor: 1 },
  };

  // ─── perdas e descartes ───
  const lotes = new Map(d.lotes.map((l) => [l.id, l]));
  const perdas = doPeriodo
    .filter((x) => PERDAS.includes(x.tipo))
    .sort((a, b) => a.em.localeCompare(b.em));
  const perdasLista: SecaoRelatorio = {
    id: 'perdas',
    titulo: tf.perdasLista,
    colunas: [
      col(c.data, 'data'),
      col(c.medicamento, 'texto'),
      col(c.lote, 'texto'),
      col(c.tipo, 'texto'),
      col(c.quantidade),
      col(c.motivo, 'texto'),
    ],
    linhas: perdas.map((x) => [
      dataDoInstante(x.em),
      nomeDoMedicamento(porId.get(x.medicamentoId)!),
      lotes.get(x.loteId)?.numero ?? '—',
      tf.tipos[x.tipo],
      x.quantidade,
      x.motivo ?? '—',
    ]),
    ...(perdas.length > 1
      ? {
          total: [
            trl.tela.total,
            null,
            null,
            null,
            perdas.reduce((s, x) => s + x.quantidade, 0),
            null,
          ],
        }
      : {}),
  };

  // ─── controlados ───
  const controlados = d.medicamentos
    .filter((m) => m.controlado && entra(m))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const linhasControlados: ValorCelula[][] = controlados.map((m) => {
    const s = saldosDoPeriodo(
      d.lotes.filter((l) => l.medicamentoId === m.id),
      movs.filter((x) => x.medicamentoId === m.id),
      p,
    );
    return [
      nomeDoMedicamento(m),
      m.controlado!.lista,
      s.saldoInicial,
      s.entradas,
      s.saidas,
      s.saldoFinal,
    ];
  });
  const secaoControlados: SecaoRelatorio = {
    id: 'controlados',
    titulo: tf.controlados,
    colunas: [
      col(c.medicamento, 'texto'),
      col(c.lista, 'texto'),
      col(c.saldoInicial),
      col(c.entradas),
      col(c.saidas),
      col(c.saldoFinal),
    ],
    linhas: linhasControlados,
    nota: tf.controladosNota,
  };

  const unidades = soma(linhasConsumo, 5);
  return {
    resumo: [
      { rotulo: tf.dispensacoes, valor: dispensacoes.length, tipo: 'inteiro' as const },
      { rotulo: tf.unidades, valor: unidades, tipo: 'inteiro' as const, ajuda: tf.unidadesAjuda },
      { rotulo: tf.perdas, valor: soma(linhasConsumo, 6), tipo: 'inteiro' as const },
      {
        rotulo: tf.medicamentos,
        valor: linhasConsumo.filter((l) => (l[3] as number) > 0).length,
        tipo: 'inteiro' as const,
      },
    ],
    secoes: [consumo, dispensacoesPorSetor, perdasLista, secaoControlados],
  };
}
