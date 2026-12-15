/**
 * Fase 33 (BL-18, D38) — Regras das alergias estruturadas, sem textos de tela: catálogo, a
 * situação do paciente (R-AL2, R-F15), o alerta por código (A18), as sugestões a partir do texto
 * antigo (A10 adaptado, BL-18.4) e as operações (registrar, inativar, "sem alergias conhecidas",
 * revisar), escritas uma vez para os dois modos.
 */
import { SUBSTANCIAS, type Substancia } from '../config/substancias';
import type {
  AlergiaPaciente,
  GravidadeAlergia,
  OrigemAlergia,
  Paciente,
  TipoAlergia,
} from '../types/paciente';
import { correspondenciaAlergia, termos, type CorrespondenciaAlergia } from './alergia';
import { normalizar } from './busca';
import { alergiasAtivas, situacaoAlergias, textoARevisar } from './alergias-situacao';

export {
  alergiasAtivas,
  situacaoAlergias,
  textoAlergias,
  textoARevisar,
  type SituacaoAlergias,
} from './alergias-situacao';

export type ComAlergias = Pick<
  Paciente,
  'alergias' | 'alergiasLista' | 'semAlergiasConhecidas' | 'alergiasRevisadas'
>;

// ───────────────────────── catálogo ─────────────────────────

const POR_CODIGO = new Map(SUBSTANCIAS.map((s) => [s.codigo, s]));
const norm = (t: string) => normalizar(t).replace(/\s+/g, ' ').trim();

export const substanciaPorCodigo = (codigo: string): Substancia | undefined =>
  POR_CODIGO.get(codigo);

export const ehClasse = (codigo: string) => codigo.startsWith('classe:');

/** A substância cujo nome (ou sinônimo) é exatamente o texto, sem acento nem caixa. */
export function substanciaDoTexto(texto: string): Substancia | undefined {
  const alvo = norm(texto);
  if (!alvo) return undefined;
  return SUBSTANCIAS.find((s) => s.nomes.some((n) => norm(n) === alvo));
}

/** Busca para o campo "Substância": começa com o termo primeiro, depois contém. */
export function buscarSubstancias(termo: string, limite = 8): Substancia[] {
  const t = norm(termo);
  if (t.length < 2) return [];
  const pontuar = (s: Substancia) => {
    const nomes = s.nomes.map(norm);
    if (nomes.some((n) => n === t)) return 0;
    if (nomes.some((n) => n.startsWith(t))) return 1;
    if (nomes.some((n) => n.includes(t))) return 2;
    return 3;
  };
  return SUBSTANCIAS.map((s) => ({ s, p: pontuar(s) }))
    .filter((x) => x.p < 3)
    .sort((a, b) => a.p - b.p || a.s.nomes[0].localeCompare(b.s.nomes[0], 'pt-BR'))
    .slice(0, limite)
    .map((x) => x.s);
}

/**
 * O que o medicamento é no catálogo: as substâncias do princípio ativo (cada parte de
 * "A + B"; "Dipirona sódica" é dipirona) e as classes (a da substância e a do cadastro).
 */
export function codigosDoMedicamento(m: { principioAtivo: string; classe?: string }): {
  substancias: string[];
  classes: string[];
} {
  const substancias = new Set<string>();
  const classes = new Set<string>();
  const partes = m.principioAtivo
    .split(/\+|\be\b/)
    .map(norm)
    .filter(Boolean);
  for (const parte of partes) {
    for (const s of SUBSTANCIAS) {
      if (ehClasse(s.codigo) || s.tipo !== 'medicamento') continue;
      if (s.nomes.some((n) => parte === norm(n) || parte.startsWith(`${norm(n)} `))) {
        substancias.add(s.codigo);
        if (s.classe) classes.add(s.classe);
      }
    }
  }
  if (m.classe) {
    const c = substanciaDoTexto(m.classe);
    if (c && ehClasse(c.codigo)) classes.add(c.codigo);
  }
  return { substancias: [...substancias], classes: [...classes] };
}

// ───────────────────────── A18 ─────────────────────────

const PESO: Record<GravidadeAlergia, number> = { leve: 1, moderada: 2, grave: 3, anafilaxia: 4 };

/**
 * A18 — Alerta de alergia na dispensação. As alergias codificadas comparam o código com as
 * substâncias e classes do medicamento (exato: "Penicilinas" pega a amoxicilina); as não
 * codificadas e o texto antigo ainda não revisado continuam pelo texto (A10). Volta a mais grave.
 */
export function alertaAlergia(
  p: ComAlergias,
  m: { principioAtivo: string; classe?: string; nome: string },
): CorrespondenciaAlergia | null {
  const codigos = codigosDoMedicamento(m);
  const achados: CorrespondenciaAlergia[] = [];
  for (const a of alergiasAtivas(p)) {
    const c = a.substancia.codigo;
    if (c) {
      const peloPrincipio = codigos.substancias.includes(c);
      if (peloPrincipio || codigos.classes.includes(c)) {
        achados.push({
          termo: a.substancia.nome,
          campo: peloPrincipio ? 'principioAtivo' : 'classe',
          candidato: peloPrincipio ? m.principioAtivo : (m.classe ?? m.principioAtivo),
          origem: 'codigo',
          gravidade: a.gravidade,
          alergiaId: a.id,
        });
      }
      continue;
    }
    const t = correspondenciaAlergia(a.substancia.nome, m);
    if (t) achados.push({ ...t, origem: 'texto', gravidade: a.gravidade, alergiaId: a.id });
  }
  const antigo = textoARevisar(p);
  const t = antigo ? correspondenciaAlergia(antigo, m) : null;
  if (t) achados.push({ ...t, origem: 'texto_antigo' });
  if (!achados.length) return null;
  // A mais grave; o texto antigo (sem gravidade) fica atrás das registradas.
  return achados.sort(
    (x, y) => (y.gravidade ? PESO[y.gravidade] : 0) - (x.gravidade ? PESO[x.gravidade] : 0),
  )[0]!;
}

/** Anafilaxia pede a confirmação de um segundo profissional na dispensação (BL-18.5). */
export const exigeSegundoProfissional = (c: CorrespondenciaAlergia | null | undefined) =>
  c?.gravidade === 'anafilaxia';

// ───────────────────────── BL-18.4: sugestões do texto antigo ─────────────────────────

export interface SugestaoAlergia {
  /** O pedaço do texto antigo. */
  termo: string;
  substancia: { codigo?: string; nome: string };
  tipo: TipoAlergia;
}

/**
 * A10 adaptado: cada termo do texto antigo vira uma sugestão — com o código do catálogo quando
 * o termo é o nome (ou sinônimo) de uma substância, ou "não codificada" com o próprio termo.
 * Quem revisa confirma, corrige ou descarta cada uma (nada entra sozinho).
 */
export function sugestoesDoTexto(texto: string | undefined): SugestaoAlergia[] {
  const vistos = new Set<string>();
  const r: SugestaoAlergia[] = [];
  // Os termos do A10 vêm sem acento; o nome original é recuperado do texto quando dá.
  const pedacos = (texto ?? '')
    .split(/[;,/]|\be\b/)
    .map((x) => x.trim())
    .filter(Boolean);
  for (const pedaco of pedacos) {
    const [termo] = termos(pedaco);
    if (!termo) continue;
    const s = substanciaDoTexto(pedaco) ?? substanciaDoTexto(termo);
    const chave = s?.codigo ?? termo;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    r.push({
      termo: pedaco,
      substancia: s ? { codigo: s.codigo, nome: s.nomes[0] } : { nome: pedaco },
      tipo: s?.tipo ?? 'medicamento',
    });
  }
  return r;
}

// ───────────────────────── operações ─────────────────────────

export interface DadosAlergia {
  substancia: { codigo?: string; nome: string };
  tipo: TipoAlergia;
  reacao?: string;
  gravidade: GravidadeAlergia;
  origem: OrigemAlergia;
}

export interface ContextoAlergia {
  gerarId: () => string;
  momento: string;
  autoria: { autor: string; autorId?: string };
}

export type FalhaAlergia =
  | 'alergia_repetida'
  | 'alergia_nao_encontrada'
  | 'alergia_ja_inativa'
  | 'com_alergias'
  | 'nada_a_revisar';

export class ErroAlergia extends Error {
  readonly falha: FalhaAlergia;
  /** A alergia ativa que já tem a substância (R-AL1). */
  readonly existente?: string;
  constructor(falha: FalhaAlergia, existente?: string) {
    super(falha);
    this.falha = falha;
    if (existente) this.existente = existente;
  }
}

/** R-AL1: a mesma substância (pelo código ou, sem ele, pelo nome) não se repete ativa. */
const chaveSubstancia = (s: { codigo?: string; nome: string }) =>
  s.codigo ?? `texto:${norm(s.nome)}`;

function nova(d: DadosAlergia, ctx: ContextoAlergia, doTextoAntigo = false): AlergiaPaciente {
  return {
    id: ctx.gerarId(),
    substancia: d.substancia.codigo
      ? { codigo: d.substancia.codigo, nome: d.substancia.nome }
      : { nome: d.substancia.nome },
    tipo: d.tipo,
    ...(d.reacao ? { reacao: d.reacao } : {}),
    gravidade: d.gravidade,
    origem: d.origem,
    situacao: 'ativa',
    ...(doTextoAntigo ? { doTextoAntigo: true } : {}),
    registradaEm: ctx.momento,
    ...ctx.autoria,
  };
}

function acrescentar(
  lista: AlergiaPaciente[],
  dados: DadosAlergia[],
  ctx: ContextoAlergia,
  doTextoAntigo: boolean,
): AlergiaPaciente[] {
  const r = [...lista];
  for (const d of dados) {
    const chave = chaveSubstancia(d.substancia);
    const existente = r.find(
      (a) => a.situacao === 'ativa' && chaveSubstancia(a.substancia) === chave,
    );
    if (existente) throw new ErroAlergia('alergia_repetida', existente.id);
    r.push(nova(d, ctx, doTextoAntigo));
  }
  return r;
}

type Mudancas = Partial<
  Pick<Paciente, 'alergiasLista' | 'semAlergiasConhecidas' | 'alergiasRevisadas'>
>;

/** BL-18.1: registrar uma alergia (tira o "sem alergias conhecidas", R-AL2). */
export function registrarAlergia(p: ComAlergias, d: DadosAlergia, ctx: ContextoAlergia): Mudancas {
  return {
    alergiasLista: acrescentar(p.alergiasLista ?? [], [d], ctx, false),
    semAlergiasConhecidas: undefined,
  };
}

/** BL-18.3 / R-AL3: inativar com motivo; a alergia fica no histórico. */
export function inativarAlergia(
  p: ComAlergias,
  alergiaId: string,
  motivo: string,
  ctx: ContextoAlergia,
): Mudancas {
  const lista = p.alergiasLista ?? [];
  const a = lista.find((x) => x.id === alergiaId);
  if (!a) throw new ErroAlergia('alergia_nao_encontrada');
  if (a.situacao === 'inativa') throw new ErroAlergia('alergia_ja_inativa');
  return {
    alergiasLista: lista.map((x) =>
      x.id === alergiaId
        ? { ...x, situacao: 'inativa', inativacao: { em: ctx.momento, motivo, ...ctx.autoria } }
        : x,
    ),
  };
}

/** BL-18.2 / R-AL2: só com nenhuma alergia ativa e nenhum texto antigo a revisar. */
export function marcarSemAlergias(p: ComAlergias, ctx: ContextoAlergia): Mudancas {
  if (situacaoAlergias(p).temAlergia) throw new ErroAlergia('com_alergias');
  return { semAlergiasConhecidas: { em: ctx.momento, ...ctx.autoria } };
}

/**
 * BL-18.4: a revisão do texto antigo grava os itens confirmados (podem ser nenhum) e marca o
 * texto como revisado. O texto continua guardado, para o histórico.
 */
export function revisarTextoAntigo(
  p: ComAlergias,
  itens: DadosAlergia[],
  ctx: ContextoAlergia,
): Mudancas {
  if (!textoARevisar(p)) throw new ErroAlergia('nada_a_revisar');
  const alergiasLista = acrescentar(p.alergiasLista ?? [], itens, ctx, true);
  return {
    alergiasLista,
    alergiasRevisadas: { em: ctx.momento, ...ctx.autoria },
    ...(alergiasLista.some((a) => a.situacao === 'ativa')
      ? { semAlergiasConhecidas: undefined }
      : {}),
  };
}
