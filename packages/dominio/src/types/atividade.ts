export type TipoAtividade =
  | 'paciente_cadastrado'
  | 'paciente_inativado'
  | 'medico_cadastrado'
  | 'consulta_agendada'
  | 'consulta_reagendada'
  | 'consulta_concluida'
  | 'consulta_cancelada'
  | 'consulta_faltou'
  // Fase 31 (BL-10.2, BL-10.4)
  | 'agenda_bloqueada'
  | 'bloqueio_desfeito'
  // Fase 44 (BL-12.1–12.4)
  | 'encaixe_agendado'
  | 'espera_incluida'
  | 'espera_retirada'
  // Fase 45 (BL-14.4)
  | 'autorizacao_informada'
  // Fase 46 (BL-15)
  | 'consulta_confirmada'
  | 'contato_revogado'
  // Fase 47 (BL-16.2): importação em CSV (uma atividade por arquivo)
  | 'cadastros_importados'
  // Fase 48 (BL-21.1): prescrição assinada ou renovada
  | 'prescricao_assinada'
  // Fase 32 (BL-13.2–13.4)
  | 'recem_nascido_cadastrado'
  | 'paciente_identificado'
  | 'pacientes_unidos'
  // Módulos operacionais (Fase 15)
  | 'paciente_internado'
  | 'paciente_transferido'
  | 'alta_registrada'
  | 'alta_desfeita'
  | 'obito_registrado'
  | 'emergencia_vermelho'
  | 'emergencia_desfecho'
  | 'atendimento_reaberto'
  | 'leito_bloqueado'
  | 'leito_desbloqueado'
  /** Fase 34 (BL-30): setor criado, desativado ou reativado; leitos criados ou reativados. */
  | 'estrutura_alterada'
  | 'leito_desativado'
  | 'lote_recebido'
  | 'lote_bloqueado'
  | 'lote_vencido'
  | 'estoque_baixo'
  | 'dispensacao_estornada';

/** Item da linha do tempo do Painel, gerado pelo serviço na mesma transação da operação. */
export interface Atividade {
  id: string;
  tipo: TipoAtividade;
  descricao: string;
  /** ISO 8601 (UTC). */
  em: string;
  referenciaId?: string;
  /** Fase 28 (D31): quem fez, quando há login. */
  autor?: string;
  autorId?: string;
}
