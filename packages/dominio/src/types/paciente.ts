import type { ConsentimentoContato } from './lembrete';
import type { EntidadeBase, Inativavel, Ordem, StatusFiltro, UF } from './comuns';

export type Sexo = 'feminino' | 'masculino' | 'outro' | 'nao_informado';
export type TipoSanguineo = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export interface Endereco {
  /** 8 dígitos, sem máscara. */
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: UF;
}

export type Convenio =
  | { tipo: 'particular' }
  | {
      tipo: 'convenio';
      /**
       * O nome da operadora. Fase 45 (BL-14.2): com `operadoraId`, é o da operadora cadastrada;
       * sem ele, é o texto livre de antes ("a revisar", com sugestão de vínculo).
       */
      nome: string;
      carteirinha: string;
      /** AAAA-MM-DD; vencida gera aviso, não erro. */
      validade?: string;
      /** Fase 45 (BL-14.2): a operadora e o plano cadastrados (D48). */
      operadoraId?: string;
      planoId?: string;
    };

/** Obrigatório para menores de 18 anos (R-P5). */
export interface Responsavel {
  nome: string;
  /** 11 dígitos, diferente do CPF do paciente. Fase 32: opcional (mãe sem CPF, por exemplo). */
  cpf?: string;
  parentesco: string;
  telefone: string;
}

export interface ContatoEmergencia {
  nome: string;
  telefone: string;
  parentesco: string;
}

export interface Paciente extends EntidadeBase, Inativavel {
  nome: string;
  /** Exibido no lugar do nome quando preenchido (R-P6). */
  nomeSocial?: string;
  /**
   * 11 dígitos, sem máscara; único (R-P1). Fase 32 (BL-13): opcional — o paciente tem
   * exatamente um entre `cpf`, `documento` e `semDocumento`.
   */
  cpf?: string;
  /** Fase 32: documento principal quando não é o CPF (único por tipo + número, R-ID1). */
  documento?: DocumentoPaciente;
  /** Fase 32: cadastro sem documento (recém-nascido, não identificado, outro). */
  semDocumento?: SemDocumento;
  /** Fase 32: a mãe, para o recém-nascido cadastrado a partir dela. */
  maeId?: string;
  /** Fase 32 (BL-13.4): cadastro unido a outro; fica inativo e aponta para o que ficou. */
  unidoA?: { pacienteId: string; em: string };
  /** AAAA-MM-DD (sem hora). */
  dataNascimento: string;
  sexo: Sexo;
  /** 10 ou 11 dígitos, sem máscara. */
  telefone: string;
  email?: string;
  endereco?: Endereco;
  convenio: Convenio;
  responsavel?: Responsavel;
  tipoSanguineo?: TipoSanguineo;
  /**
   * Texto livre de antes da Fase 33 ("texto antigo"). Não é mais editado pelo formulário: é
   * revisado (BL-18.4) e vira itens de `alergiasLista`.
   */
  alergias?: string;
  /** Fase 33 (BL-18, D38): alergias estruturadas (as inativas ficam no histórico, R-AL3). */
  alergiasLista?: AlergiaPaciente[];
  /** Fase 33 (BL-18.2, R-AL2): "sem alergias conhecidas" registrado; some com qualquer alergia. */
  semAlergiasConhecidas?: { em: string; autor: string; autorId?: string };
  /** Fase 33 (BL-18.4): quando o texto antigo foi revisado (deixa de pedir revisão). */
  alergiasRevisadas?: { em: string; autor: string; autorId?: string };
  contatoEmergencia?: ContatoEmergencia;
  observacoes?: string;
  /**
   * Registrado no cadastro pela recepção. Fase 32: o paciente não identificado da emergência
   * fica sem ele até ser identificado (o formulário pede o aceite ao completar os dados).
   */
  consentimentoLgpd?: { aceito: true; em: string };
  /** Fase 46 (BL-15.1, R-LB1): canais aceitos para lembretes; lista vazia = revogado. */
  consentimentoContato?: ConsentimentoContato;
  /** R-X7: inativado por óbito (alta ou desfecho). Desfazer o óbito apaga o campo. */
  obito?: { em: string; referencia: { tipo: 'internacao' | 'atendimento'; id: string } };
}

/** Fase 33 (D38): tipos, gravidades e origens de uma alergia. */
export const TIPOS_ALERGIA = ['medicamento', 'alimento', 'latex', 'contraste', 'outro'] as const;
export type TipoAlergia = (typeof TIPOS_ALERGIA)[number];
export const GRAVIDADES_ALERGIA = ['leve', 'moderada', 'grave', 'anafilaxia'] as const;
export type GravidadeAlergia = (typeof GRAVIDADES_ALERGIA)[number];
export const ORIGENS_ALERGIA = ['relatada', 'confirmada'] as const;
export type OrigemAlergia = (typeof ORIGENS_ALERGIA)[number];

/** Fase 33 (BL-18, D38): uma alergia do paciente. */
export interface AlergiaPaciente {
  id: string;
  /**
   * A substância: com `codigo`, do catálogo (`config/substancias.ts`) — o alerta da farmácia
   * compara pelo código (A18); sem `codigo`, "não codificada" — compara pelo texto (A10).
   */
  substancia: { codigo?: string; nome: string };
  tipo: TipoAlergia;
  reacao?: string;
  gravidade: GravidadeAlergia;
  origem: OrigemAlergia;
  situacao: 'ativa' | 'inativa';
  /** Veio da revisão do texto antigo (BL-18.4). */
  doTextoAntigo?: boolean;
  registradaEm: string;
  autor: string;
  autorId?: string;
  inativacao?: { em: string; motivo: string; autor: string; autorId?: string };
}

/** Fase 32 (BL-13): documentos aceitos além do CPF. */
export const TIPOS_DOCUMENTO = ['cns', 'passaporte', 'rne'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];
/** O tipo escolhido no formulário (inclui CPF e "sem documento"). */
export const TIPOS_IDENTIFICACAO = ['cpf', ...TIPOS_DOCUMENTO, 'sem_documento'] as const;
export type TipoIdentificacao = (typeof TIPOS_IDENTIFICACAO)[number];

export interface DocumentoPaciente {
  tipo: TipoDocumento;
  /** Normalizado: CNS só dígitos; passaporte e RNE em maiúsculas, sem espaços nem pontuação. */
  numero: string;
  /** Passaporte: país emissor (nome livre). */
  paisEmissor?: string;
}

export const MOTIVOS_SEM_DOCUMENTO = ['recem_nascido', 'nao_identificado', 'outro'] as const;
export type MotivoSemDocumento = (typeof MOTIVOS_SEM_DOCUMENTO)[number];

export interface SemDocumento {
  motivo: MotivoSemDocumento;
  /** Sinais, roupas, circunstância (não identificado) ou a razão (outro). */
  descricao?: string;
  /** Não identificado: a data de nascimento é estimada. */
  idadeEstimada?: boolean;
  /** Recém-nascido: hora do nascimento (HH:mm). */
  horaNascimento?: string;
  /** Atendimento da emergência que originou o cadastro (não identificado). */
  atendimentoId?: string;
}

/** Linha da lista de pacientes. */
export interface PacienteResumo {
  id: string;
  nomeExibicao: string;
  /** CPF oculto (R-P4) ou, na Fase 32, o rótulo do documento ("CNS ••• 0006", "Sem documento"). */
  cpfMascarado: string;
  /** Fase 32: que identificação o paciente tem (para o selo da lista). */
  identificacao?: TipoIdentificacao;
  idade: number;
  telefone: string;
  convenioNome: string;
  temAlergias: boolean;
  /** ISO da próxima consulta agendada, se houver. */
  proximaConsulta?: string;
  ativo: boolean;
}

export type OrdenacaoPacientes = 'nome' | 'idade' | 'proximaConsulta';

export interface FiltrosPacientes {
  busca?: string;
  status?: StatusFiltro;
  ordenarPor?: OrdenacaoPacientes;
  ordem?: Ordem;
  pagina?: number;
  porPagina?: number;
}

/** Fase 32 (A20): cadastro que pode ser o mesmo paciente, com o que a tela mostra. */
export interface DuplicadoSugerido {
  pacienteId: string;
  motivo: 'documento' | 'nome_nascimento';
  /** 0 a 1. */
  semelhanca: number;
  nomeExibicao: string;
  dataNascimento: string;
  /** Rótulo oculto do documento (como na lista). */
  documento: string;
  ativo: boolean;
}

/** Fase 32 (BL-13.4): o que a tela de união mostra antes de confirmar. */
export interface PreviaUniao {
  manter: Paciente;
  outro: Paciente;
  /** Campos em que os dois diferem (a tela pede a escolha só desses). */
  divergentes: string[];
  /** A sugestão de cada campo. */
  padrao: Record<string, 'manter' | 'outro'>;
  resumo: {
    consultas: number;
    internacoes: number;
    atendimentos: number;
    dispensacoes: number;
    solicitacoes: number;
    filhos: number;
  };
  conflitos: { tipo: string; manter: string; outro: string }[];
}
