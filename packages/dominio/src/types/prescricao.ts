/**
 * Fase 48 (BL-21, D51) — Prescrição eletrônica e aprazamento.
 *
 * Uma prescrição por internação de cada vez, assinada pelo médico do plantão (senha e MFA no modo
 * API), válida por 24 h (R-RX1) e nunca editada depois de assinada: muda só por suspensão de item,
 * renovação (uma prescrição nova) ou encerramento (alta). Os itens guardam o aprazamento (A21) e
 * cada administração checada pela enfermagem; tudo no próprio registro (JSONB).
 */
import type { EntidadeBase } from './comuns';

export const VIAS = [
  'oral',
  'sublingual',
  'intravenosa',
  'intramuscular',
  'subcutanea',
  'inalatoria',
  'topica',
  'retal',
  'sonda',
] as const;
export type Via = (typeof VIAS)[number];

export const UNIDADES_DOSE = [
  'mg',
  'g',
  'mcg',
  'mL',
  'UI',
  'gota',
  'comprimido',
  'capsula',
  'ampola',
  'frasco',
  'aplicacao',
] as const;
export type UnidadeDose = (typeof UNIDADES_DOSE)[number];

/** Intervalos aceitos (horas). */
export const INTERVALOS_H = [1, 2, 3, 4, 6, 8, 12, 24] as const;

export type Frequencia =
  | { tipo: 'intervalo'; horas: number }
  | { tipo: 'unica' }
  /** "Se necessário": sem horários; a enfermagem registra quando der. */
  | { tipo: 'se_necessario'; condicao: string };

export const SITUACOES_DOSE = ['administrado', 'nao_administrado', 'adiado'] as const;
export type SituacaoDose = (typeof SITUACOES_DOSE)[number];

export const MOTIVOS_NAO_ADMINISTRADO = ['recusa', 'jejum', 'ausencia', 'outro'] as const;
export type MotivoNaoAdministrado = (typeof MOTIVOS_NAO_ADMINISTRADO)[number];

export interface Autoria {
  em: string;
  autor: string;
  autorId?: string;
}

/** BL-21.3: o registro de uma dose (nunca apagado; um adiamento é seguido de outro registro). */
export interface Administracao extends Autoria {
  id: string;
  /** O horário aprazado (ISO); ausente no "se necessário". */
  horario?: string;
  situacao: SituacaoDose;
  /** Hora real da administração (ISO). */
  realizadaEm?: string;
  motivo?: MotivoNaoAdministrado;
  detalhe?: string;
  /** Adiado: o novo horário (ISO). */
  adiadoPara?: string;
}

export interface AjusteAprazamento extends Autoria {
  de: string;
  para: string;
  motivo: string;
}

export interface ItemPrescricao {
  id: string;
  medicamentoId: string;
  /** Nome do medicamento na hora de prescrever ("Dipirona sódica 500 mg"). */
  medicamentoNome: string;
  dose: number;
  unidade: UnidadeDose;
  via: Via;
  frequencia: Frequencia;
  duracaoDias?: number;
  observacao?: string;
  /** Alertas vistos ao prescrever (BL-21.1), com a justificativa. */
  alertas: {
    alergia?: { termo: string; justificativa: string };
    doseMaxima?: { maxima: string; justificativa: string };
    controlado?: string;
  };
  /** BL-21.2 (A21): os horários da validade; ausente até a enfermagem aprazar. */
  aprazamento?: Autoria & { horarios: string[]; ajustes: AjusteAprazamento[] };
  administracoes: Administracao[];
  suspensao?: Autoria & { motivo: string };
}

export type SituacaoPrescricao = 'ativa' | 'encerrada' | 'substituida';

export type MotivoEncerramento = 'alta' | 'obito' | 'transferencia_externa';

export interface EventoPrescricao extends Autoria {
  tipo:
    | 'assinada'
    | 'assumida'
    | 'item_suspenso'
    | 'aprazada'
    | 'ajuste'
    | 'renovada'
    | 'encerrada'
    | 'reaberta';
  detalhe?: string;
}

export interface Prescricao extends EntidadeBase {
  pacienteId: string;
  internacaoId: string;
  /** Quem assinou. */
  medicoId: string;
  /** O médico do plantão (D51): quem assinou, ou quem assumiu na troca de plantão. */
  responsavelId: string;
  assinatura: Autoria;
  /** R-RX1: assinatura + 24 h (ISO). */
  validaAte: string;
  situacao: SituacaoPrescricao;
  encerramento?: Autoria & { motivo: MotivoEncerramento | 'renovada' };
  /** A prescrição que esta renovou. */
  renovadaDe?: string;
  itens: ItemPrescricao[];
  eventos: EventoPrescricao[];
}

/** O que as telas mostram (a situação "vencida" é calculada na leitura). */
export interface PrescricaoDetalhada extends Prescricao {
  situacaoAtual: SituacaoPrescricao | 'vencida';
  pacienteNome: string;
  leitoCodigo?: string;
  setorId?: string;
  medicoNome: string;
  responsavelNome: string;
}

/** BL-21.3: uma linha do plano de cuidados do plantão. */
export interface DosePlano {
  prescricaoId: string;
  prescricaoVersao: number;
  itemId: string;
  pacienteId: string;
  pacienteNome: string;
  leitoCodigo: string;
  setorId: string;
  medicamento: string;
  /** "500 mg · oral · a cada 8 h". */
  posologia: string;
  /** O horário aprazado (ISO). */
  horario: string;
  /** Quando vale (o aprazado ou o adiado). */
  efetivo: string;
  situacao: 'pendente' | SituacaoDose;
  /** Minutos de atraso (pendente e mais de 60 min depois do horário). */
  atrasoMin?: number;
  registro?: Administracao;
}

export interface PlanoDeCuidados {
  plantao: { nome: 'diurno' | 'noturno'; inicio: string; fim: string };
  doses: DosePlano[];
  /** Itens sem aprazamento (a aprazar). */
  aAprazar: {
    prescricaoId: string;
    prescricaoVersao: number;
    itemId: string;
    pacienteNome: string;
    leitoCodigo: string;
    medicamento: string;
    posologia: string;
  }[];
  /** "Se necessário" ativos (registro sob demanda). */
  seNecessario: {
    prescricaoId: string;
    prescricaoVersao: number;
    itemId: string;
    pacienteNome: string;
    leitoCodigo: string;
    medicamento: string;
    posologia: string;
    condicao: string;
    ultima?: string;
  }[];
}
