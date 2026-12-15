/**
 * Fase 28 (BL-02.6) — Que ação cada rota da API exige. A guarda (`guarda.ts`) confere esta tabela
 * em toda requisição; uma rota de gravação que não está aqui **impede a API de subir** (negado por
 * padrão). As leituras (`GET`) sem linha própria exigem só `ver` (qualquer perfil com sessão).
 *
 * `publica`: sem sessão (saúde, documentação, entrada e as rotas que têm a própria chave).
 */
import type { Acao } from '@medicore/dominio/permissoes';

export type Exigencia = Acao | 'publica';

/** Prefixos públicos: as rotas de acesso cuidam da própria sessão (etapa do MFA, convite…). */
export const PREFIXOS_PUBLICOS = ['/api/v1/auth/', '/api/v1/_teste/', '/api/v1/docs'] as const;

export const ROTAS: Record<string, Exigencia> = {
  'GET /api/v1/saude': 'publica',
  'GET /api/v1/openapi.json': 'publica',
  // A rota das rotinas confere a chave do Cloud Scheduler (Fase 27).
  'POST /api/v1/rotinas/executar': 'publica',
  // Fase 46 (BL-15.3): o link do lembrete (o token é a credencial) e o retorno do provedor
  // (assinatura HMAC conferida na rota).
  'GET /api/v1/lembrete/:token': 'publica',
  'POST /api/v1/lembrete/:token/resposta': 'publica',
  'POST /api/v1/lembretes/retorno': 'publica',
  // Fase 50 (BL-31.1): a TV do painel de chamada não tem sessão; as rotas conferem o token do
  // dispositivo (cookie `medicore_painel`).
  'POST /api/v1/painel-chamada/ligar': 'publica',
  'GET /api/v1/painel-chamada': 'publica',
  'GET /api/v1/painel-chamada/eventos': 'publica',
  'GET /api/v1/paineis-chamada': 'usuarios.administrar',
  'POST /api/v1/paineis-chamada': 'usuarios.administrar',
  'POST /api/v1/paineis-chamada/:id/revogar': 'usuarios.administrar',

  // Usuários (BL-02.5): até a leitura é só do Administrador.
  'GET /api/v1/usuarios': 'usuarios.administrar',
  'POST /api/v1/usuarios': 'usuarios.administrar',
  'GET /api/v1/usuarios/:id': 'usuarios.administrar',
  'PUT /api/v1/usuarios/:id': 'usuarios.administrar',
  'POST /api/v1/usuarios/:id/desativar': 'usuarios.administrar',
  'POST /api/v1/usuarios/:id/reativar': 'usuarios.administrar',
  'POST /api/v1/usuarios/:id/desbloquear': 'usuarios.administrar',
  'POST /api/v1/usuarios/:id/redefinir-mfa': 'usuarios.administrar',
  'POST /api/v1/usuarios/:id/link': 'usuarios.administrar',

  // Auditoria (BL-03): até a leitura é só de Administrador e Gestão; o titular, só Administrador.
  'GET /api/v1/auditoria': 'auditoria.ver',
  'GET /api/v1/auditoria/pessoas': 'auditoria.ver',
  'GET /api/v1/auditoria/exportar': 'auditoria.ver',
  'GET /api/v1/auditoria/integridade': 'auditoria.ver',
  'GET /api/v1/pacientes/:id/titular': 'titular.atender',

  // Pacientes (P1–P5)
  'POST /api/v1/pacientes': 'pacientes.editar',
  'PUT /api/v1/pacientes/:id': 'pacientes.editar',
  'DELETE /api/v1/pacientes/:id': 'pacientes.editar',
  'POST /api/v1/pacientes/:id/inativar': 'pacientes.editar',
  'POST /api/v1/pacientes/:id/reativar': 'pacientes.editar',
  // Fase 32 (BL-13): recém-nascido a partir da mãe; a união (prévia e gravação) é de
  // Administrador e Recepção. Os duplicados sugeridos (A20) são uma leitura (`ver`).
  'POST /api/v1/pacientes/:id/recem-nascido': 'pacientes.editar',
  // Fase 33 (BL-18): registrar e "sem alergias" com quem edita o paciente; inativar e revisar
  // só Enfermagem e Médico. A lista "a revisar" é uma leitura (`ver`).
  'POST /api/v1/pacientes/:id/alergias': 'pacientes.editar',
  'POST /api/v1/pacientes/:id/sem-alergias': 'pacientes.editar',
  'POST /api/v1/pacientes/:id/alergias/:alergiaId/inativar': 'alergias.inativar',
  'POST /api/v1/pacientes/:id/alergias/revisar': 'alergias.revisar',
  'GET /api/v1/pacientes/:id/uniao/:outroId': 'pacientes.unir',
  'POST /api/v1/pacientes/:id/uniao': 'pacientes.unir',

  // Médicos (P6–P8). "Consultas afetadas" é uma pergunta (POST pelo tamanho do corpo).
  'POST /api/v1/medicos': 'medicos.editar',
  'PUT /api/v1/medicos/:id': 'medicos.editar',
  'POST /api/v1/medicos/:id/inativar': 'medicos.editar',
  'POST /api/v1/medicos/:id/reativar': 'medicos.editar',
  'POST /api/v1/medicos/:id/consultas-afetadas': 'medicos.editar',

  // Agenda (P9–P13)
  'POST /api/v1/consultas': 'agenda.editar',
  'POST /api/v1/consultas/lote': 'agenda.editar',
  'PUT /api/v1/consultas/:id': 'agenda.editar',
  'POST /api/v1/consultas/:id/cancelar': 'agenda.editar',
  'POST /api/v1/consultas/:id/concluir': 'agenda.editar',
  'POST /api/v1/consultas/:id/faltou': 'agenda.editar',
  // Fase 44 (BL-12.2–12.4): a lista de espera é da agenda (Recepção, Médico, Administrador).
  'POST /api/v1/espera': 'agenda.editar',
  'POST /api/v1/espera/:id/retirar': 'agenda.editar',
  // Fase 45 (BL-14): convênios e procedimentos padrão (Administrador, Gestão); a autorização é da
  // agenda.
  'POST /api/v1/convenios': 'convenios.editar',
  'PUT /api/v1/convenios/:id': 'convenios.editar',
  'POST /api/v1/convenios/:id/desativar': 'convenios.editar',
  'POST /api/v1/convenios/:id/reativar': 'convenios.editar',
  'POST /api/v1/convenios/:id/planos': 'convenios.editar',
  'PUT /api/v1/convenios/:id/planos/:planoId': 'convenios.editar',
  'PUT /api/v1/procedimentos/padroes': 'convenios.editar',
  'POST /api/v1/consultas/:id/autorizacao': 'agenda.editar',

  // Bloqueios de agenda (BL-10.2–10.4, Fase 31): quem cuida da disponibilidade do médico. A prévia
  // é uma pergunta (POST pelo corpo). As consultas a reagendar são uma leitura (`ver`); reagendar
  // e cancelar cada uma seguem `agenda.editar`.
  'POST /api/v1/bloqueios': 'medicos.editar',
  'POST /api/v1/bloqueios/previa': 'medicos.editar',
  'PUT /api/v1/bloqueios/:id': 'medicos.editar',
  'POST /api/v1/bloqueios/:id/desfazer': 'medicos.editar',

  // Emergência (E1–E10)
  'POST /api/v1/atendimentos': 'emergencia.chegada',
  'POST /api/v1/atendimentos/:id/vincular': 'emergencia.chegada',
  'POST /api/v1/atendimentos/:id/nao-identificado': 'emergencia.chegada',
  'POST /api/v1/atendimentos/:id/triagem': 'emergencia.triagem',
  'POST /api/v1/atendimentos/:id/reavaliacao': 'emergencia.triagem',
  'POST /api/v1/atendimentos/:id/chamar': 'emergencia.atendimento',
  'POST /api/v1/atendimentos/:id/retomar': 'emergencia.atendimento',
  'POST /api/v1/atendimentos/:id/observacao': 'emergencia.atendimento',
  'POST /api/v1/atendimentos/:id/pedir-leito': 'emergencia.atendimento',
  'POST /api/v1/atendimentos/:id/encerrar': 'emergencia.atendimento',
  'POST /api/v1/atendimentos/:id/reabrir': 'emergencia.reabrir',

  // Internação e leitos (L1–L9)
  'POST /api/v1/internacoes': 'internacao.editar',
  'PUT /api/v1/internacoes/:id': 'internacao.editar',
  'POST /api/v1/internacoes/:id/transferir': 'internacao.editar',
  'POST /api/v1/internacoes/:id/alta': 'internacao.alta',
  'POST /api/v1/internacoes/:id/desfazer-alta': 'internacao.alta',
  'POST /api/v1/leitos/higienizacao': 'leitos.higienizacao',
  'POST /api/v1/leitos/:id/reverter-higienizacao': 'leitos.higienizacao',
  'POST /api/v1/leitos/:id/bloquear': 'leitos.bloqueio',
  'POST /api/v1/leitos/:id/desbloquear': 'leitos.bloqueio',
  // Fase 34 (BL-30): a estrutura (setores, quartos e leitos) é de NIR, Gestão e Administrador.
  // As leituras (`/setores`, `/estrutura`) ficam com `ver`.
  'POST /api/v1/setores': 'estrutura.editar',
  'PUT /api/v1/setores/:id': 'estrutura.editar',
  'POST /api/v1/setores/:id/desativar': 'estrutura.editar',
  'POST /api/v1/setores/:id/reativar': 'estrutura.editar',
  'POST /api/v1/setores/:id/leitos': 'estrutura.editar',
  'PUT /api/v1/leitos/:id': 'estrutura.editar',
  'POST /api/v1/leitos/:id/desativar': 'estrutura.editar',
  'POST /api/v1/leitos/:id/reativar': 'estrutura.editar',
  'POST /api/v1/solicitacoes': 'leitos.bloqueio',
  'POST /api/v1/solicitacoes/:id/reservar': 'leitos.bloqueio',
  'POST /api/v1/solicitacoes/:id/cancelar': 'leitos.bloqueio',
  'POST /api/v1/solicitacoes/:id/cancelar-reserva': 'leitos.bloqueio',

  // Relatórios (BL-40, D41): Gestão e Administrador; a Farmácia, só o da farmácia.
  // Fase 47 (BL-16): importar é só do Administrador; exportar listas, de quem tem a permissão.
  'POST /api/v1/importacao/:tipo/previa': 'cadastros.importar',
  'POST /api/v1/importacao/:tipo': 'cadastros.importar',
  'GET /api/v1/exportacao/pacientes': 'listas.exportar',
  'GET /api/v1/exportacao/medicos': 'listas.exportar',
  'GET /api/v1/exportacao/consultas': 'listas.exportar',

  'GET /api/v1/relatorios/leitos': 'relatorios.ver',
  'GET /api/v1/relatorios/leitos/exportar': 'relatorios.ver',
  'GET /api/v1/relatorios/emergencia': 'relatorios.ver',
  'GET /api/v1/relatorios/emergencia/exportar': 'relatorios.ver',
  'GET /api/v1/relatorios/farmacia': 'relatorios.farmacia',
  'GET /api/v1/relatorios/farmacia/exportar': 'relatorios.farmacia',
  'GET /api/v1/relatorios/agenda': 'relatorios.ver',
  'GET /api/v1/relatorios/agenda/exportar': 'relatorios.ver',
  'GET /api/v1/relatorios/diagnosticos': 'relatorios.ver',
  'GET /api/v1/relatorios/diagnosticos/exportar': 'relatorios.ver',

  // Notificações (BL-44): cada um marca as suas e guarda as suas preferências.
  'POST /api/v1/notificacoes/lidas': 'ver',
  'PUT /api/v1/notificacoes/preferencias': 'ver',

  // Parâmetros (BL-50, D43): todos leem os valores em vigor (as telas usam os prazos); o
  // histórico é de Administrador e Gestão; alterar, só do Administrador.
  'GET /api/v1/parametros/historico': 'parametros.ver',
  'PUT /api/v1/parametros': 'parametros.editar',

  // Meu perfil (BL-51): só a própria conta, qualquer perfil com sessão ativa.
  'PUT /api/v1/perfil': 'ver',
  'PUT /api/v1/perfil/foto': 'ver',
  'DELETE /api/v1/perfil/foto': 'ver',
  'POST /api/v1/perfil/senha': 'ver',
  'POST /api/v1/perfil/mfa/iniciar': 'ver',
  'POST /api/v1/perfil/mfa/concluir': 'ver',
  'POST /api/v1/perfil/mfa/codigos': 'ver',
  'POST /api/v1/perfil/mfa/desligar': 'ver',
  'DELETE /api/v1/perfil/sessoes/:id': 'ver',
  'POST /api/v1/perfil/sessoes/encerrar-outras': 'ver',
  'PUT /api/v1/perfil/preferencias': 'ver',

  // Farmácia (F1–F9)
  'POST /api/v1/medicamentos': 'farmacia.estoque',
  'PUT /api/v1/medicamentos/:id': 'farmacia.estoque',
  'POST /api/v1/medicamentos/:id/inativar': 'farmacia.estoque',
  'POST /api/v1/medicamentos/:id/reativar': 'farmacia.estoque',
  'POST /api/v1/lotes': 'farmacia.estoque',
  'POST /api/v1/lotes/descarte': 'farmacia.estoque',
  'POST /api/v1/lotes/:id/ajuste': 'farmacia.estoque',
  'POST /api/v1/lotes/:id/bloquear': 'farmacia.estoque',
  'POST /api/v1/lotes/:id/desbloquear': 'farmacia.estoque',
  // Fase 48 (BL-21, D51): o médico do plantão prescreve; a enfermagem apraza e checa.
  'POST /api/v1/prescricoes': 'prescricoes.prescrever',
  'POST /api/v1/prescricoes/:id/renovar': 'prescricoes.prescrever',
  'POST /api/v1/prescricoes/:id/assumir': 'prescricoes.prescrever',
  'POST /api/v1/prescricoes/:id/itens/:itemId/suspender': 'prescricoes.prescrever',
  'POST /api/v1/prescricoes/:id/itens/:itemId/aprazar': 'prescricoes.administrar',
  'POST /api/v1/prescricoes/:id/itens/:itemId/ajustar': 'prescricoes.administrar',
  'POST /api/v1/prescricoes/:id/itens/:itemId/administracoes': 'prescricoes.administrar',
  'POST /api/v1/dispensacoes': 'farmacia.dispensacao',
  'POST /api/v1/dispensacoes/:id/itens/:indice/devolucao': 'farmacia.dispensacao',
  'POST /api/v1/dispensacoes/:id/estornar': 'farmacia.dispensacao',
};

/** A exigência da rota, ou `undefined` (rota de gravação sem dono: a API não sobe). */
export function exigenciaDaRota(metodo: string, url: string): Exigencia | undefined {
  // Pré-requisição do CORS: responde o próprio plugin, sem dados.
  if (metodo === 'OPTIONS') return 'publica';
  const m = metodo === 'HEAD' ? 'GET' : metodo;
  const exata = ROTAS[`${m} ${url}`];
  if (exata) return exata;
  if (PREFIXOS_PUBLICOS.some((p) => url.startsWith(p) || `${url}/` === p)) return 'publica';
  return m === 'GET' ? 'ver' : undefined;
}
