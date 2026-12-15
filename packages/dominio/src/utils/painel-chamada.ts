/**
 * Fase 50 (BL-31, D53) — O conteúdo da TV da sala de espera, calculado dos atendimentos: as últimas
 * chamadas (número e sala; sem nome, queixa nem cor) e a espera média por cor (a mesma conta do
 * Painel, R-RL1). Nos dois modos e na API.
 */
import { JANELA_ESPERA_MEDIA_H } from '../config/limites';
import { PAINEL_CHAMADAS, PAINEL_JANELA_H } from '../config/salas-emergencia';
import type { Atendimento } from '../types/emergencia';
import { CORES_RISCO } from '../types/emergencia';
import type { ChamadaPainel, PainelChamada } from '../types/painel-chamada';
import { esperaMediaPorCor } from './indicadores-operacionais';

export function painelChamada(atendimentos: readonly Atendimento[], agora: Date): PainelChamada {
  const desde = agora.getTime() - PAINEL_JANELA_H * 3_600_000;
  const chamadas: ChamadaPainel[] = [];
  for (const a of atendimentos) {
    for (const e of a.eventos) {
      if (e.tipo !== 'chamado' || !e.sala) continue;
      // Sem limite no futuro: o relógio de quem chamou pode estar adiantado em relação ao da TV.
      if (new Date(e.em).getTime() < desde) continue;
      chamadas.push({ chave: `${a.numero}:${e.em}`, numero: a.numero, sala: e.sala, em: e.em });
    }
  }
  chamadas.sort((x, y) => y.em.localeCompare(x.em) || y.numero.localeCompare(x.numero));

  const medias = esperaMediaPorCor(
    atendimentos,
    agora.getTime() - JANELA_ESPERA_MEDIA_H * 3_600_000,
    agora.getTime(),
  );
  const esperas = CORES_RISCO.map((cor) => ({
    cor,
    mediaMin: medias[cor] ?? null,
    aguardando: atendimentos.filter((a) => a.status === 'aguardando_atendimento' && a.risco === cor)
      .length,
  }));

  return {
    geradoEm: agora.toISOString(),
    chamadas: chamadas.slice(0, PAINEL_CHAMADAS),
    esperas,
  };
}

/** Atendimentos que o painel precisa: os que chegaram nas últimas 24 h ou ainda aguardam. */
export const atendimentoDoPainel = (a: Atendimento, agora: Date) =>
  a.status === 'aguardando_atendimento' ||
  new Date(a.chegadaEm).getTime() >= agora.getTime() - JANELA_ESPERA_MEDIA_H * 3_600_000;
