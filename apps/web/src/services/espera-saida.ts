/**
 * Fase 44 (BL-12.4) — No modo navegador, o agendamento tira da lista de espera os pedidos que a
 * consulta atende (motivo "agendado"), na mesma transação. Separado de `espera.ts` porque o
 * serviço de consultas está no pacote inicial.
 */
import type { Consulta } from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { pedidosAtendidos } from '@medicore/dominio/utils/espera-base';
import { agora } from '@medicore/dominio/utils/relogio';
import { repoEspera } from './colecoes';

export function encerrarAtendidos(
  consulta: Pick<Consulta, 'id' | 'pacienteId' | 'medicoId' | 'departamentoId'>,
): void {
  const momento = agora().toISOString();
  for (const item of pedidosAtendidos(repoEspera.todos(), consulta)) {
    repoEspera.atualizar(item.id, {
      saida: { motivo: 'agendado', em: momento, consultaId: consulta.id, ...autoria() },
    });
  }
}
