/**
 * Fase 35 (BL-23, D40, R-CID1) — CID-10: a tabela (montada a partir do formato compacto de
 * `dados/cid10.json` ou das linhas do banco), a busca por código ou descrição sem acento e a
 * conferência do diagnóstico. Os dois modos usam estas funções: o navegador sobre a tabela
 * carregada sob demanda, a API sobre a tabela que ela importou no banco.
 */
import type {
  CapituloCid,
  CodigoCid,
  Diagnostico,
  DiagnosticoCid,
  EntradaDiagnostico,
  GrupoCid,
  ResultadoCid,
  Sexo,
} from '../types';
import { normalizar } from './busca';

/** O formato de `dados/cid10.json` (ver `scripts/gerar-cid10.ts`). */
export interface TabelaCidCompacta {
  versao: string;
  capitulos: [number, string, string, string][];
  grupos: [string, string, string][];
  codigos: ([string, string] | [string, string, string])[];
}

export interface TabelaCid {
  versao: string;
  capitulos: CapituloCid[];
  grupos: GrupoCid[];
  codigos: CodigoCid[];
  porCodigo: ReadonlyMap<string, CodigoCid>;
  /** Para a busca: o código sem ponto e a descrição sem acento, na mesma ordem de `codigos`. */
  indice: { codigo: string; descricao: string }[];
}

/** `J189`, `j18.9`, ` J18.9 ` → `J18.9`; `A33` → `A33`; o que não tem cara de CID → undefined. */
export function normalizarCodigoCid(texto: string): string | undefined {
  const c = texto.trim().toUpperCase().replace('.', '');
  if (!/^[A-Z]\d{2}[0-9X]?$/.test(c)) return undefined;
  return c.length === 4 ? `${c.slice(0, 3)}.${c.slice(3)}` : c;
}

/** O capítulo pelo intervalo de categorias (`J18` está em J00–J99). */
export const capituloDoCodigo = (capitulos: readonly CapituloCid[], codigo: string) =>
  capitulos.find((c) => codigo.slice(0, 3) >= c.inicio && codigo.slice(0, 3) <= c.fim)?.numero ?? 0;

export function montarTabelaCid(
  versao: string,
  capitulos: CapituloCid[],
  grupos: GrupoCid[],
  codigos: CodigoCid[],
): TabelaCid {
  return {
    versao,
    capitulos,
    grupos,
    codigos,
    porCodigo: new Map(codigos.map((c) => [c.codigo, c])),
    indice: codigos.map((c) => ({
      codigo: c.codigo.replace('.', '').toLowerCase(),
      descricao: normalizar(c.descricao),
    })),
  };
}

export function tabelaDoCompacto(t: TabelaCidCompacta): TabelaCid {
  const capitulos = t.capitulos.map(([numero, inicio, fim, descricao]) => ({
    numero,
    inicio,
    fim,
    descricao,
  }));
  const codigos = t.codigos.map(([codigo, descricao, marcas = '']): CodigoCid => {
    const sexo = marcas.includes('F') ? 'F' : marcas.includes('M') ? 'M' : undefined;
    return {
      codigo,
      descricao,
      categoria: codigo.slice(0, 3),
      capitulo: capituloDoCodigo(capitulos, codigo),
      escolhivel: !marcas.includes('c'),
      ...(sexo ? { sexo } : {}),
      ...(marcas.includes('*') ? { asterisco: true } : {}),
    };
  });
  return montarTabelaCid(
    t.versao,
    capitulos,
    t.grupos.map(([inicio, fim, descricao]) => ({ inicio, fim, descricao })),
    codigos,
  );
}

export const resultadoCid = (c: CodigoCid): ResultadoCid => ({
  codigo: c.codigo,
  descricao: c.descricao,
  escolhivel: c.escolhivel,
  ...(c.sexo ? { sexo: c.sexo } : {}),
  ...(c.asterisco ? { asterisco: true } : {}),
});

/** `J18.9 — Pneumonia não especificada`. */
export const rotuloCid = (d: Pick<DiagnosticoCid, 'codigo' | 'descricao'>) =>
  `${d.codigo} — ${d.descricao}`;

export const LIMITE_BUSCA_CID = 20;

/**
 * BL-23.2: busca por código (prefixo, com ou sem ponto) ou pela descrição sem acento (todas as
 * palavras). Ordem: código exato, prefixo do código, descrição que começa pelo termo, palavra que
 * começa pelo termo, e o resto; no empate, a descrição mais curta (a mais geral) e o código.
 * Por padrão, só os códigos que podem ser escolhidos.
 */
export function buscarCid(
  tabela: TabelaCid,
  termo: string,
  opcoes: { limite?: number; todos?: boolean } = {},
): CodigoCid[] {
  const t = normalizar(termo);
  if (!t) return [];
  const limite = opcoes.limite ?? LIMITE_BUSCA_CID;
  const tCodigo = t.replace('.', '');
  const pareceCodigo = /^[a-z]\d/.test(tCodigo);
  const palavras = t.split(' ');
  const achados: { c: CodigoCid; nota: number }[] = [];
  tabela.codigos.forEach((c, i) => {
    if (!opcoes.todos && !c.escolhivel) return;
    const ix = tabela.indice[i]!;
    let nota: number | undefined;
    if (pareceCodigo && ix.codigo.startsWith(tCodigo)) nota = ix.codigo === tCodigo ? 0 : 1;
    else if (palavras.every((p) => ix.descricao.includes(p)))
      nota = ix.descricao.startsWith(t)
        ? 2
        : ix.descricao.split(' ').some((w) => w.startsWith(palavras[0]!))
          ? 3
          : 4;
    if (nota !== undefined) achados.push({ c, nota });
  });
  return achados
    .sort(
      (a, b) =>
        a.nota - b.nota ||
        (a.nota <= 1 ? 0 : a.c.descricao.length - b.c.descricao.length) ||
        a.c.codigo.localeCompare(b.c.codigo),
    )
    .slice(0, limite)
    .map((x) => x.c);
}

// ------------------------------------------------------------------ Diagnóstico

export type FalhaDiagnostico =
  'cid_obrigatorio' | 'cid_nao_encontrado' | 'cid_nao_escolhivel' | 'cid_asterisco' | 'cid_sexo';

export class ErroDiagnostico extends Error {
  readonly falha: FalhaDiagnostico;
  /** `diagnostico.principal` ou `diagnostico.secundarios.2`. */
  readonly campo: string;
  readonly sexo?: 'F' | 'M';
  constructor(falha: FalhaDiagnostico, campo: string, sexo?: 'F' | 'M') {
    super(falha);
    this.falha = falha;
    this.campo = campo;
    if (sexo) this.sexo = sexo;
  }
}

const SEXO_DO_CID: Partial<Record<Sexo, 'F' | 'M'>> = { feminino: 'F', masculino: 'M' };

function conferir(
  tabela: Pick<TabelaCid, 'porCodigo'>,
  codigo: string,
  campo: string,
  sexo: Sexo | undefined,
  principal: boolean,
): DiagnosticoCid {
  const c = tabela.porCodigo.get(normalizarCodigoCid(codigo) ?? codigo);
  if (!c) throw new ErroDiagnostico('cid_nao_encontrado', campo);
  if (!c.escolhivel) throw new ErroDiagnostico('cid_nao_escolhivel', campo);
  if (principal && c.asterisco) throw new ErroDiagnostico('cid_asterisco', campo);
  const doPaciente = sexo ? SEXO_DO_CID[sexo] : undefined;
  if (c.sexo && doPaciente && c.sexo !== doPaciente)
    throw new ErroDiagnostico('cid_sexo', campo, c.sexo);
  return { codigo: c.codigo, descricao: c.descricao };
}

/**
 * R-CID1: confere os códigos na tabela e guarda a descrição de cada um. Sem principal, sem
 * diagnóstico (ou `obrigatorio`, quando `exigir`). Regras: o código existe; é subcategoria ou
 * categoria sem subdivisão; o principal não é asterisco; a restrição de sexo do DATASUS bate com
 * o sexo do paciente (outro ou não informado: sem conferência).
 */
export function resolverDiagnostico(
  entrada: EntradaDiagnostico | undefined,
  tabela: Pick<TabelaCid, 'porCodigo'>,
  opcoes: { sexo?: Sexo; exigir?: boolean } = {},
): Diagnostico | undefined {
  if (!entrada?.principal) {
    if (opcoes.exigir) throw new ErroDiagnostico('cid_obrigatorio', 'diagnostico.principal');
    return undefined;
  }
  return {
    principal: conferir(tabela, entrada.principal, 'diagnostico.principal', opcoes.sexo, true),
    secundarios: (entrada.secundarios ?? []).map((c, i) =>
      conferir(tabela, c, `diagnostico.secundarios.${i}`, opcoes.sexo, false),
    ),
  };
}

/** A entrada de um diagnóstico gravado (para preencher o formulário com o que já existe). */
export const entradaDoDiagnostico = (d?: Diagnostico): EntradaDiagnostico =>
  d ? { principal: d.principal.codigo, secundarios: d.secundarios.map((s) => s.codigo) } : {};
