/**
 * BL-40.5 — Relatório por diagnóstico: internações e atendimentos por capítulo e categoria do
 * CID-10 (só o CID principal; Fase 35).
 */
import { trl } from '../i18n/pt-BR/relatorios';
import type { Atendimento, Internacao, Leito, SecaoRelatorio, ValorCelula } from '../types';
import { capituloDoCodigo, type TabelaCid } from '../utils/cid10';
import { agruparEstadias, col, estadias, noPeriodo, porcento, soma, type Periodo } from './comum';

const td = trl.diagnosticos;
const c = td.colunas;

const ROMANOS: [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];
/** 22 → "XXII" (os capítulos do CID-10 vão de I a XXII). */
export function romano(n: number): string {
  let r = '';
  let resto = n;
  for (const [v, s] of ROMANOS) {
    while (resto >= v) {
      r += s;
      resto -= v;
    }
  }
  return r;
}

export function relatorioDiagnosticos(
  d: {
    internacoes: readonly Internacao[];
    atendimentos: readonly Atendimento[];
    leitos: readonly Leito[];
  },
  tabela: TabelaCid,
  p: Periodo,
  setorId: string | undefined,
) {
  const porInternacao = agruparEstadias(estadias(d.internacoes, d.leitos));
  const internacoes = d.internacoes.filter(
    (i) =>
      !i.arquivado &&
      noPeriodo(p, i.inicio) &&
      (!setorId || porInternacao.get(i.id)?.[0]?.setorId === setorId),
  );
  const atendimentos = setorId
    ? []
    : d.atendimentos.filter((a) => !a.arquivado && noPeriodo(p, a.chegadaEm));
  const codigos = [
    ...internacoes.flatMap((i) =>
      i.diagnostico ? [{ codigo: i.diagnostico.principal.codigo, de: 0 }] : [],
    ),
    ...atendimentos.flatMap((a) =>
      a.diagnostico ? [{ codigo: a.diagnostico.principal.codigo, de: 1 }] : [],
    ),
  ];

  const capitulos = new Map<number, [number, number]>();
  const categorias = new Map<string, [number, number]>();
  for (const x of codigos) {
    const cap = capituloDoCodigo(tabela.capitulos, x.codigo);
    const cat = x.codigo.slice(0, 3);
    const a = capitulos.get(cap) ?? [0, 0];
    a[x.de]++;
    capitulos.set(cap, a);
    const b = categorias.get(cat) ?? [0, 0];
    b[x.de]++;
    categorias.set(cat, b);
  }
  const nomeCapitulo = (n: number) => {
    const cap = tabela.capitulos.find((x) => x.numero === n);
    return cap ? td.capitulo(romano(n), cap.descricao) : '—';
  };

  const linhasCap: ValorCelula[][] = [...capitulos]
    .sort((a, b) => a[0] - b[0])
    .map(([n, [i, a]]) => [nomeCapitulo(n), i, a, i + a]);
  const porCapitulo: SecaoRelatorio = {
    id: 'por-capitulo',
    titulo: td.porCapitulo,
    colunas: [col(c.capitulo, 'texto'), col(c.internacoes), col(c.atendimentos), col(c.total)],
    linhas: linhasCap,
    ...(linhasCap.length > 1
      ? {
          total: [trl.tela.total, soma(linhasCap, 1), soma(linhasCap, 2), soma(linhasCap, 3)],
        }
      : {}),
    grafico: { rotulo: 0, valor: 3 },
    nota: td.versao(tabela.versao),
  };

  const linhasCat: ValorCelula[][] = [...categorias]
    .map(([cat, [i, a]]) => {
      const desc = tabela.porCodigo.get(cat)?.descricao;
      return [
        desc ? `${cat} — ${desc}` : cat,
        romano(capituloDoCodigo(tabela.capitulos, cat)) || '—',
        i,
        a,
        i + a,
      ];
    })
    .sort(
      (a, b) => (b[4] as number) - (a[4] as number) || String(a[0]).localeCompare(String(b[0])),
    );
  const porCategoria: SecaoRelatorio = {
    id: 'por-categoria',
    titulo: td.porCategoria,
    colunas: [
      col(c.categoria, 'texto'),
      col(c.capitulo, 'texto'),
      col(c.internacoes),
      col(c.atendimentos),
      col(c.total),
    ],
    linhas: linhasCat,
    ...(setorId ? { nota: td.semSetorNota } : {}),
  };

  const comCidI = internacoes.filter((i) => i.diagnostico).length;
  const comCidA = atendimentos.filter((a) => a.diagnostico).length;
  return {
    resumo: [
      { rotulo: td.internacoes, valor: internacoes.length, tipo: 'inteiro' as const },
      {
        rotulo: td.internacoesComCid,
        valor: porcento(comCidI, internacoes.length),
        tipo: 'percentual' as const,
        ajuda: td.codificadasAjuda,
      },
      { rotulo: td.atendimentos, valor: atendimentos.length, tipo: 'inteiro' as const },
      {
        rotulo: td.atendimentosComCid,
        valor: porcento(comCidA, atendimentos.length),
        tipo: 'percentual' as const,
      },
    ],
    secoes: [porCapitulo, porCategoria],
  };
}
