/**
 * Fase 32 (BL-13) — Rótulo do documento para as listas e os selos (R-P4 estendida: só os
 * últimos caracteres aparecem). Fica separado de `documentos.ts` (só regras) por causa dos textos.
 */
import { t } from '../i18n/pt-BR';
import type { Paciente } from '../types/paciente';
import { ocultarNumeroDocumento } from './identificacao';
import { ocultarCpf } from './mascaras';

/** "***.982.247-**", "CNS *** **** **** 2348", "Passaporte ****3456" ou "Não identificado". */
export function rotuloDocumentoOculto(
  p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>,
): string {
  if (p.documento) {
    return `${t.identificacao.tipos[p.documento.tipo]} ${ocultarNumeroDocumento(p.documento)}`;
  }
  if (p.cpf) return ocultarCpf(p.cpf);
  return t.identificacao.motivos[p.semDocumento?.motivo ?? 'outro'];
}
