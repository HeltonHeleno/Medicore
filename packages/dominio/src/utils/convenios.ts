/**
 * Fase 45 (BL-14, D48) — Contas dos convênios, as mesmas no navegador e na API: a sugestão de
 * vínculo do texto livre de antes (BL-14.2), a carteirinha vencida, a regra de autorização do
 * plano (BL-14.4) e a conferência do convênio do paciente (R-CV3).
 */
import type {
  AutorizacaoConsulta,
  Consulta,
  Convenio,
  Operadora,
  PadroesProcedimento,
  PlanoOperadora,
  ProcedimentoConsulta,
  TipoConsulta,
} from '../types';
import { normalizar } from './busca';
import { codigoTussValido } from './tuss';

/** BL-14.3: o padrão de quem ainda não escolheu (consulta em consultório, da amostra). */
export const PADROES_INICIAIS: PadroesProcedimento = {
  primeira_vez: '10101012',
  retorno: '10101012',
  exame: null,
  teleconsulta: '10101012',
};

/** R-CV1: o registro na ANS tem 6 dígitos (aceita com pontos ou hífen). */
export const normalizarRegistroAns = (texto: string): string => texto.replace(/\D/g, '');

/** "10101012, 10101020" ou um por linha → códigos únicos, em ordem. */
export const lerCodigos = (texto: string): string[] =>
  [
    ...new Set(
      texto
        .split(/[\s,;]+/)
        .map((c) => c.replace(/[.-]/g, ''))
        .filter(Boolean),
    ),
  ].sort();

/** Os códigos que não têm 8 dígitos (para a mensagem do campo). */
export const codigosMalFormados = (codigos: readonly string[]): string[] =>
  codigos.filter((c) => !codigoTussValido(c));

/** BL-14.2: o convênio ainda é o texto livre de antes (sem operadora cadastrada). */
export const convenioARevisar = (c: Convenio | undefined): boolean =>
  c?.tipo === 'convenio' && !c.operadoraId;

/**
 * BL-14.2: a operadora ativa cujo nome bate com o texto livre (sem acento e maiúsculas): igual,
 * ou um contém o outro (com pelo menos 3 letras). Igual vem primeiro.
 */
export function sugerirOperadora<T extends Pick<Operadora, 'nome' | 'ativa'>>(
  texto: string,
  operadoras: readonly T[],
): T | undefined {
  const t = normalizar(texto);
  if (t.length < 3) return undefined;
  const ativas = operadoras.filter((o) => o.ativa);
  return (
    ativas.find((o) => normalizar(o.nome) === t) ??
    ativas.find((o) => {
      const n = normalizar(o.nome);
      return n.includes(t) || t.includes(n);
    })
  );
}

/** A carteirinha vence antes do dia da consulta (aviso, não erro: BL-14.2). */
export const carteirinhaVencida = (c: Convenio | undefined, data: string): boolean =>
  c?.tipo === 'convenio' && Boolean(c.validade) && c.validade! < data;

export const planoDoConvenio = (
  operadoras: readonly Operadora[],
  c: Convenio | undefined,
): { operadora: Operadora; plano: PlanoOperadora | undefined } | undefined => {
  if (c?.tipo !== 'convenio' || !c.operadoraId) return undefined;
  const operadora = operadoras.find((o) => o.id === c.operadoraId);
  if (!operadora) return undefined;
  return { operadora, plano: operadora.planos.find((p) => p.id === c.planoId) };
};

/**
 * BL-14.4: o plano do paciente exige autorização prévia para o procedimento? Devolve o começo da
 * autorização da consulta (sem número), ou `undefined`.
 */
export function autorizacaoExigida(
  operadoras: readonly Operadora[],
  c: Convenio | undefined,
  codigo: string | undefined,
): AutorizacaoConsulta | undefined {
  if (!codigo) return undefined;
  const achado = planoDoConvenio(operadoras, c);
  if (!achado?.plano || !achado.plano.exigemAutorizacao.includes(codigo)) return undefined;
  return { operadoraId: achado.operadora.id, planoId: achado.plano.id };
}

/** Selo "Aguardando autorização": agendada, exigida e sem número. */
export const aguardandoAutorizacao = (c: Pick<Consulta, 'status' | 'autorizacao'>): boolean =>
  c.status === 'agendada' && Boolean(c.autorizacao) && !c.autorizacao!.numero;

/** O procedimento de uma consulta nova: o escolhido, ou o padrão do tipo. */
export const procedimentoDoAgendamento = (
  padroes: PadroesProcedimento,
  tipo: TipoConsulta,
  escolhido: string | undefined,
): string | undefined => escolhido || padroes[tipo] || undefined;

export type FalhaConvenio =
  | { campo: 'convenio.operadoraId'; codigo: 'nao_encontrada' | 'convenio_inativo' }
  | { campo: 'convenio.planoId'; codigo: 'nao_encontrado' | 'convenio_inativo' };

/**
 * R-CV3: o convênio do paciente com operadora cadastrada: a operadora existe e, se mudou, está
 * ativa; o plano é dela e, se mudou, está ativo. Devolve o convênio com o nome da operadora, ou a
 * falha. O texto livre (sem operadora) passa como está (fica "a revisar").
 */
export function conferirConvenio(
  operadoras: readonly Operadora[],
  novo: Convenio,
  anterior?: Convenio,
): { convenio: Convenio } | { falha: FalhaConvenio } {
  if (novo.tipo !== 'convenio' || !novo.operadoraId) {
    if (novo.tipo !== 'convenio') return { convenio: novo };
    const { operadoraId: _o, planoId: _p, ...texto } = novo;
    return { convenio: texto };
  }
  const op = operadoras.find((o) => o.id === novo.operadoraId);
  if (!op) return { falha: { campo: 'convenio.operadoraId', codigo: 'nao_encontrada' } };
  const antes = anterior?.tipo === 'convenio' ? anterior : undefined;
  if (!op.ativa && antes?.operadoraId !== op.id) {
    return { falha: { campo: 'convenio.operadoraId', codigo: 'convenio_inativo' } };
  }
  let planoId: string | undefined;
  if (novo.planoId) {
    const plano = op.planos.find((p) => p.id === novo.planoId);
    if (!plano) return { falha: { campo: 'convenio.planoId', codigo: 'nao_encontrado' } };
    if (!plano.ativo && antes?.planoId !== plano.id) {
      return { falha: { campo: 'convenio.planoId', codigo: 'convenio_inativo' } };
    }
    planoId = plano.id;
  }
  return {
    convenio: {
      tipo: 'convenio',
      nome: op.nome,
      carteirinha: novo.carteirinha,
      ...(novo.validade ? { validade: novo.validade } : {}),
      operadoraId: op.id,
      ...(planoId ? { planoId } : {}),
    },
  };
}

export interface EntradaProcedimento {
  padroes: PadroesProcedimento;
  /** A tabela TUSS em vigor (código → procedimento). */
  tabela: ReadonlyMap<string, { codigo: string; descricao: string }>;
  operadoras: readonly Operadora[];
  convenio: Convenio | undefined;
  tipo: TipoConsulta;
  /** O código escolhido na tela (sem ele: o de antes, no reagendamento, ou o padrão do tipo). */
  escolhido?: string;
  numero?: string;
  /** No reagendamento: a consulta como estava. */
  anterior?: Pick<Consulta, 'procedimento' | 'autorizacao'>;
  agora: string;
  autor: string;
}

/**
 * BL-14.3 e BL-14.4 ao agendar e reagendar: o procedimento (o escolhido, o de antes ou o padrão
 * do tipo) e, se o plano exige, a autorização. O escolhido fora da tabela é erro; o padrão fora
 * dela é ignorado (a tabela importada pode não ter o código da amostra). No reagendamento com o
 * mesmo procedimento, o número já informado continua.
 */
export function procedimentoEAutorizacao(
  e: EntradaProcedimento,
): { procedimento?: ProcedimentoConsulta; autorizacao?: AutorizacaoConsulta } | 'invalido' {
  let procedimento: ProcedimentoConsulta | undefined;
  if (e.escolhido) {
    const p = e.tabela.get(e.escolhido);
    if (p) procedimento = { codigo: p.codigo, descricao: p.descricao };
    else if (e.anterior?.procedimento?.codigo === e.escolhido)
      procedimento = e.anterior.procedimento;
    else return 'invalido';
  } else if (e.anterior?.procedimento) {
    procedimento = e.anterior.procedimento;
  } else {
    const padrao = e.padroes[e.tipo];
    const p = padrao ? e.tabela.get(padrao) : undefined;
    if (p) procedimento = { codigo: p.codigo, descricao: p.descricao };
  }
  const exigida = autorizacaoExigida(e.operadoras, e.convenio, procedimento?.codigo);
  if (!exigida) return procedimento ? { procedimento } : {};
  const manter =
    e.anterior?.autorizacao?.numero && e.anterior.procedimento?.codigo === procedimento?.codigo
      ? e.anterior.autorizacao
      : undefined;
  const autorizacao: AutorizacaoConsulta = e.numero
    ? { ...exigida, numero: e.numero, informadaEm: e.agora, autor: e.autor }
    : manter
      ? { ...exigida, numero: manter.numero, informadaEm: manter.informadaEm, autor: manter.autor }
      : exigida;
  return { procedimento, autorizacao };
}
