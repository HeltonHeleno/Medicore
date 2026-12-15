/** Fase 27 — Lista usada pelo `vite.config.ts` (troca no build) e pelo teste do modo API. */
/** Serviços que, no modo API, são trocados pelos de `src/services/api/` (mesmos nomes). */
export const SERVICOS_DO_MODO_API = [
  'pacientes',
  'medicos',
  'consultas',
  // Fase 31: bloqueios de agenda.
  'bloqueios',
  // Fase 44: lista de espera.
  'espera',
  'espera-saida',
  // Fase 45: convênios e procedimentos.
  'convenios',
  // Fase 46: lembretes (enviados pelo servidor).
  'lembretes',
  // Fase 47: importação e exportação em CSV.
  'importacao',
  'exportacao',
  // Fase 50: painel de chamada (a TV com o token do dispositivo).
  'painel-chamada',
  // Fase 48: prescrição e aprazamento.
  'prescricao',
  // Fase 32: união de cadastros.
  'uniao',
  // Fase 33: alergias estruturadas.
  'alergias',
  // Fase 34: estrutura hospitalar.
  'estrutura',
  // Fase 35: CID-10.
  'cid10',
  // Fase 36: relatórios gerenciais.
  'relatorios',
  // Fase 37: notificações do sino.
  'notificacoes',
  // Fase 38: parâmetros do sistema.
  'parametros',
  // Fase 39: meu perfil.
  'perfil',
  // Fase 42: tempo real (no navegador, as abas já se avisam).
  'tempo-real',
  'atividades',
  'painel',
  'leitos',
  'emergencia',
  'farmacia',
  'situacao-hospitalar',
  'indicadores-operacionais',
  'demo',
  'inicializacao-operacoes',
  'repositorio',
  'colecoes',
  'colecoes-operacoes',
  // Fase 28: login, sessão e usuários.
  'acesso',
  // Fase 29: auditoria e pedido do titular.
  'auditoria',
] as const;
