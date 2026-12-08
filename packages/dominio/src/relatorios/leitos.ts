/**
 * BL-40.1 — Relatório de leitos: ocupação por setor e por dia, permanência média, giro, altas por
 * tipo e a higienização em andamento. A ocupação agora, a permanência e o giro saem das mesmas
 * funções do Painel (R-RL1).
 */
import { higienizacaoRefMin } from '../config/registro-parametros';
import { SETORES_PADRAO } from '../config/setores';
import { trl } from '../i18n/pt-BR/relatorios';
import type {
  Internacao,
  Leito,
  SecaoRelatorio,
  Setor,
  SolicitacaoLeito,
  TipoAlta,
  ValorCelula,
} from '../types';
import { leitoAtivo, nomeSetor, setoresAtivos } from '../utils/estrutura';
import {
  calcularIndicadoresLeitos,
  giroLeito,
  permanenciaMedia,
} from '../utils/indicadores-operacionais';
import { minutosDesde } from '../utils/tempos';
import {
  agruparEstadias,
  col,
  estadias,
  ms,
  noPeriodo,
  porcento,
  setorNoInstante,
  soma,
  type Periodo,
} from './comum';

const tl = trl.leitos;
const c = tl.colunas;
const TIPOS_ALTA: readonly TipoAlta[] = ['melhorada', 'a_pedido', 'transferencia', 'obito'];

export interface DadosLeitos {
  setores?: readonly Setor[];
  leitos: readonly Leito[];
  internacoes: readonly Internacao[];
  solicitacoes: readonly SolicitacaoLeito[];
}

export function relatorioLeitos(
  d: DadosLeitos,
  p: Periodo,
  setorId: string | undefined,
  momento: Date,
) {
  const todosSetores = d.setores?.length ? d.setores : SETORES_PADRAO;
  const setores = setoresAtivos(todosSetores, 'internacao').filter(
    (s) => !setorId || s.id === setorId,
  );
  const painel = calcularIndicadoresLeitos(
    {
      leitos: d.leitos,
      internacoes: d.internacoes,
      solicitacoes: d.solicitacoes,
      setores: todosSetores,
    },
    momento,
  );
  const agora = momento.getTime();
  const lista = estadias(d.internacoes, d.leitos);
  const porInternacao = agruparEstadias(lista);
  const daqui = new Set(setores.map((s) => s.id));

  // Censo da meia-noite (o fim de cada dia); o dia de hoje conta agora.
  const censo = (t: number) => {
    const n = new Map<string, number>();
    for (const e of lista) {
      if (e.inicio <= t && t < e.fim && e.setorId) n.set(e.setorId, (n.get(e.setorId) ?? 0) + 1);
    }
    return n;
  };
  const instantes = p.dias.map((_, k) => Math.min(p.limites[k + 1] - 1, agora));
  const censos = instantes.map(censo);

  const iniciadas = d.internacoes.filter((i) => !i.arquivado && noPeriodo(p, i.inicio));
  const encerradas = d.internacoes.filter(
    (i) => !i.arquivado && i.status === 'encerrada' && i.alta && noPeriodo(p, i.alta.em),
  );
  const setorDaEntrada = (i: Internacao) => porInternacao.get(i.id)?.[0]?.setorId;
  const setorDaAlta = (i: Internacao) =>
    setorNoInstante(porInternacao.get(i.id) ?? [], ms(i.alta!.em) - 1);

  // ─── por setor ───
  const linhasSetor: ValorCelula[][] = [];
  let somaOcupados = 0;
  let somaLeitosDia = 0;
  for (const s of setores) {
    const ind = painel.setores.find((x) => x.setorId === s.id);
    const operacionais =
      ind?.operacionais ??
      d.leitos.filter((l) => l.setorId === s.id && leitoAtivo(l) && l.status !== 'bloqueado')
        .length;
    const ocupadosPorDia = censos.map((m) => m.get(s.id) ?? 0);
    const ocupados = ocupadosPorDia.reduce((a, b) => a + b, 0);
    somaOcupados += ocupados;
    somaLeitosDia += operacionais * p.dias.length;
    const altas = encerradas.filter((i) => setorDaAlta(i) === s.id);
    linhasSetor.push([
      s.nome,
      operacionais,
      ind?.percentual ?? 0,
      porcento(ocupados, operacionais * p.dias.length),
      porcento(Math.max(0, ...ocupadosPorDia), operacionais),
      iniciadas.filter((i) => setorDaEntrada(i) === s.id).length,
      altas.length,
      permanenciaMedia(altas),
      giroLeito(altas.length, operacionais),
    ]);
  }
  const altasDaqui = encerradas.filter((i) => daqui.has(setorDaAlta(i) ?? ''));
  const operacionaisTotal = soma(linhasSetor, 1);
  const ocupacaoAgora = setorId
    ? (painel.setores.find((x) => x.setorId === setorId)?.percentual ?? 0)
    : painel.percentual;

  const porSetor: SecaoRelatorio = {
    id: 'por-setor',
    titulo: tl.porSetor,
    colunas: [
      col(c.setor, 'texto'),
      col(c.operacionais),
      col(c.ocupacaoAgora, 'percentual'),
      col(c.ocupacaoMedia, 'percentual'),
      col(c.pico, 'percentual'),
      col(c.internacoes),
      col(c.altas),
      col(c.permanencia, 'decimal'),
      col(c.giro, 'decimal'),
    ],
    linhas: linhasSetor,
    ...(linhasSetor.length > 1
      ? {
          total: [
            trl.tela.total,
            operacionaisTotal,
            ocupacaoAgora,
            porcento(somaOcupados, somaLeitosDia),
            null,
            soma(linhasSetor, 5),
            soma(linhasSetor, 6),
            permanenciaMedia(altasDaqui),
            giroLeito(altasDaqui.length, operacionaisTotal),
          ],
        }
      : {}),
    grafico: { rotulo: 0, valor: 3 },
  };

  // ─── por dia ───
  const porDia: SecaoRelatorio = {
    id: 'por-dia',
    titulo: tl.porDia,
    colunas: [col(c.dia, 'data'), col(c.ocupados), col(c.ocupacao, 'percentual')],
    linhas: p.dias.map((dia, k) => {
      const n = setores.reduce((sm, s) => sm + (censos[k].get(s.id) ?? 0), 0);
      return [dia, n, porcento(n, operacionaisTotal)];
    }),
    grafico: { rotulo: 0, valor: 2 },
  };

  // ─── altas por tipo ───
  const linhasAlta = TIPOS_ALTA.map((tipo) => {
    const n = altasDaqui.filter((i) => i.alta!.tipo === tipo).length;
    return [tl.tiposAlta[tipo], n, porcento(n, altasDaqui.length)];
  });
  const altasPorTipo: SecaoRelatorio = {
    id: 'altas-por-tipo',
    titulo: tl.altasPorTipo,
    colunas: [col(c.tipo, 'texto'), col(c.quantidade), col(c.percentual, 'percentual')],
    linhas: linhasAlta,
    total: [trl.tela.total, altasDaqui.length, altasDaqui.length > 0 ? 100 : null],
    grafico: { rotulo: 0, valor: 1 },
  };

  // ─── higienização agora ───
  const higienizando = d.leitos
    .filter((l) => l.status === 'higienizacao' && daqui.has(l.setorId))
    .sort((a, b) => a.desde.localeCompare(b.desde));
  const higienizacao: SecaoRelatorio = {
    id: 'higienizacao',
    titulo: tl.higienizacao,
    colunas: [
      col(c.leito, 'texto'),
      col(c.setor, 'texto'),
      col(c.tipoHigienizacao, 'texto'),
      col(c.minutos, 'minutos'),
      col(c.referencia, 'minutos'),
      col(c.atrasada, 'texto'),
    ],
    linhas: higienizando.map((l) => {
      const tipo = l.higienizacao?.tipo ?? 'terminal';
      const minutos = minutosDesde(l.desde, momento);
      return [
        l.codigo,
        nomeSetor(todosSetores, l.setorId),
        tl.tiposHigienizacao[tipo],
        minutos,
        higienizacaoRefMin(tipo),
        minutos > higienizacaoRefMin(tipo) ? trl.arquivo.sim : trl.arquivo.nao,
      ];
    }),
    nota: tl.higienizacaoNota,
  };

  const daquiEntrada = iniciadas.filter((i) => daqui.has(setorDaEntrada(i) ?? ''));
  return {
    resumo: [
      {
        rotulo: tl.ocupacaoAgora,
        valor: ocupacaoAgora,
        tipo: 'percentual' as const,
        ajuda: tl.ocupacaoAgoraAjuda,
      },
      {
        rotulo: tl.ocupacaoMedia,
        valor: porcento(somaOcupados, somaLeitosDia),
        tipo: 'percentual' as const,
        ajuda: tl.ocupacaoMediaAjuda,
      },
      { rotulo: tl.internacoes, valor: daquiEntrada.length, tipo: 'inteiro' as const },
      { rotulo: tl.altas, valor: altasDaqui.length, tipo: 'inteiro' as const },
      { rotulo: tl.permanencia, valor: permanenciaMedia(altasDaqui), tipo: 'decimal' as const },
      {
        rotulo: tl.giro,
        valor: giroLeito(altasDaqui.length, operacionaisTotal),
        tipo: 'decimal' as const,
        ajuda: tl.giroAjuda,
      },
    ],
    secoes: [porSetor, porDia, altasPorTipo, higienizacao],
  };
}
