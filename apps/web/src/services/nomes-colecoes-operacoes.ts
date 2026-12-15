/**
 * Nomes das coleções dos módulos operacionais, num arquivo à parte e sem dependências:
 * o Painel (pacote inicial) assina essas coleções sem carregar os repositórios, os dados
 * de exemplo nem os serviços dos módulos (D20, RS-12).
 */
export const NOMES_OPERACOES = {
  /** Fase 34 (BL-30): os setores cadastrados. */
  setores: 'setores',
  leitos: 'leitos',
  internacoes: 'internacoes',
  solicitacoes: 'solicitacoes_leito',
  atendimentos: 'atendimentos',
  medicamentos: 'medicamentos',
  lotes: 'lotes',
  movimentacoes: 'movimentacoes',
  dispensacoes: 'dispensacoes',
  resumos: 'resumos_mensais',
  /** Fase 48 (BL-21): prescrições (sem dados de exemplo). */
  prescricoes: 'prescricoes',
} as const;
