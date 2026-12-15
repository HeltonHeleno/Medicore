/**
 * Fase 37 (BL-44, D42) — As notificações do sino, **derivadas** da situação de agora:
 *
 * - os alertas operacionais (A12, a mesma função do Painel): emergência e leitos;
 * - os pedidos de leito pendentes;
 * - o estoque baixo ou zerado e os lotes vencidos com saldo;
 * - as consultas que caem num bloqueio de agenda (BL-10.3);
 * - Fase 44 (BL-12.3): os horários liberados com pacientes compatíveis na lista de espera.
 *
 * Cada uma tem uma chave estável enquanto a situação dura (a mesma situação nunca vira duas
 * notificações, 37.1.2), um grupo (que diz quais perfis recebem) e nenhum dado clínico no texto.
 */
import { tlb } from '../i18n/pt-BR/lembretes';
import { SETORES_PADRAO } from '../config/setores';
import { tle } from '../i18n/pt-BR/espera';
import { tn } from '../i18n/pt-BR/notificacoes';
import type { Perfil } from '../permissoes';
import type {
  AlertaOperacional,
  Atendimento,
  BloqueioAgenda,
  Consulta,
  GrupoNotificacao,
  ItemEspera,
  Internacao,
  Lembrete,
  Prescricao,
  Leito,
  ListaNotificacoes,
  Lote,
  Medicamento,
  Medico,
  Notificacao,
  Paciente,
  PrioridadeAlerta,
  Setor,
  SolicitacaoLeito,
} from '../types';
import { GRUPOS_NOTIFICACAO } from '../types/notificacao';
import { calcularAlertas } from './alertas-operacionais';
import { bloqueioVigente, consultasAtingidas } from './bloqueios';
import { nomeExibicaoMedico } from './cadastros';
import { dataDoInstante, formatarDataHora, instanteNoFuso, somarDias } from './datas';
import { sugerirParaVaga, vagasLiberadas } from './espera';
import { nomeSetor } from './estrutura';
import { disponivelDe } from './fefo';
import { estaVencido } from './tempos';
import { dosesAtrasadas } from './prescricao-doses';

/** D42: quem recebe cada grupo (os perfis da matriz que cuidam daquilo). */
export const PERFIS_DO_GRUPO: Record<GrupoNotificacao, readonly Perfil[]> = {
  emergencia: ['enfermagem', 'medico'],
  leitos: ['nir', 'gestao'],
  pedidos_leito: ['nir'],
  estoque: ['farmacia'],
  agenda: ['recepcao'],
  aprazamento: ['enfermagem'],
};

export const gruposDosPerfis = (perfis: readonly Perfil[]): GrupoNotificacao[] =>
  GRUPOS_NOTIFICACAO.filter((g) => perfis.some((p) => PERFIS_DO_GRUPO[g].includes(p)));

/** As coleções que cada grupo lê (os serviços leem só as dos grupos do usuário). */
export const COLECOES_DO_GRUPO = {
  emergencia: ['atendimentos', 'leitos', 'setores', 'pacientes', 'solicitacoes'],
  leitos: ['atendimentos', 'leitos', 'setores', 'pacientes', 'solicitacoes'],
  pedidos_leito: ['solicitacoes', 'setores'],
  estoque: ['medicamentos', 'lotes'],
  agenda: ['bloqueios', 'consultas', 'medicos', 'espera', 'lembretes'],
  aprazamento: ['prescricoes', 'internacoes', 'leitos'],
} as const satisfies Record<GrupoNotificacao, readonly string[]>;

export interface DadosNotificacoes {
  leitos?: readonly Leito[];
  atendimentos?: readonly Atendimento[];
  solicitacoes?: readonly SolicitacaoLeito[];
  setores?: readonly Setor[];
  pacientes?: ReadonlyMap<string, Paciente>;
  medicamentos?: readonly Medicamento[];
  lotes?: readonly Lote[];
  bloqueios?: readonly BloqueioAgenda[];
  /**
   * As consultas agendadas que ainda não terminaram (as que um bloqueio pode atingir) e, da
   * Fase 44, as canceladas ainda no futuro (horários liberados).
   */
  consultas?: readonly Consulta[];
  medicos?: readonly Medico[];
  /** Fase 44: os pedidos da lista de espera que ainda não saíram. */
  espera?: readonly ItemEspera[];
  /** Fase 46 (BL-15.4): os lembretes que não foram entregues (viram "ligar para o paciente"). */
  lembretes?: readonly Lembrete[];
  /** Fase 48 (A12): as prescrições ativas e as internações (o leito de cada uma). */
  prescricoes?: readonly Prescricao[];
  internacoes?: readonly Internacao[];
}

const PESO: Record<PrioridadeAlerta, number> = { alta: 0, media: 1, baixa: 2 };
const EMERGENCIA = ['vermelho', 'sinais', 'prazo', 'triagem'];

/** O alerta do Painel vira notificação: o grupo pelo tipo, o link pela referência. */
function deAlerta(a: AlertaOperacional): Notificacao {
  const tipo = a.id.split('-')[0];
  const link =
    a.referencia.tipo === 'atendimento'
      ? `/emergencia/${a.referencia.id}`
      : a.referencia.tipo === 'leito'
        ? `/leitos/${a.referencia.id}`
        : `/leitos?setor=${a.referencia.id}`;
  return {
    chave: `alerta-${a.id}`,
    grupo: EMERGENCIA.includes(tipo) ? 'emergencia' : 'leitos',
    prioridade: a.prioridade,
    // Os sinais vêm sem dizer quais (dado clínico): o detalhe do atendimento mostra.
    titulo: tipo === 'sinais' ? tn.avisos.sinais : a.titulo,
    local: a.local,
    desde: a.desde,
    link,
    obrigatoria: a.prioridade === 'alta',
  };
}

const nomeMedicamento = (m: Pick<Medicamento, 'nome' | 'concentracao'>) =>
  `${m.nome} ${m.concentracao}`;

export function gerarNotificacoes(
  d: DadosNotificacoes,
  grupos: readonly GrupoNotificacao[],
  momento: Date,
): Notificacao[] {
  const quer = new Set(grupos);
  const lista: Notificacao[] = [];
  const hoje = dataDoInstante(momento);
  const setores = d.setores?.length ? d.setores : SETORES_PADRAO;

  if (quer.has('emergencia') || quer.has('leitos')) {
    const alertas = calcularAlertas(
      {
        leitos: d.leitos ?? [],
        atendimentos: d.atendimentos ?? [],
        solicitacoes: d.solicitacoes ?? [],
        pacientes: d.pacientes ?? new Map(),
        setores,
      },
      momento,
    );
    for (const a of alertas) {
      const n = deAlerta(a);
      if (quer.has(n.grupo)) lista.push(n);
    }
  }

  if (quer.has('pedidos_leito')) {
    for (const s of d.solicitacoes ?? []) {
      if (s.status !== 'pendente' || s.arquivado) continue;
      lista.push({
        chave: `pedido-${s.id}`,
        grupo: 'pedidos_leito',
        prioridade: s.prioridade === 'vermelho' ? 'alta' : 'media',
        titulo: tn.avisos.pedidoLeito(nomeSetor(setores, s.setorDesejado)),
        local: tn.avisos.prioridade(s.prioridade),
        desde: s.criadoEm,
        link: '/leitos',
        obrigatoria: s.prioridade === 'vermelho',
      });
    }
  }

  if (quer.has('estoque')) {
    const porMed = new Map<string, Lote[]>();
    for (const l of d.lotes ?? []) {
      const grupo = porMed.get(l.medicamentoId) ?? [];
      grupo.push(l);
      porMed.set(l.medicamentoId, grupo);
    }
    const meds = new Map((d.medicamentos ?? []).map((m) => [m.id, m]));
    for (const m of d.medicamentos ?? []) {
      if (!m.ativo) continue;
      const lotes = porMed.get(m.id) ?? [];
      const disponivel = disponivelDe(lotes, hoje);
      if (disponivel > m.estoqueMinimo) continue;
      const zerado = disponivel === 0;
      const desde = [m.atualizadoEm, ...lotes.map((l) => l.atualizadoEm)].sort().at(-1)!;
      lista.push({
        chave: `estoque-${m.id}-${zerado ? 'zerado' : 'baixo'}`,
        grupo: 'estoque',
        prioridade: zerado ? 'alta' : 'media',
        titulo: (zerado ? tn.avisos.estoqueZerado : tn.avisos.estoqueBaixo)(nomeMedicamento(m)),
        local: tn.avisos.disponivel(disponivel, m.estoqueMinimo),
        desde,
        link: `/farmacia/medicamentos/${m.id}`,
        obrigatoria: zerado,
      });
    }
    for (const l of d.lotes ?? []) {
      if (l.quantidadeAtual <= 0 || !estaVencido(l.validade, hoje)) continue;
      const m = meds.get(l.medicamentoId);
      if (!m) continue;
      lista.push({
        chave: `vencido-${l.id}`,
        grupo: 'estoque',
        prioridade: 'media',
        titulo: tn.avisos.loteVencido(l.numero, nomeMedicamento(m)),
        local: tn.avisos.saldo(l.quantidadeAtual),
        desde: instanteNoFuso(somarDias(l.validade, 1), '00:00').toISOString(),
        link: '/farmacia/vencimentos',
        obrigatoria: false,
      });
    }
  }

  if (quer.has('agenda')) {
    const medicos = new Map((d.medicos ?? []).map((m) => [m.id, m]));
    for (const b of d.bloqueios ?? []) {
      if (!bloqueioVigente(b, momento)) continue;
      const n = consultasAtingidas(d.consultas ?? [], b, momento).length;
      if (n === 0) continue;
      const medico = b.medicoId ? medicos.get(b.medicoId) : undefined;
      lista.push({
        chave: `bloqueio-${b.id}`,
        grupo: 'agenda',
        prioridade: 'media',
        titulo: tn.avisos.consultasBloqueio(n),
        local: b.medicoId ? (medico ? nomeExibicaoMedico(medico) : '—') : tn.avisos.hospitalTodo,
        desde: b.criadoEm,
        link: `/consultas/bloqueios?bloqueio=${b.id}`,
        obrigatoria: false,
      });
    }

    // Fase 44 (BL-12.3): horário liberado com alguém compatível na lista de espera.
    const espera = (d.espera ?? []).filter((i) => !i.saida);
    if (espera.length > 0) {
      const vagas = vagasLiberadas(d.consultas ?? [], momento, {
        bloqueios: d.bloqueios ?? [],
        ativos: new Set((d.medicos ?? []).filter((m) => m.ativo).map((m) => m.id)),
        disponibilidades: new Map((d.medicos ?? []).map((m) => [m.id, m.disponibilidade])),
      });
      for (const v of vagas) {
        const sugestoes = sugerirParaVaga(espera, v, momento);
        if (sugestoes.length === 0) continue;
        const medico = medicos.get(v.medicoId);
        lista.push({
          chave: `vaga-${v.medicoId}-${v.inicio}`,
          grupo: 'agenda',
          // Média, como as outras da agenda (alta é só o que não pode esperar, e chega sempre).
          prioridade: 'media',
          titulo: tle.avisoVaga(sugestoes.length),
          local: `${medico ? nomeExibicaoMedico(medico) : '—'}, ${formatarDataHora(v.inicio)}`,
          desde: v.em,
          link: `/consultas/espera?vaga=${v.consultaId}`,
          obrigatoria: false,
        });
      }
    }
  }

  if (quer.has('agenda')) {
    // Fase 46 (BL-15.4): lembrete não entregue de uma consulta ainda por vir vira tarefa de ligar.
    // Sem o nome do paciente (só o médico e a hora); a consulta tem o telefone.
    const porId = new Map((d.consultas ?? []).map((c) => [c.id, c]));
    const medicos = new Map((d.medicos ?? []).map((m) => [m.id, m]));
    for (const l of d.lembretes ?? []) {
      if (l.situacao !== 'falhou') continue;
      const c = porId.get(l.consultaId);
      if (!c || c.status !== 'agendada' || c.inicio !== l.inicioConsulta) continue;
      if (new Date(c.inicio).getTime() <= momento.getTime()) continue;
      const medico = medicos.get(c.medicoId);
      lista.push({
        chave: `lembrete-${l.id}`,
        grupo: 'agenda',
        prioridade: 'media',
        titulo: tlb.avisoFalha,
        local: `${medico ? nomeExibicaoMedico(medico) : '—'}, ${formatarDataHora(c.inicio)}`,
        desde: l.situacaoEm ?? l.atualizadoEm,
        link: `/consultas/${c.id}`,
        obrigatoria: false,
      });
    }
  }

  if (quer.has('aprazamento')) {
    // Fase 48 (BL-21.3, A12): dose pendente há mais de 1 h. Sem o nome do paciente nem o
    // medicamento (37.1.2): o leito e o horário; o plano de cuidados mostra o resto.
    const leitos = new Map((d.leitos ?? []).map((l) => [l.id, l]));
    const internacoes = new Map((d.internacoes ?? []).map((i) => [i.id, i]));
    for (const a of dosesAtrasadas(d.prescricoes ?? [], momento)) {
      const int = internacoes.get(a.prescricao.internacaoId);
      if (int?.status !== 'ativa') continue;
      lista.push({
        chave: `dose-${a.prescricao.id}-${a.item.id}-${a.horario}`,
        grupo: 'aprazamento',
        prioridade: 'media',
        titulo: tn.avisos.doseAtrasada(a.atrasoMin),
        local: `${leitos.get(int.leitoId)?.codigo ?? '—'}, ${formatarDataHora(a.horario)}`,
        desde: a.horario,
        link: '/leitos/aprazamento',
        obrigatoria: false,
      });
    }
  }

  return lista.sort(
    (a, b) => PESO[a.prioridade] - PESO[b.prioridade] || b.desde.localeCompare(a.desde),
  );
}

/**
 * A lista de um usuário (BL-44.2, BL-44.4): só os grupos do perfil, menos os desligados (as
 * obrigatórias chegam sempre), com "lida" pela chave.
 */
export function notificacoesDoUsuario(
  todas: readonly Notificacao[],
  opcoes: {
    grupos: readonly GrupoNotificacao[];
    desligados: readonly GrupoNotificacao[];
    lidas: ReadonlySet<string>;
  },
): ListaNotificacoes {
  const grupos = new Set(opcoes.grupos);
  const desligados = new Set(opcoes.desligados);
  const itens = todas
    .filter((n) => grupos.has(n.grupo) && (n.obrigatoria || !desligados.has(n.grupo)))
    .map((n) => ({ ...n, lida: opcoes.lidas.has(n.chave) }));
  return { itens, naoLidas: itens.filter((n) => !n.lida).length };
}
