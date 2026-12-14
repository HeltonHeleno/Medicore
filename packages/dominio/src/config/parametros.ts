/**
 * Fase 38 (BL-50, D43, R-CF1, R-CF2) — Parâmetros do sistema editáveis pela tela de Configurações.
 *
 * O padrão de cada um continua em `limites.ts`; o valor em vigor fica num registro deste processo:
 * na API, carregado do banco (com cache curto); no navegador, da API ou do armazenamento local.
 * As regras leem `parametro(chave)` na hora de cada operação, então a mudança vale a partir da
 * próxima (R-CF2) e não recalcula o que já foi feito (o prazo de uma triagem fica gravado).
 */
import {
  definirParametrosEmVigor,
  parametro,
  PADROES_PARAMETROS as P,
  type ChaveParametro,
} from './registro-parametros';

export {
  higienizacaoRefMin,
  parametro,
  tempoAlvoMin,
  type ChaveParametro,
} from './registro-parametros';

export const GRUPOS_PARAMETRO = ['agenda', 'emergencia', 'leitos', 'farmacia'] as const;
export type GrupoParametro = (typeof GRUPOS_PARAMETRO)[number];

export type UnidadeParametro = 'min' | 'h' | 'dias' | 'porcento' | 'unidades';

export interface DefinicaoParametro {
  grupo: GrupoParametro;
  unidade: UnidadeParametro;
  padrao: number;
  /** R-CF1: faixa válida (inteiros, inclusiva). */
  min: number;
  max: number;
}

const def = (
  grupo: GrupoParametro,
  unidade: UnidadeParametro,
  padrao: number,
  min: number,
  max: number,
): DefinicaoParametro => ({ grupo, unidade, padrao, min, max });

/** O inventário (38.0.1). A ordem é a da tela. */
export const PARAMETROS = {
  'agenda.antecedenciaMaxDias': def('agenda', 'dias', P['agenda.antecedenciaMaxDias'], 7, 730),
  'agenda.toleranciaPassadoMin': def('agenda', 'min', P['agenda.toleranciaPassadoMin'], 0, 60),
  'agenda.encaixesPorDia': def('agenda', 'unidades', P['agenda.encaixesPorDia'], 0, 10),
  'agenda.esperaValidadeDias': def('agenda', 'dias', P['agenda.esperaValidadeDias'], 7, 365),
  'emergencia.tempoAlvo.vermelho': def(
    'emergencia',
    'min',
    P['emergencia.tempoAlvo.vermelho'],
    0,
    5,
  ),
  'emergencia.tempoAlvo.laranja': def(
    'emergencia',
    'min',
    P['emergencia.tempoAlvo.laranja'],
    5,
    30,
  ),
  'emergencia.tempoAlvo.amarelo': def(
    'emergencia',
    'min',
    P['emergencia.tempoAlvo.amarelo'],
    15,
    120,
  ),
  'emergencia.tempoAlvo.verde': def('emergencia', 'min', P['emergencia.tempoAlvo.verde'], 30, 240),
  'emergencia.tempoAlvo.azul': def('emergencia', 'min', P['emergencia.tempoAlvo.azul'], 60, 480),
  'emergencia.semTriagemAlertaMin': def(
    'emergencia',
    'min',
    P['emergencia.semTriagemAlertaMin'],
    5,
    60,
  ),
  'emergencia.evasaoMin': def('emergencia', 'min', P['emergencia.evasaoMin'], 10, 240),
  'emergencia.observacaoAlertaH': def('emergencia', 'h', P['emergencia.observacaoAlertaH'], 6, 72),
  'leitos.higienizacaoTerminalMin': def(
    'leitos',
    'min',
    P['leitos.higienizacaoTerminalMin'],
    15,
    240,
  ),
  'leitos.higienizacaoIsolamentoMin': def(
    'leitos',
    'min',
    P['leitos.higienizacaoIsolamentoMin'],
    15,
    240,
  ),
  'leitos.reservaDestaqueH': def('leitos', 'h', P['leitos.reservaDestaqueH'], 1, 24),
  'leitos.aguardandoLeitoAlertaH': def('leitos', 'h', P['leitos.aguardandoLeitoAlertaH'], 1, 48),
  'leitos.utiAlertaOcupacao': def('leitos', 'porcento', P['leitos.utiAlertaOcupacao'], 50, 100),
  'farmacia.vencendoDias': def('farmacia', 'dias', P['farmacia.vencendoDias'], 7, 180),
  'farmacia.validadeCurtaDias': def('farmacia', 'dias', P['farmacia.validadeCurtaDias'], 7, 180),
  'farmacia.quantidadeAlta': def('farmacia', 'unidades', P['farmacia.quantidadeAlta'], 10, 500),
} as const satisfies Record<ChaveParametro, DefinicaoParametro>;

export type ValoresParametros = Partial<Record<ChaveParametro, number>>;

export const CHAVES_PARAMETRO = Object.keys(PARAMETROS) as ChaveParametro[];
export const ehChaveParametro = (c: string): c is ChaveParametro => c in PARAMETROS;

// ─────────── o registro (valores em vigor neste processo) ───────────

/** Todos os valores em vigor. */
export const valoresEmVigor = (): Record<ChaveParametro, number> =>
  Object.fromEntries(CHAVES_PARAMETRO.map((c) => [c, parametro(c)])) as Record<
    ChaveParametro,
    number
  >;

/** Troca os valores em vigor (o que vem do banco ou do armazenamento). Valor fora da faixa é ignorado. */
export function registrarParametros(valores: Record<string, unknown>): void {
  const r: ValoresParametros = {};
  for (const [c, v] of Object.entries(valores)) {
    if (!ehChaveParametro(c) || typeof v !== 'number' || !Number.isInteger(v)) continue;
    const d = PARAMETROS[c];
    if (v >= d.min && v <= d.max) r[c] = v;
  }
  definirParametrosEmVigor(r);
}

// ─────────── R-CF1: conferir uma mudança ───────────

export type FalhaParametro = 'parametro_inteiro' | 'parametro_faixa' | 'parametro_ordem_cores';

type Cor = 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul';

/** As cores da mais urgente para a menos: os tempos-alvo não podem diminuir nessa ordem. */
export const ORDEM_CORES: readonly Cor[] = ['vermelho', 'laranja', 'amarelo', 'verde', 'azul'];

/**
 * Confere os valores novos (sobre os em vigor): inteiro, dentro da faixa e tempos-alvo em ordem
 * (o laranja não pode ter prazo menor que o vermelho, e assim por diante).
 */
export function conferirParametros(
  novos: ValoresParametros,
  atuais: Record<ChaveParametro, number> = valoresEmVigor(),
): Partial<Record<ChaveParametro, FalhaParametro>> {
  const falhas: Partial<Record<ChaveParametro, FalhaParametro>> = {};
  for (const [c, v] of Object.entries(novos) as [ChaveParametro, number][]) {
    const d = PARAMETROS[c];
    if (!Number.isInteger(v)) falhas[c] = 'parametro_inteiro';
    else if (v < d.min || v > d.max) falhas[c] = 'parametro_faixa';
  }
  const fim = { ...atuais, ...novos };
  for (let k = 1; k < ORDEM_CORES.length; k++) {
    const antes = `emergencia.tempoAlvo.${ORDEM_CORES[k - 1]}` as const;
    const esta = `emergencia.tempoAlvo.${ORDEM_CORES[k]}` as const;
    if (fim[esta] >= fim[antes]) continue;
    // Marca o que foi mudado agora (de preferência a cor menos grave).
    const quem = esta in novos ? esta : antes;
    if (!falhas[quem]) falhas[quem] = 'parametro_ordem_cores';
  }
  return falhas;
}
