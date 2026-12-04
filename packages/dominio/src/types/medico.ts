import type { EntidadeBase, Inativavel, Ordem, StatusFiltro, UF } from './comuns';

export type Tratamento = 'Dr.' | 'Dra.';

/** 0 = domingo … 6 = sábado. */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Crm {
  /** 4 a 7 dígitos. */
  numero: string;
  uf: UF;
}

/** Uma faixa contínua de atendimento num dia (HH:mm, fim exclusivo). */
export interface JanelaAtendimento {
  inicio: string;
  fim: string;
}

/**
 * Fase 31 (D36, BL-10.1) — Os horários de atendimento por dia da semana. `semana[0]` é o domingo,
 * `semana[6]` o sábado; um dia sem janelas é um dia sem atendimento. Até 3 janelas por dia, em
 * ordem e sem sobreposição (R-AG1). Substitui o horário único com pausa (`diasSemana`, `inicio`,
 * `fim`, `pausa`) das Fases 8–30: a pausa virou o espaço entre duas janelas.
 */
export interface Disponibilidade {
  semana: JanelaAtendimento[][];
  /** Define a grade de horários (A1, A19). */
  duracaoPadraoMin: 15 | 20 | 30 | 45 | 60;
}

/** O formato até a Fase 30 (lido só pelas migrações). */
export interface DisponibilidadeAntiga {
  diasSemana: DiaSemana[];
  inicio: string;
  fim: string;
  pausa?: { inicio: string; fim: string };
  duracaoPadraoMin: Disponibilidade['duracaoPadraoMin'];
}

export interface Medico extends EntidadeBase, Inativavel {
  nome: string;
  tratamento: Tratamento;
  crm: Crm;
  departamentoId: string;
  telefone: string;
  email: string;
  disponibilidade: Disponibilidade;
}

/** Linha da lista de médicos. */
export interface MedicoResumo {
  id: string;
  nomeExibicao: string;
  crmFormatado: string;
  departamentoId: string;
  departamentoNome: string;
  diasResumo: string;
  consultasHoje: number;
  ativo: boolean;
}

export type OrdenacaoMedicos = 'nome' | 'departamento';

export interface FiltrosMedicos {
  busca?: string;
  departamentoId?: string;
  status?: StatusFiltro;
  ordenarPor?: OrdenacaoMedicos;
  ordem?: Ordem;
  pagina?: number;
  porPagina?: number;
}
