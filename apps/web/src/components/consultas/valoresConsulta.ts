import type { TipoConsulta } from '@medicore/dominio/types';

/** Forma dos valores no formulário de agendamento/reagendamento. */
export interface ValoresConsulta {
  pacienteId: string;
  medicoId: string;
  data: string;
  hora: string;
  duracaoMin: number;
  tipo: TipoConsulta;
  motivo: string;
  /** Fase 44 (BL-12.1): fora da grade, com justificativa. */
  encaixe: boolean;
  justificativaEncaixe: string;
  /** Fase 45 (BL-14.3): vazio é o padrão do tipo (ou o de antes, no reagendamento). */
  procedimentoCodigo: string;
  /** Fase 45 (BL-14.4): só quando o plano exige autorização. */
  numeroAutorizacao: string;
}

/** Durações oferecidas (R-C9: 5–120, múltiplas de 5). */
export const DURACOES = [10, 15, 20, 30, 40, 45, 60, 90, 120];
