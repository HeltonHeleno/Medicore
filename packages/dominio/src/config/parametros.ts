/**
 * Fase 38 (BL-50, D43, R-CF1, R-CF2) — Parâmetros do sistema editáveis pela tela de Configurações.
 *
 * O padrão de cada um continua em `limites.ts`; o valor em vigor fica num registro deste processo:
 * na API, carregado do banco (com cache curto); no navegador, da API ou do armazenamento local.
 * As regras leem `parametro(chave)` na hora de cada operação, então a mudança vale a partir da
 * próxima (R-CF2) e não recalcula o que já foi feito (o prazo de uma triagem fica gravado).
 */
import {
  AGUARDANDO_LEITO_ALERTA_H,
  ANTECEDENCIA_MAX_DIAS,
  EVASAO_MIN,
  HIGIENIZACAO_REF_MIN,
  LIMITE_CONFIRMACAO_QUANTIDADE,
  OBSERVACAO_ALERTA_H,
  RESERVA_DESTAQUE_H,
  SEM_TRIAGEM_ALERTA_MIN,
  TEMPO_ALVO_MIN,
  TOLERANCIA_PASSADO_MIN,
  UTI_ALERTA_OCUPACAO,
  VALIDADE_CURTA_DIAS,
  VENCENDO_DIAS,
} from './limites';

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
  'agenda.antecedenciaMaxDias': def('agenda', 'dias', ANTECEDENCIA_MAX_DIAS, 7, 730),
  'agenda.toleranciaPassadoMin': def('agenda', 'min', TOLERANCIA_PASSADO_MIN, 0, 60),
  'emergencia.tempoAlvo.vermelho': def('emergencia', 'min', TEMPO_ALVO_MIN.vermelho, 0, 5),
  'emergencia.tempoAlvo.laranja': def('emergencia', 'min', TEMPO_ALVO_MIN.laranja, 5, 30),
  'emergencia.tempoAlvo.amarelo': def('emergencia', 'min', TEMPO_ALVO_MIN.amarelo, 15, 120),
  'emergencia.tempoAlvo.verde': def('emergencia', 'min', TEMPO_ALVO_MIN.verde, 30, 240),
  'emergencia.tempoAlvo.azul': def('emergencia', 'min', TEMPO_ALVO_MIN.azul, 60, 480),
  'emergencia.semTriagemAlertaMin': def('emergencia', 'min', SEM_TRIAGEM_ALERTA_MIN, 5, 60),
  'emergencia.evasaoMin': def('emergencia', 'min', EVASAO_MIN, 10, 240),
  'emergencia.observacaoAlertaH': def('emergencia', 'h', OBSERVACAO_ALERTA_H, 6, 72),
  'leitos.higienizacaoTerminalMin': def('leitos', 'min', HIGIENIZACAO_REF_MIN.terminal, 15, 240),
  'leitos.higienizacaoIsolamentoMin': def(
    'leitos',
    'min',
    HIGIENIZACAO_REF_MIN.isolamento,
    15,
    240,
  ),
  'leitos.reservaDestaqueH': def('leitos', 'h', RESERVA_DESTAQUE_H, 1, 24),
  'leitos.aguardandoLeitoAlertaH': def('leitos', 'h', AGUARDANDO_LEITO_ALERTA_H, 1, 48),
  'leitos.utiAlertaOcupacao': def('leitos', 'porcento', UTI_ALERTA_OCUPACAO, 50, 100),
  'farmacia.vencendoDias': def('farmacia', 'dias', VENCENDO_DIAS, 7, 180),
  'farmacia.validadeCurtaDias': def('farmacia', 'dias', VALIDADE_CURTA_DIAS, 7, 180),
  'farmacia.quantidadeAlta': def('farmacia', 'unidades', LIMITE_CONFIRMACAO_QUANTIDADE, 10, 500),
} as const satisfies Record<string, DefinicaoParametro>;

export type ChaveParametro = keyof typeof PARAMETROS;
export type ValoresParametros = Partial<Record<ChaveParametro, number>>;

export const CHAVES_PARAMETRO = Object.keys(PARAMETROS) as ChaveParametro[];
export const ehChaveParametro = (c: string): c is ChaveParametro => c in PARAMETROS;

// ─────────── o registro (valores em vigor neste processo) ───────────

let emVigor: ValoresParametros = {};

/** O valor em vigor (o padrão, se ninguém mudou). */
export const parametro = (chave: ChaveParametro): number =>
  emVigor[chave] ?? PARAMETROS[chave].padrao;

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
  emVigor = r;
}

// ─────────── atalhos das regras ───────────

type Cor = 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul';
/** R-E3: tempo-alvo da cor, em minutos. */
export const tempoAlvoMin = (cor: Cor) => parametro(`emergencia.tempoAlvo.${cor}`);
/** Referência de higienização, em minutos. */
export const higienizacaoRefMin = (tipo: 'terminal' | 'isolamento') =>
  parametro(
    tipo === 'terminal' ? 'leitos.higienizacaoTerminalMin' : 'leitos.higienizacaoIsolamentoMin',
  );

// ─────────── R-CF1: conferir uma mudança ───────────

export type FalhaParametro = 'parametro_inteiro' | 'parametro_faixa' | 'parametro_ordem_cores';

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
