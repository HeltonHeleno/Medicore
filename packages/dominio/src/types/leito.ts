import type { EntidadeBase } from './comuns';
import type { CorRisco } from './emergencia';
import type { Precaucao } from './internacao';

/**
 * Fase 34 (BL-30, D39): os setores deixam de ser fixos e passam a ser cadastrados. Os 4 de antes
 * (`config/setores.ts`) continuam com os mesmos ids. Só os do tipo `internacao` entram na ocupação.
 */
export type SetorId = string;
/** Id de um setor do tipo `internacao` (conferido pelo serviço, não pelo tipo). */
export type SetorInternacaoId = string;
export const TIPOS_SETOR = ['internacao', 'observacao'] as const;
export type TipoSetor = (typeof TIPOS_SETOR)[number];

/** Fase 34: desativação de setor ou leito (D39: nunca se exclui; fica no histórico). */
export interface Desativacao {
  motivo: string;
  em: string;
  autor: string;
  autorId?: string;
}

export interface Setor extends EntidadeBase {
  nome: string;
  tipo: TipoSetor;
  /** Posição no mapa (1 = primeiro). */
  ordem: number;
  /** Departamento cujos médicos aparecem primeiro ao internar (L1 passo 6). */
  departamentoId?: string;
  desativacao?: Desativacao;
}

/** Fase 34: `desativado` tira o leito do mapa, dos compatíveis e da ocupação (R-ES2). */
export const STATUS_LEITO = [
  'livre',
  'ocupado',
  'reservado',
  'higienizacao',
  'bloqueado',
  'desativado',
] as const;
export type StatusLeito = (typeof STATUS_LEITO)[number];
export const PERFIS_LEITO = ['adulto', 'pediatrico'] as const;
export type PerfilLeito = (typeof PERFIS_LEITO)[number];
/** R-L13: terminal (60 min de referência) ou isolamento (90 min). */
export type TipoHigienizacao = 'terminal' | 'isolamento';

export interface BloqueioLeito {
  motivo: string;
  /** AAAA-MM-DD */
  previsaoLiberacao?: string;
  em: string;
  autor: string;
  /** Fase 28 (D31): id do usuário que fez (sem login: ausente). */
  autorId?: string;
}

export interface Leito extends EntidadeBase {
  /** Único. Ex.: `UTI-07`, `ENF-104B`, `APT-212`, `OBS-03`. */
  codigo: string;
  setorId: SetorId;
  quarto?: string;
  perfil: PerfilLeito;
  /** Leito com estrutura de isolamento (R-L6). */
  isolamento: boolean;
  status: StatusLeito;
  /** Ocupado por internação. */
  internacaoId?: string;
  /** Ocupado por atendimento da emergência (setor Observação). */
  atendimentoId?: string;
  /** Reservado para uma solicitação (R-L9). */
  solicitacaoId?: string;
  /** Início do status atual (ISO). */
  desde: string;
  bloqueio?: BloqueioLeito;
  higienizacao?: { tipo: TipoHigienizacao };
  /** Fase 34 (BL-30.3): presente com o status `desativado`. */
  desativacao?: Desativacao;
}

/** Quem está no leito, já com os nomes resolvidos (R-X5). */
export interface OcupanteLeito {
  pacienteId?: string;
  nome: string;
  idade?: number;
  internacaoId?: string;
  atendimentoId?: string;
  atendimentoNumero?: string;
  /** Dia de internação (o dia da entrada é o dia 1). */
  diaInternacao?: number;
  temAlergia: boolean;
  alergiasNaoInformadas: boolean;
  precaucao?: Precaucao;
  previsaoAlta?: string;
  previsaoAltaVencida?: boolean;
}

/** Leito pronto para o mapa. */
export interface LeitoDetalhado extends Leito {
  /** Fase 34: o tipo do setor (o setor de observação é o do tipo `observacao`). */
  setorTipo?: TipoSetor;
  setorNome: string;
  ocupante?: OcupanteLeito;
  reserva?: { solicitacaoId: string; pacienteNome: string; prioridade: CorRisco; desde: string };
  /** Minutos no status atual. */
  minutosNoStatus: number;
  /** R-L13: acima do tempo de referência (destaque) ou do dobro (alerta). */
  higienizacaoAtrasada?: 'destaque' | 'alerta';
  /** R-L9: reservado há mais de 2 h. */
  reservaLonga?: boolean;
  /** R-L14: bloqueado com a previsão de liberação vencida. */
  liberacaoVencida?: boolean;
}

export interface FiltrosLeitos {
  setorId?: SetorId;
  status?: StatusLeito;
  perfil?: PerfilLeito;
  soIsolamento?: boolean;
}

/** A11: resultado da avaliação de um leito para um paciente. */
export type MotivoIncompatibilidade = 'situacao' | 'perfil' | 'isolamento' | 'setor';

export interface LeitoAvaliado {
  leito: Leito;
  compativel: boolean;
  motivos: MotivoIncompatibilidade[];
  sugerido: boolean;
}

/** Fase 34: leito na tela da estrutura, com o "já foi usado" (R-ES1: o código não muda mais). */
export interface LeitoDaEstrutura extends Omit<
  Leito,
  'internacaoId' | 'atendimentoId' | 'solicitacaoId' | 'bloqueio' | 'higienizacao'
> {
  usado: boolean;
}

export interface Estrutura {
  setores: Setor[];
  leitos: LeitoDaEstrutura[];
}
