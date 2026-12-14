/** Fase 46 (BL-15.4) — Os lembretes de uma consulta (fora de `useDados`: só o detalhe usa). */
import { listarLembretes } from '../services/lembretes';
import { useColecao } from './useColecao';

export const useLembretes = (consultaId: string) =>
  useColecao(() => listarLembretes(consultaId), [consultaId], ['lembretes', 'consultas']);
