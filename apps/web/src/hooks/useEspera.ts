/**
 * Fase 44 (BL-12.2, BL-12.3) — Hooks da lista de espera. Fora de `useDados`, para o serviço não
 * entrar no pacote inicial (o Painel usa `useDados`).
 */
import type { FiltrosEspera } from '@medicore/dominio/types';
import { repoEspera } from '../services/colecoes';
import { listarEspera, listarVagasLiberadas } from '../services/espera';
import { useColecao } from './useColecao';
import { TODAS } from './useDados';

/** A lista depende dos cadastros e da agenda (nomes, vagas) e dela mesma. */
const COLECOES = [...TODAS, repoEspera.nome];

export const useEspera = (filtros: FiltrosEspera = {}) =>
  useColecao(() => listarEspera(filtros), [JSON.stringify(filtros)], COLECOES);

export const useVagasLiberadas = (filtros: { consultaId?: string; medicoId?: string } = {}) =>
  useColecao(() => listarVagasLiberadas(filtros), [JSON.stringify(filtros)], COLECOES);
