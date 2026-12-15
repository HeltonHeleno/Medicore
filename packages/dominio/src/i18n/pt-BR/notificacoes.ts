/**
 * Fase 37 (BL-44, D42) — Textos das notificações: os títulos (sem dado clínico, 37.1.2), o painel
 * do sino, a página `/notificacoes` e as preferências. Fora do pacote inicial (o sino carrega depois).
 */
import type { CorRisco, GrupoNotificacao } from '../../types';

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export const tn = {
  titulo: 'Notificações',
  botao: (n: number) =>
    n === 0
      ? 'Notificações, nenhuma não lida'
      : `Notificações, ${plural(n, '1 não lida', `${n} não lidas`)}`,
  painelRotulo: 'Notificações recentes',
  vazio: 'Nenhuma notificação para o seu perfil agora.',
  vazioNaoLidas: 'Nenhuma notificação não lida.',
  verTodas: 'Ver todas',
  marcarTodas: 'Marcar todas como lidas',
  marcadas: 'Notificações marcadas como lidas.',
  naoLida: 'não lida',
  nova: (titulo: string) => `Nova notificação: ${titulo}`,
  carregando: 'Carregando as notificações…',
  falha: 'Não foi possível carregar as notificações.',
  descricao:
    'Avisos do seu perfil, calculados a partir da situação de agora (alertas, estoque, pedidos de leito, agenda e doses atrasadas). Somem quando a situação se resolve.',
  filtroRotulo: 'Mostrar',
  filtros: { todas: 'Todas', naoLidas: 'Não lidas' },
  prioridades: { alta: 'Alta prioridade', media: 'Média prioridade', baixa: 'Baixa prioridade' },
  desde: (quando: string) => `desde ${quando}`,

  grupos: {
    emergencia: 'Emergência',
    leitos: 'Leitos e higienização',
    pedidos_leito: 'Pedidos de leito',
    estoque: 'Estoque da farmácia',
    agenda: 'Agenda bloqueada',
    aprazamento: 'Doses atrasadas',
  } satisfies Record<GrupoNotificacao, string>,

  preferencias: {
    titulo: 'Quais avisos receber',
    descricao:
      'Desligue os grupos que não ajudam no seu trabalho. Os de alta prioridade (paciente vermelho, sinais de atenção, estoque zerado) chegam sempre.',
    salvar: 'Salvar preferências',
    salvas: 'Preferências salvas.',
    grupoRotulo: (grupo: string) => `Receber avisos de ${grupo.toLowerCase()}`,
    semGrupos: 'Seu perfil não recebe avisos do sino.',
  },

  // ─────────── títulos (sem nome de paciente nem dado clínico) ───────────
  avisos: {
    sinais: 'Sinais vitais de atenção',
    doseAtrasada: (min: number) =>
      `Dose atrasada há ${min >= 120 ? `${Math.floor(min / 60)} h` : `${min} min`}`,
    pedidoLeito: (setor: string) => `Pedido de leito para ${setor}`,
    prioridade: (cor: CorRisco) =>
      ({
        vermelho: 'prioridade vermelha',
        laranja: 'prioridade laranja',
        amarelo: 'prioridade amarela',
        verde: 'prioridade verde',
        azul: 'prioridade azul',
      })[cor],
    estoqueBaixo: (medicamento: string) => `Estoque baixo: ${medicamento}`,
    estoqueZerado: (medicamento: string) => `Estoque zerado: ${medicamento}`,
    disponivel: (n: number, minimo: number) => `Disponível: ${n} (mínimo ${minimo})`,
    loteVencido: (numero: string, medicamento: string) =>
      `Lote ${numero} vencido com saldo: ${medicamento}`,
    saldo: (n: number) => `Saldo: ${n}`,
    consultasBloqueio: (n: number) =>
      plural(n, '1 consulta em período bloqueado', `${n} consultas em período bloqueado`),
    hospitalTodo: 'Hospital todo',
  },
};
