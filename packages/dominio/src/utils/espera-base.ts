/**
 * Fase 44 (BL-12.4) — O pedaço da lista de espera que o agendamento usa (no pacote inicial do
 * navegador): quais pedidos uma consulta atende. O resto fica em `utils/espera` (sob demanda).
 */
import type { Consulta, ItemEspera } from '../types';

/** Mesmo médico, ou "qualquer médico" do mesmo departamento. */
export const atendePedido = (
  item: Pick<ItemEspera, 'medicoId' | 'departamentoId'>,
  medicoId: string,
  departamentoId: string,
): boolean =>
  item.medicoId === medicoId || (item.medicoId === null && item.departamentoId === departamentoId);

/**
 * BL-12.4: ao agendar o paciente, os pedidos dele que a consulta atende saem da lista (motivo
 * "agendado"). Vale também para os vencidos (ainda não saíram).
 */
export const pedidosAtendidos = <T extends ItemEspera>(
  itens: readonly T[],
  consulta: Pick<Consulta, 'pacienteId' | 'medicoId' | 'departamentoId'>,
): T[] =>
  itens.filter(
    (i) =>
      !i.saida &&
      i.pacienteId === consulta.pacienteId &&
      atendePedido(i, consulta.medicoId, consulta.departamentoId),
  );
