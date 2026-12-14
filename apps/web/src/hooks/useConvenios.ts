/**
 * Fase 45 (BL-14) — Hooks dos convênios e procedimentos. Fora de `useDados`, para o serviço não
 * entrar no pacote inicial.
 */
import {
  buscarProcedimentos,
  listarOperadoras,
  obterPadroes,
  versaoTuss,
} from '../services/convenios';
import { useColecao } from './useColecao';

const OPERADORAS = ['operadoras', 'pacientes'];
const PADROES = ['procedimentos_padrao'];

/** As operadoras (ativas primeiro), com os planos e a contagem de pacientes. */
export const useOperadoras = () => useColecao(() => listarOperadoras(), [], OPERADORAS);

/** O procedimento padrão de cada tipo de consulta. */
export const usePadroes = () => useColecao(() => obterPadroes(), [], PADROES);

/** A versão da tabela TUSS em vigor. */
export const useVersaoTuss = () => useColecao(() => versaoTuss(), [], PADROES);

/** Busca na tabela TUSS (vazia: os primeiros códigos). */
export const useBuscaTuss = (termo: string) =>
  useColecao(() => buscarProcedimentos(termo), [termo], PADROES);
