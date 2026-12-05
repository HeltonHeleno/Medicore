/**
 * Fase 34 (BL-30, D39, R-ES1, R-ES2) — Estrutura hospitalar editável.
 *
 * As consultas (nome, tipo, departamento do setor) e as operações (criar, editar, desativar e
 * reativar setores e leitos) ficam aqui, puras, para os dois modos rodarem a mesma regra: os
 * serviços só leem as coleções, chamam a função e gravam o resultado.
 *
 * - D39: nada é excluído. Setor e leito saem de uso pela **desativação**, com motivo, data e autor.
 * - R-ES1: o código do leito é único e não muda depois do primeiro uso.
 * - R-ES2: só se desativa leito livre ou bloqueado (ocupado, reservado ou em higienização dá E-16);
 *   setor só sem leito ativo. O leito desativado sai do mapa, dos compatíveis e da ocupação.
 */
import { DEPARTAMENTO_PADRAO_INTERNACAO } from '../config/setores';
import type {
  Atendimento,
  Desativacao,
  Internacao,
  Leito,
  LeitoDaEstrutura,
  PerfilLeito,
  Setor,
  TipoSetor,
} from '../types';
import { normalizar } from './busca';

// ------------------------------------------------------------------ Consultas

/** Setores na ordem do mapa (ordem, depois nome). */
export const setoresOrdenados = (setores: readonly Setor[]): Setor[] =>
  [...setores].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'));

export const setorAtivo = (s: Pick<Setor, 'desativacao'>): boolean => !s.desativacao;

/** Setores em uso, na ordem do mapa; com `tipo`, só os daquele tipo. */
export const setoresAtivos = (setores: readonly Setor[], tipo?: TipoSetor): Setor[] =>
  setoresOrdenados(setores).filter((s) => setorAtivo(s) && (!tipo || s.tipo === tipo));

export const nomeSetor = (setores: readonly Setor[], id: string): string =>
  setores.find((s) => s.id === id)?.nome ?? id;

export const tipoSetor = (setores: readonly Setor[], id: string): TipoSetor | undefined =>
  setores.find((s) => s.id === id)?.tipo;

export const ehSetorInternacao = (setores: readonly Setor[], id: string): boolean =>
  tipoSetor(setores, id) === 'internacao';

/** Setor de internação em uso: o único que aceita internações e pedidos novos. */
export const ehSetorInternacaoAtivo = (setores: readonly Setor[], id: string): boolean =>
  setores.some((s) => s.id === id && s.tipo === 'internacao' && setorAtivo(s));

export const departamentoDoSetor = (setores: readonly Setor[], id?: string): string =>
  (id ? setores.find((s) => s.id === id)?.departamentoId : undefined) ??
  DEPARTAMENTO_PADRAO_INTERNACAO;

export const leitoAtivo = (l: Pick<Leito, 'status'>): boolean => l.status !== 'desativado';

/**
 * R-ES1: o leito já foi usado (o código ficou em registros) se está ou esteve ocupado ou
 * reservado: uma internação nele ou passando por ele, uma observação da emergência, ou a
 * situação atual diferente de livre, bloqueado ou desativado.
 */
export function leitoFoiUsado(
  leito: Leito,
  d: { internacoes: readonly Internacao[]; atendimentos: readonly Atendimento[] },
): boolean {
  if (!['livre', 'bloqueado', 'desativado'].includes(leito.status)) return true;
  if (
    d.internacoes.some(
      (i) =>
        i.leitoId === leito.id ||
        i.eventos.some((e) => e.de === leito.codigo || e.para === leito.codigo),
    )
  )
    return true;
  return d.atendimentos.some(
    (a) =>
      a.leitoObservacaoId === leito.id ||
      a.eventos.some((e) => 'para' in e && e.para === leito.codigo),
  );
}

/** O leito como a tela da estrutura vê: sem os ponteiros de ocupação, com o "já usado". */
export const leitoDaEstrutura = (l: Leito, usado: boolean): LeitoDaEstrutura => ({
  id: l.id,
  codigo: l.codigo,
  setorId: l.setorId,
  ...(l.quarto ? { quarto: l.quarto } : {}),
  perfil: l.perfil,
  isolamento: l.isolamento,
  status: l.status,
  desde: l.desde,
  ...(l.desativacao ? { desativacao: l.desativacao } : {}),
  versao: l.versao,
  criadoEm: l.criadoEm,
  atualizadoEm: l.atualizadoEm,
  usado,
});

/** Sugestão de prefixo para os códigos de um setor (as 3 primeiras letras, sem acento). */
export const prefixoDoSetor = (nome: string): string =>
  normalizar(nome)
    .replace(/[^a-z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'LT';

/**
 * BL-30.2: códigos de N leitos de um quarto — `ENF-305A`, `ENF-305B`… (um leito só: `ENF-305`).
 * Sem quarto, numera depois do maior número já usado no prefixo: `UTI-11`, `UTI-12`…
 */
export function sugerirCodigos(
  prefixo: string,
  quarto: string | undefined,
  quantidade: number,
  existentes: readonly string[],
): string[] {
  const p = prefixo.trim().toUpperCase();
  const q = quarto?.trim().toUpperCase();
  if (q) {
    if (quantidade === 1) return [`${p}-${q}`];
    return Array.from({ length: quantidade }, (_, i) => `${p}-${q}${String.fromCharCode(65 + i)}`);
  }
  const re = new RegExp(`^${p.replace(/[^A-Z0-9]/g, '')}-(\\d+)$`);
  const maior = existentes.reduce((m, c) => {
    const n = re.exec(c)?.[1];
    return n ? Math.max(m, Number(n)) : m;
  }, 0);
  return Array.from(
    { length: quantidade },
    (_, i) => `${p}-${String(maior + i + 1).padStart(2, '0')}`,
  );
}

// ------------------------------------------------------------------ Operações

export interface ContextoEstrutura {
  gerarId: () => string;
  momento: string;
  autoria: { autor: string; autorId?: string };
}

export type FalhaEstrutura =
  | 'nome_repetido'
  | 'codigo_repetido'
  | 'codigo_em_uso'
  | 'leito_em_uso'
  | 'setor_com_leitos'
  | 'setor_desativado'
  | 'tipo_com_leitos'
  | 'ja_desativado'
  | 'nao_desativado';

export class ErroEstrutura extends Error {
  readonly falha: FalhaEstrutura;
  /** Campo da tela (`nome`, `codigo`, `codigos.2`…). */
  readonly campo?: string;
  /** Quantos leitos ativos impedem desativar o setor. */
  readonly quantidade?: number;
  constructor(falha: FalhaEstrutura, extra: { campo?: string; quantidade?: number } = {}) {
    super(falha);
    this.falha = falha;
    if (extra.campo) this.campo = extra.campo;
    if (extra.quantidade !== undefined) this.quantidade = extra.quantidade;
  }
}

export interface DadosSetor {
  nome: string;
  tipo: TipoSetor;
  ordem: number;
  departamentoId?: string;
}

export interface DadosLeitosNovos {
  setorId: string;
  quarto?: string;
  codigos: string[];
  perfil: PerfilLeito;
  isolamento: boolean;
}

export interface DadosLeito {
  codigo: string;
  quarto?: string;
  perfil: PerfilLeito;
  isolamento: boolean;
}

const desativacao = (motivo: string, ctx: ContextoEstrutura): Desativacao => ({
  motivo,
  em: ctx.momento,
  ...ctx.autoria,
});

const mesmoNome = (a: string, b: string) => normalizar(a).trim() === normalizar(b).trim();

function conferirNome(setores: readonly Setor[], nome: string, ignorar?: string) {
  if (setores.some((s) => s.id !== ignorar && mesmoNome(s.nome, nome)))
    throw new ErroEstrutura('nome_repetido', { campo: 'nome' });
}

const semDepartamento = <T extends { departamentoId?: string }>(d: T) => {
  const { departamentoId, ...resto } = d;
  return departamentoId ? { ...resto, departamentoId } : resto;
};

/** BL-30.1: setor novo (nome único sem acento e sem diferença de maiúsculas; E-02). */
export function criarSetor(
  setores: readonly Setor[],
  dados: DadosSetor,
  ctx: ContextoEstrutura,
): Setor {
  conferirNome(setores, dados.nome);
  return {
    id: ctx.gerarId(),
    ...semDepartamento(dados),
    versao: 1,
    criadoEm: ctx.momento,
    atualizadoEm: ctx.momento,
  };
}

/** BL-30.1: as mudanças do setor (o tipo só muda sem leitos, para não mexer na ocupação). */
export function editarSetor(
  setores: readonly Setor[],
  setor: Setor,
  dados: DadosSetor,
  leitosDoSetor: number,
): Partial<Setor> {
  conferirNome(setores, dados.nome, setor.id);
  if (dados.tipo !== setor.tipo && leitosDoSetor > 0) throw new ErroEstrutura('tipo_com_leitos');
  return {
    nome: dados.nome,
    tipo: dados.tipo,
    ordem: dados.ordem,
    departamentoId: dados.departamentoId,
  };
}

/** BL-30.3: o setor só sai de uso sem leito ativo (R-ES2). */
export function desativarSetor(
  setor: Setor,
  leitos: readonly Leito[],
  motivo: string,
  ctx: ContextoEstrutura,
): Partial<Setor> {
  if (setor.desativacao) throw new ErroEstrutura('ja_desativado');
  const ativos = leitos.filter((l) => l.setorId === setor.id && leitoAtivo(l)).length;
  if (ativos > 0) throw new ErroEstrutura('setor_com_leitos', { quantidade: ativos });
  return { desativacao: desativacao(motivo, ctx) };
}

/** BL-30.4: o setor volta; os leitos dele continuam desativados até serem reativados um a um. */
export function reativarSetor(setor: Setor): Partial<Setor> {
  if (!setor.desativacao) throw new ErroEstrutura('nao_desativado');
  return { desativacao: undefined };
}

function conferirCodigos(codigos: readonly string[], leitos: readonly Leito[], ignorar?: string) {
  const vistos = new Set<string>();
  codigos.forEach((c, i) => {
    const campo = codigos.length === 1 && ignorar ? 'codigo' : `codigos.${i}`;
    if (vistos.has(c) || leitos.some((l) => l.id !== ignorar && l.codigo === c))
      throw new ErroEstrutura('codigo_repetido', { campo });
    vistos.add(c);
  });
}

/** BL-30.2: N leitos de um quarto, livres, no setor ativo. Códigos únicos (R-ES1, E-02). */
export function criarLeitos(
  setor: Setor,
  leitos: readonly Leito[],
  dados: DadosLeitosNovos,
  ctx: ContextoEstrutura,
): Leito[] {
  if (setor.desativacao) throw new ErroEstrutura('setor_desativado');
  conferirCodigos(dados.codigos, leitos);
  return dados.codigos.map((codigo) => ({
    id: ctx.gerarId(),
    codigo,
    setorId: setor.id,
    ...(dados.quarto ? { quarto: dados.quarto } : {}),
    perfil: dados.perfil,
    isolamento: dados.isolamento,
    status: 'livre',
    desde: ctx.momento,
    versao: 1,
    criadoEm: ctx.momento,
    atualizadoEm: ctx.momento,
  }));
}

/** Código, quarto, perfil e isolamento; o código não muda depois do primeiro uso (R-ES1). */
export function editarLeito(
  leito: Leito,
  leitos: readonly Leito[],
  dados: DadosLeito,
  usado: boolean,
): Partial<Leito> {
  if (dados.codigo !== leito.codigo) {
    if (usado) throw new ErroEstrutura('codigo_em_uso', { campo: 'codigo' });
    conferirCodigos([dados.codigo], leitos, leito.id);
  }
  return {
    codigo: dados.codigo,
    quarto: dados.quarto || undefined,
    perfil: dados.perfil,
    isolamento: dados.isolamento,
  };
}

/** BL-30.3 (R-ES2): só livre ou bloqueado; ocupado, reservado ou em higienização dá E-16. */
export function desativarLeito(
  leito: Leito,
  motivo: string,
  ctx: ContextoEstrutura,
): Partial<Leito> {
  if (leito.status === 'desativado') throw new ErroEstrutura('ja_desativado');
  if (leito.status !== 'livre' && leito.status !== 'bloqueado')
    throw new ErroEstrutura('leito_em_uso');
  return {
    status: 'desativado',
    desde: ctx.momento,
    bloqueio: undefined,
    desativacao: desativacao(motivo, ctx),
  };
}

/** BL-30.4: volta como livre; o setor precisa estar ativo. */
export function reativarLeito(leito: Leito, setor: Setor, ctx: ContextoEstrutura): Partial<Leito> {
  if (leito.status !== 'desativado') throw new ErroEstrutura('nao_desativado');
  if (setor.desativacao) throw new ErroEstrutura('setor_desativado');
  return { status: 'livre', desde: ctx.momento, desativacao: undefined };
}
