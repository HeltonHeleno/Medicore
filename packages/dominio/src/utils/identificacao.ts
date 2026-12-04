/**
 * Fase 32 (BL-13) — O mínimo dos documentos que as listas usam (pacote inicial): o tipo de
 * identificação, a normalização e o número oculto. As demais regras (CNS, A20, união) ficam em
 * `documentos.ts`, carregado sob demanda.
 */
import type {
  DocumentoPaciente,
  Paciente,
  TipoDocumento,
  TipoIdentificacao,
} from '../types/paciente';
import { somenteDigitos } from './validacao';

/** Guarda o número sem máscara: CNS só dígitos; passaporte e RNE em maiúsculas, sem pontuação. */
export function normalizarNumeroDocumento(tipo: TipoDocumento | 'cpf', numero: string): string {
  if (tipo === 'cpf' || tipo === 'cns') return somenteDigitos(numero);
  return numero
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/** Que identificação o paciente tem. Registros antigos (só CPF) dão 'cpf'. */
export function identificacaoDe(
  p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>,
): TipoIdentificacao {
  if (p.documento) return p.documento.tipo;
  if (p.semDocumento) return 'sem_documento';
  return 'cpf';
}

/** O paciente ainda não tem documento (selo "Sem documento", ação "Identificar"). */
export const semDocumentoAinda = (p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>) =>
  !p.cpf && !p.documento;

/** R-P4 estendida: nas listas, só os 4 últimos caracteres do documento aparecem. */
export function ocultarNumeroDocumento(d: Pick<DocumentoPaciente, 'tipo' | 'numero'>): string {
  const n = normalizarNumeroDocumento(d.tipo, d.numero);
  if (d.tipo === 'cns') {
    return `*** **** **** ${n.slice(-4)}`;
  }
  return `${'*'.repeat(Math.max(0, n.length - 4))}${n.slice(-4)}`;
}
