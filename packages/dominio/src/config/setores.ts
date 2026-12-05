/**
 * Setores de partida do hospital (D10, D17). Desde a Fase 34 (BL-30, D39) os setores são
 * cadastrados pela tela: estes quatro são só os que o banco e os dados de exemplo trazem de
 * início (migração `0010`), com os mesmos ids de antes. As regras leem os setores da coleção
 * (`utils/estrutura.ts`), nunca desta lista.
 */
import type { Setor } from '../types';

/** Data fixa de criação dos setores de partida (a mesma no banco e no navegador). */
const DESDE = '2026-01-01T03:00:00.000Z';

const setor = (
  id: string,
  nome: string,
  tipo: Setor['tipo'],
  ordem: number,
  departamentoId?: string,
): Setor => ({
  id,
  nome,
  tipo,
  ordem,
  ...(departamentoId ? { departamentoId } : {}),
  versao: 1,
  criadoEm: DESDE,
  atualizadoEm: DESDE,
});

export const SETORES_PADRAO: readonly Setor[] = [
  setor('uti', 'UTI', 'internacao', 1, 'clinica-geral'),
  setor('enfermaria', 'Enfermaria', 'internacao', 2, 'clinica-geral'),
  setor('apartamento', 'Apartamento', 'internacao', 3, 'clinica-geral'),
  setor('observacao', 'Observação (Emergência)', 'observacao', 4),
];

/** Departamento usado quando o setor não indica um (L1 passo 6). */
export const DEPARTAMENTO_PADRAO_INTERNACAO = 'clinica-geral';

/** R-E7: departamento da Emergência. */
export const DEPARTAMENTO_EMERGENCIA = 'emergencia';
