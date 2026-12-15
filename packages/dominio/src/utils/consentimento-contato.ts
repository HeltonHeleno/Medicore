/**
 * Fase 46 (BL-15.1, R-LB1) — O consentimento de contato ao salvar o cadastro. Módulo mínimo: o
 * serviço de pacientes do navegador está no pacote inicial e não precisa das contas dos lembretes.
 */
import type { CanalLembrete, ConsentimentoContato } from '../types/lembrete';
import { CANAIS_LEMBRETE } from '../types/lembrete';

/**
 * BL-15.1: o consentimento depois de salvar o cadastro. Os mesmos canais mantêm o registro de
 * antes (data e autor); canais diferentes geram um registro novo. Sem nenhum antes e nenhum agora,
 * nada é gravado.
 */
export function consentimentoAtualizado(
  anterior: ConsentimentoContato | undefined,
  canais: readonly CanalLembrete[] | undefined,
  momento: string,
  autor: { autor: string; autorId?: string },
): ConsentimentoContato | undefined {
  if (canais === undefined) return anterior;
  const novos = CANAIS_LEMBRETE.filter((c) => canais.includes(c));
  const antes = anterior?.canais ?? [];
  if (novos.length === antes.length && novos.every((c) => antes.includes(c))) return anterior;
  if (!anterior && novos.length === 0) return undefined;
  return { canais: novos, em: momento, ...autor };
}
