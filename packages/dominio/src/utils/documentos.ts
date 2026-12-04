/**
 * Fase 32 (BL-13, D37) — Regras dos documentos do paciente, sem textos de tela.
 *
 * O paciente tem exatamente uma identificação: o CPF (o padrão), outro documento
 * (CNS, passaporte, RNE/CRNM) ou "sem documento" (recém-nascido, não identificado, outro).
 * A unicidade (R-ID1) é por tipo + número: `chaveDocumento`.
 */
import type {
  DocumentoPaciente,
  Paciente,
  TipoDocumento,
  TipoIdentificacao,
} from '../types/paciente';
import { cpfValido, somenteDigitos } from './validacao';

/**
 * CNS (Cartão Nacional de Saúde): 15 dígitos. Os que começam com 1 ou 2 são definitivos
 * e os que começam com 7, 8 ou 9 são provisórios; nos dois casos a soma ponderada
 * (pesos 15 a 1) é múltipla de 11.
 */
export function cnsValido(valor: string): boolean {
  const cns = somenteDigitos(valor);
  if (cns.length !== 15 || !/^[12789]/.test(cns)) return false;
  const soma = [...cns].reduce((acc, d, i) => acc + Number(d) * (15 - i), 0);
  return soma % 11 === 0;
}

/** Passaporte: letras e números, 5 a 12 caracteres (os formatos variam por país). */
const PASSAPORTE = /^[A-Z0-9]{5,12}$/;
/** RNE (letra + 7 caracteres) e CRNM (letra + 6 dígitos + letra): letra + 6 a 9 caracteres. */
const RNE = /^[A-Z][A-Z0-9]{6,9}$/;

/** Guarda o número sem máscara: CNS só dígitos; passaporte e RNE em maiúsculas, sem pontuação. */
export function normalizarNumeroDocumento(tipo: TipoDocumento | 'cpf', numero: string): string {
  if (tipo === 'cpf' || tipo === 'cns') return somenteDigitos(numero);
  return numero
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/** O número (já normalizado ou não) é válido para o tipo? */
export function numeroDocumentoValido(tipo: TipoDocumento | 'cpf', numero: string): boolean {
  const n = normalizarNumeroDocumento(tipo, numero);
  switch (tipo) {
    case 'cpf':
      return cpfValido(n);
    case 'cns':
      return cnsValido(n);
    case 'passaporte':
      return PASSAPORTE.test(n);
    case 'rne':
      return RNE.test(n);
  }
}

/** Chave de unicidade (R-ID1): o mesmo número em tipos diferentes não colide. */
export const chaveDocumento = (d: Pick<DocumentoPaciente, 'tipo' | 'numero'>): string =>
  `${d.tipo}:${normalizarNumeroDocumento(d.tipo, d.numero)}`;

/** Que identificação o paciente tem. Registros antigos (só CPF) dão 'cpf'. */
export function identificacaoDe(
  p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>,
): TipoIdentificacao {
  if (p.documento) return p.documento.tipo;
  if (p.semDocumento) return 'sem_documento';
  return 'cpf';
}

/** O paciente ainda não tem documento (selo "Sem documento", ação "Identificar"). */
export const semDocumentoAinda = (p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>) =>
  !p.cpf && !p.documento;

/** "123456789012345" → "123 4567 8901 2345" (formato impresso no cartão). */
export function mascararCns(valor: string): string {
  const d = somenteDigitos(valor).slice(0, 15);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7, 11), d.slice(11)].filter(Boolean).join(' ');
}

/** R-P4 estendida: nas listas, só os 4 últimos caracteres do documento aparecem. */
export function ocultarNumeroDocumento(d: Pick<DocumentoPaciente, 'tipo' | 'numero'>): string {
  const n = normalizarNumeroDocumento(d.tipo, d.numero);
  if (d.tipo === 'cns') {
    return `*** **** **** ${n.slice(-4)}`;
  }
  return `${'*'.repeat(Math.max(0, n.length - 4))}${n.slice(-4)}`;
}

/** O número completo, formatado para o detalhe. */
export const formatarNumeroDocumento = (d: Pick<DocumentoPaciente, 'tipo' | 'numero'>): string =>
  d.tipo === 'cns' ? mascararCns(d.numero) : normalizarNumeroDocumento(d.tipo, d.numero);

// ───────────────────────── A20: sugerir duplicados ─────────────────────────

/** Nome comparável: sem acento, minúsculo, só letras e um espaço entre as palavras. */
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Distância de edição (Levenshtein), em O(n·m) com uma linha só. */
export function distanciaEdicao(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(
        anterior[j]! + 1,
        atual[j - 1]! + 1,
        anterior[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    anterior = atual;
  }
  return anterior[b.length]!;
}

/** Semelhança de 0 a 1 entre dois nomes (1 = iguais depois de normalizados). */
export function semelhancaNomes(a: string, b: string): number {
  const x = normalizarNome(a);
  const y = normalizarNome(b);
  const maior = Math.max(x.length, y.length);
  return maior === 0 ? 1 : 1 - distanciaEdicao(x, y) / maior;
}

/** A partir de quanto dois nomes com a mesma data de nascimento são "parecidos". */
export const SEMELHANCA_MINIMA = 0.85;

export type MotivoDuplicado = 'documento' | 'nome_nascimento';

export interface SugestaoDuplicado {
  pacienteId: string;
  motivo: MotivoDuplicado;
  /** 0 a 1; documento igual vale 1. */
  semelhanca: number;
}

type ParaComparar = Pick<
  Paciente,
  | 'id'
  | 'nome'
  | 'nomeSocial'
  | 'cpf'
  | 'documento'
  | 'dataNascimento'
  | 'maeId'
  | 'unidoA'
  | 'ativo'
>;

/**
 * Gêmeos: mesma mãe e nomes diferentes não são o mesmo paciente. A comparação guarda os
 * números ("RN de Maria" e "RN de Maria (2)" são gêmeos).
 */
const nomeExato = (nome: string) => nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
const saoGemeos = (a: ParaComparar, b: ParaComparar) =>
  Boolean(a.maeId) && a.maeId === b.maeId && nomeExato(a.nome) !== nomeExato(b.nome);

/**
 * A20 — Cadastros que podem ser o mesmo paciente que `alvo`: mesmo documento (CPF ou
 * tipo + número), ou nome parecido (≥ 85%, sem acento) com a mesma data de nascimento.
 * Ficam de fora o próprio alvo, cadastros já unidos e gêmeos (mesma mãe, nomes diferentes).
 * Ordem: documento primeiro, depois a semelhança maior.
 */
export function sugerirDuplicados(
  alvo: ParaComparar,
  todos: readonly ParaComparar[],
): SugestaoDuplicado[] {
  const chaveAlvo = alvo.documento ? chaveDocumento(alvo.documento) : undefined;
  const sugestoes: SugestaoDuplicado[] = [];
  for (const p of todos) {
    if (p.id === alvo.id || p.unidoA || saoGemeos(alvo, p)) continue;
    const mesmoDocumento =
      (alvo.cpf && p.cpf === alvo.cpf) ||
      (chaveAlvo !== undefined &&
        p.documento !== undefined &&
        chaveDocumento(p.documento) === chaveAlvo);
    if (mesmoDocumento) {
      sugestoes.push({ pacienteId: p.id, motivo: 'documento', semelhanca: 1 });
      continue;
    }
    if (p.dataNascimento !== alvo.dataNascimento) continue;
    const semelhanca = Math.max(
      semelhancaNomes(alvo.nome, p.nome),
      alvo.nomeSocial ? semelhancaNomes(alvo.nomeSocial, p.nome) : 0,
      p.nomeSocial ? semelhancaNomes(alvo.nome, p.nomeSocial) : 0,
    );
    if (semelhanca >= SEMELHANCA_MINIMA) {
      sugestoes.push({ pacienteId: p.id, motivo: 'nome_nascimento', semelhanca });
    }
  }
  return sugestoes.sort(
    (a, b) =>
      Number(b.motivo === 'documento') - Number(a.motivo === 'documento') ||
      b.semelhanca - a.semelhanca,
  );
}
