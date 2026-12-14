/**
 * Fase 45 (BL-14.3, D48) — Amostra mínima da tabela TUSS (terminologia de procedimentos da ANS),
 * só com os códigos de consulta e visita. Serve para a demonstração e os testes: a tabela usada
 * pelo faturamento vem do arquivo oficial da ANS, importado com `npm run tuss:importar` (👤).
 */
import type { ProcedimentoTuss } from '../types/convenio';

export const VERSAO_TUSS_AMOSTRA = 'amostra';

export const TUSS_AMOSTRA: readonly ProcedimentoTuss[] = [
  {
    codigo: '10101012',
    descricao: 'Consulta em consultório (no horário normal ou preestabelecido)',
  },
  { codigo: '10101020', descricao: 'Consulta em domicílio' },
  { codigo: '10101039', descricao: 'Consulta em pronto socorro' },
  { codigo: '10102019', descricao: 'Visita hospitalar (paciente internado)' },
];
