/**
 * BL-40.2 — Relatório da emergência: atendimentos por cor e desfecho, tempo até o chamado, acima do
 * prazo e evasões. O tempo médio por cor é a mesma função do Painel (R-RL1).
 */
import { tempoAlvoMin } from '../config/registro-parametros';
import { trl } from '../i18n/pt-BR/relatorios';
import type { Atendimento, CorRisco, SecaoRelatorio, TipoDesfecho, ValorCelula } from '../types';
import { CORES_RISCO } from '../types/emergencia';
import { esperaMediaPorCor, momentoDoChamado } from '../utils/indicadores-operacionais';
import { minutosDesde } from '../utils/tempos';
import { col, indiceDoDia, media, ms, noPeriodo, porcento, soma, type Periodo } from './comum';

const te = trl.emergencia;
const c = te.colunas;
const DESFECHOS: readonly TipoDesfecho[] = [
  'alta',
  'internacao',
  'transferencia',
  'obito',
  'evasao',
];

/**
 * Passou do tempo-alvo da cor (R-E3)? Conta o chamado; sem chamado, o desfecho (evasão, por
 * exemplo); ainda esperando, agora — como o "acima do prazo" do Painel.
 */
export function acimaDoPrazo(a: Atendimento, momento: Date): boolean {
  if (!a.prazo) return false;
  const referencia = momentoDoChamado(a) ?? a.desfecho?.em ?? momento.toISOString();
  return ms(referencia) > ms(a.prazo);
}

const esperaAteChamado = (a: Atendimento) => {
  const em = momentoDoChamado(a);
  return em ? minutosDesde(a.chegadaEm, em) : undefined;
};

export function relatorioEmergencia(
  atendimentos: readonly Atendimento[],
  p: Periodo,
  cor: CorRisco | undefined,
  momento: Date,
) {
  const lista = atendimentos.filter(
    (a) => !a.arquivado && noPeriodo(p, a.chegadaEm) && (!cor || a.risco === cor),
  );
  const espera = esperaMediaPorCor(lista, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY);
  const chamados = lista.filter((a) => momentoDoChamado(a));
  const evasao = (a: Atendimento) => a.desfecho?.tipo === 'evasao';

  // ─── por cor ───
  const grupos: { rotulo: string; cor?: CorRisco; itens: Atendimento[] }[] = [
    ...CORES_RISCO.filter((x) => !cor || x === cor).map((x) => ({
      rotulo: te.cores[x],
      cor: x,
      itens: lista.filter((a) => a.risco === x),
    })),
    ...(cor ? [] : [{ rotulo: te.semClassificacao, itens: lista.filter((a) => !a.risco) }]),
  ];
  const linhasCor: ValorCelula[][] = grupos.map((g) => {
    const acima = g.itens.filter((a) => acimaDoPrazo(a, momento)).length;
    return [
      g.rotulo,
      g.itens.length,
      g.itens.filter((a) => momentoDoChamado(a)).length,
      g.cor ? (espera[g.cor] ?? null) : null,
      g.cor ? tempoAlvoMin(g.cor) : null,
      acima,
      g.cor ? porcento(acima, g.itens.length) : null,
      g.itens.filter(evasao).length,
    ];
  });
  const totalAcima = soma(linhasCor, 5);
  const esperaGeral = media(
    chamados.map(esperaAteChamado).filter((x): x is number => x !== undefined),
  );
  const classificados = lista.filter((a) => a.risco).length;

  const porCor: SecaoRelatorio = {
    id: 'por-cor',
    titulo: te.porCor,
    colunas: [
      col(c.cor, 'texto'),
      col(c.atendimentos),
      col(c.chamados),
      col(c.esperaMedia, 'minutos'),
      col(c.tempoAlvo, 'minutos'),
      col(c.acimaDoPrazo),
      col(c.percentualAcima, 'percentual'),
      col(c.evasoes),
    ],
    linhas: linhasCor,
    total: [
      trl.tela.total,
      lista.length,
      chamados.length,
      esperaGeral,
      null,
      totalAcima,
      porcento(totalAcima, classificados),
      soma(linhasCor, 7),
    ],
    grafico: { rotulo: 0, valor: 1 },
  };

  // ─── por desfecho ───
  const linhasDesfecho: ValorCelula[][] = DESFECHOS.map((tipo) => {
    const n = lista.filter((a) => a.status === 'encerrado' && a.desfecho?.tipo === tipo).length;
    return [te.desfechos[tipo], n, porcento(n, lista.length)];
  });
  const abertos = lista.filter((a) => a.status !== 'encerrado').length;
  linhasDesfecho.push([te.emAberto, abertos, porcento(abertos, lista.length)]);
  const porDesfecho: SecaoRelatorio = {
    id: 'por-desfecho',
    titulo: te.porDesfecho,
    colunas: [col(c.desfecho, 'texto'), col(c.quantidade), col(c.percentual, 'percentual')],
    linhas: linhasDesfecho,
    total: [trl.tela.total, lista.length, lista.length > 0 ? 100 : null],
    grafico: { rotulo: 0, valor: 1 },
  };

  // ─── por dia ───
  const dia = p.dias.map(() => ({ n: 0, alta: 0, esperas: [] as number[] }));
  for (const a of lista) {
    const k = indiceDoDia(p, ms(a.chegadaEm));
    if (k < 0) continue;
    dia[k].n++;
    if (a.risco === 'vermelho' || a.risco === 'laranja') dia[k].alta++;
    const e = esperaAteChamado(a);
    if (e !== undefined) dia[k].esperas.push(e);
  }
  const porDia: SecaoRelatorio = {
    id: 'por-dia',
    titulo: te.porDia,
    colunas: [
      col(c.dia, 'data'),
      col(c.atendimentos),
      col(c.altaPrioridade),
      col(c.esperaMedia, 'minutos'),
    ],
    linhas: p.dias.map((d, k) => [d, dia[k].n, dia[k].alta, media(dia[k].esperas)]),
    grafico: { rotulo: 0, valor: 1 },
  };

  return {
    resumo: [
      { rotulo: te.atendimentos, valor: lista.length, tipo: 'inteiro' as const },
      { rotulo: te.chamados, valor: chamados.length, tipo: 'inteiro' as const },
      {
        rotulo: te.esperaMedia,
        valor: esperaGeral,
        tipo: 'minutos' as const,
        ajuda: te.esperaMediaAjuda,
      },
      {
        rotulo: te.acimaDoPrazo,
        valor: totalAcima,
        tipo: 'inteiro' as const,
        ajuda: te.acimaDoPrazoAjuda,
      },
      { rotulo: te.evasoes, valor: lista.filter(evasao).length, tipo: 'inteiro' as const },
    ],
    secoes: [porCor, porDesfecho, porDia],
  };
}
