/**
 * Fase 50 (BL-31, D53) — O que a TV da sala de espera mostra: número do atendimento e sala, nunca
 * o nome; a espera média por cor. Nenhum dado clínico (nem a cor de quem foi chamado).
 */
import type { CorRisco } from './emergencia';

export interface ChamadaPainel {
  /** Para a TV saber que é uma chamada nova (número + momento; sem o id do atendimento). */
  chave: string;
  /** `E-0012`. */
  numero: string;
  sala: string;
  /** ISO 8601. */
  em: string;
}

export interface EsperaCorPainel {
  cor: CorRisco;
  /** Minutos da chegada ao chamado, em média (as mesmas 24 h do Painel); `null` sem chamados. */
  mediaMin: number | null;
  /** Quantos aguardam o atendimento agora. */
  aguardando: number;
}

export interface PainelChamada {
  /** ISO 8601. */
  geradoEm: string;
  /** As mais recentes primeiro (até 5, das últimas 12 h). */
  chamadas: ChamadaPainel[];
  esperas: EsperaCorPainel[];
}

/** Um painel (TV) cadastrado; o token só aparece uma vez, ao criar. */
export interface DispositivoPainel {
  id: string;
  nome: string;
  criadoEm: string;
  criadoPor?: string;
  ativadoEm?: string;
  revogadoEm?: string;
}
