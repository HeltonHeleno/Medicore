/**
 * Fase 31 (BL-10.2, BL-10.3) — Hooks dos bloqueios. Ficam fora de `useDados` para o serviço dos
 * bloqueios não entrar no pacote inicial (o Painel usa `useDados`).
 */
import { listarBloqueios, listarConsultasAtingidas } from '../services/bloqueios';
import type { FiltrosBloqueios } from '@medicore/dominio/types';
import { useColecao } from './useColecao';
import { TODAS } from './useDados';

/** Bloqueios (padrão: os que ainda não terminaram). */
export const useBloqueios = (filtros: FiltrosBloqueios = {}) =>
  useColecao(() => listarBloqueios(filtros), [JSON.stringify(filtros)], TODAS);

/** Consultas agendadas dentro de algum bloqueio (ou de um só). */
export const useConsultasAtingidas = (filtros: { bloqueioId?: string; medicoId?: string } = {}) =>
  useColecao(() => listarConsultasAtingidas(filtros), [JSON.stringify(filtros)], TODAS);
