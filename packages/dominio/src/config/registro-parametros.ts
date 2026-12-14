/**
 * Fase 38 (BL-50, R-CF2) — O registro dos parâmetros em vigor, enxuto: só os padrões (de
 * `limites.ts`) e a leitura. As regras importam daqui (entra no pacote inicial do navegador); as
 * faixas, os grupos e a conferência (R-CF1) ficam em `parametros.ts`, carregado sob demanda.
 */
import {
  AGUARDANDO_LEITO_ALERTA_H,
  ANTECEDENCIA_MAX_DIAS,
  ENCAIXES_POR_DIA,
  ESPERA_VALIDADE_DIAS,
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

/** O padrão de cada parâmetro (a ordem é a da tela). */
export const PADROES_PARAMETROS = {
  'agenda.antecedenciaMaxDias': ANTECEDENCIA_MAX_DIAS,
  'agenda.toleranciaPassadoMin': TOLERANCIA_PASSADO_MIN,
  'agenda.encaixesPorDia': ENCAIXES_POR_DIA,
  'agenda.esperaValidadeDias': ESPERA_VALIDADE_DIAS,
  'emergencia.tempoAlvo.vermelho': TEMPO_ALVO_MIN.vermelho,
  'emergencia.tempoAlvo.laranja': TEMPO_ALVO_MIN.laranja,
  'emergencia.tempoAlvo.amarelo': TEMPO_ALVO_MIN.amarelo,
  'emergencia.tempoAlvo.verde': TEMPO_ALVO_MIN.verde,
  'emergencia.tempoAlvo.azul': TEMPO_ALVO_MIN.azul,
  'emergencia.semTriagemAlertaMin': SEM_TRIAGEM_ALERTA_MIN,
  'emergencia.evasaoMin': EVASAO_MIN,
  'emergencia.observacaoAlertaH': OBSERVACAO_ALERTA_H,
  'leitos.higienizacaoTerminalMin': HIGIENIZACAO_REF_MIN.terminal,
  'leitos.higienizacaoIsolamentoMin': HIGIENIZACAO_REF_MIN.isolamento,
  'leitos.reservaDestaqueH': RESERVA_DESTAQUE_H,
  'leitos.aguardandoLeitoAlertaH': AGUARDANDO_LEITO_ALERTA_H,
  'leitos.utiAlertaOcupacao': UTI_ALERTA_OCUPACAO,
  'farmacia.vencendoDias': VENCENDO_DIAS,
  'farmacia.validadeCurtaDias': VALIDADE_CURTA_DIAS,
  'farmacia.quantidadeAlta': LIMITE_CONFIRMACAO_QUANTIDADE,
} as const;

export type ChaveParametro = keyof typeof PADROES_PARAMETROS;

let emVigor: Partial<Record<ChaveParametro, number>> = {};

/** O valor em vigor (o padrão, se ninguém mudou). */
export const parametro = (chave: ChaveParametro): number =>
  emVigor[chave] ?? PADROES_PARAMETROS[chave];

/** Troca os valores em vigor. Use `registrarParametros` (de `parametros.ts`), que confere a faixa. */
export function definirParametrosEmVigor(valores: Partial<Record<ChaveParametro, number>>): void {
  emVigor = valores;
}

type Cor = 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul';
/** R-E3: tempo-alvo da cor, em minutos. */
export const tempoAlvoMin = (cor: Cor) => parametro(`emergencia.tempoAlvo.${cor}`);
/** Referência de higienização, em minutos. */
export const higienizacaoRefMin = (tipo: 'terminal' | 'isolamento') =>
  parametro(
    tipo === 'terminal' ? 'leitos.higienizacaoTerminalMin' : 'leitos.higienizacaoIsolamentoMin',
  );
