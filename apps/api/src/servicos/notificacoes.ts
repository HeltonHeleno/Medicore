/**
 * Fase 37 (BL-44, D42) — Notificações do sino no servidor. Calculadas na hora, a partir das mesmas
 * coleções e da mesma função do navegador (`@medicore/dominio/utils/notificacoes`), lendo só o que
 * os grupos do perfil precisam. O banco guarda só quem leu cada uma e o que cada um desligou.
 */
import type { Perfil } from '@medicore/dominio/permissoes';
import type {
  EntradaLidas,
  GrupoNotificacao,
  ListaNotificacoes,
  Notificacao,
  Paciente,
  PreferenciasNotificacao,
} from '@medicore/dominio/types';
import {
  COLECOES_DO_GRUPO,
  gerarNotificacoes,
  gruposDosPerfis,
  notificacoesDoUsuario,
  type DadosNotificacoes,
} from '@medicore/dominio/utils/notificacoes';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, eq, gte, inArray, lt, notInArray, sql } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import {
  consultas,
  lembretes,
  notificacoesLidas,
  prescricoes,
  notificacoesPreferencias,
} from '../banco/esquema';
import {
  repoAtendimentos,
  repoBloqueios,
  repoConsultas,
  repoEspera,
  repoInternacoes,
  repoLembretes,
  repoLeitos,
  repoLotes,
  repoMedicamentos,
  repoMedicos,
  repoPacientes,
  repoPrescricoes,
  repoSetores,
  repoSolicitacoes,
} from './operacoes/repos';
import { ler } from './operacoes/unidade';

/** Guarda das leituras (37.0.2): 90 dias. */
export const GUARDA_LIDAS_DIAS = 90;

export interface UsuarioNotificado {
  id: string;
  perfis: readonly Perfil[];
}

/** As notificações de agora dos grupos pedidos (roda numa leitura do banco). */
function notificacoesDeAgora(grupos: readonly GrupoNotificacao[]): Notificacao[] {
  const momento = agora();
  const precisa = new Set(grupos.flatMap((g) => COLECOES_DO_GRUPO[g]));
  const d: DadosNotificacoes = {};
  if (precisa.has('setores')) d.setores = repoSetores.todos();
  if (precisa.has('leitos')) d.leitos = repoLeitos.todos();
  if (precisa.has('solicitacoes')) d.solicitacoes = repoSolicitacoes.todos();
  if (precisa.has('atendimentos')) d.atendimentos = repoAtendimentos.todos();
  if (precisa.has('pacientes')) {
    // Só os pacientes dos atendimentos abertos (a idade entra nos limites dos sinais, A12).
    const ids = new Set(
      (d.atendimentos ?? [])
        .filter((a) => a.status !== 'encerrado' && a.pacienteId)
        .map((a) => a.pacienteId!),
    );
    const mapa = new Map<string, Paciente>();
    for (const id of ids) {
      const p = repoPacientes.obter(id);
      if (p) mapa.set(id, p);
    }
    d.pacientes = mapa;
  }
  if (precisa.has('medicamentos')) d.medicamentos = repoMedicamentos.todos();
  if (precisa.has('lotes')) d.lotes = repoLotes.todos();
  if (precisa.has('bloqueios')) d.bloqueios = repoBloqueios.todos();
  if (precisa.has('medicos')) d.medicos = repoMedicos.todos();
  if (precisa.has('espera')) d.espera = repoEspera.todos().filter((i) => !i.saida);
  if (precisa.has('lembretes')) {
    // Fase 46 (BL-15.4): só os não entregues (viram "ligar para o paciente").
    d.lembretes = repoLembretes.onde(
      'notificacoes:lembretes:falhou',
      () => eq(lembretes.situacao, 'falhou'),
      (l) => l.situacao === 'falhou',
    );
  }
  if (precisa.has('consultas')) {
    // As agendadas que ainda podem estar por acontecer (uma consulta dura até 2 h) e, da Fase 44,
    // as canceladas (horários liberados para a lista de espera).
    const desde = new Date(momento.getTime() - 86_400_000).toISOString();
    d.consultas = repoConsultas.onde(
      `notificacoes:agenda:${desde.slice(0, 13)}`,
      () =>
        and(inArray(consultas.status, ['agendada', 'cancelada']), gte(consultas.inicio, desde))!,
      (c) => (c.status === 'agendada' || c.status === 'cancelada') && c.inicio >= desde,
    );
  }
  if (precisa.has('prescricoes')) {
    // Fase 48 (A12): só as prescrições ativas (as doses atrasadas da enfermagem).
    d.prescricoes = repoPrescricoes.onde(
      'notificacoes:prescricoes:ativas',
      () => eq(prescricoes.situacao, 'ativa'),
      (p) => p.situacao === 'ativa',
    );
  }
  if (precisa.has('internacoes')) d.internacoes = repoInternacoes.todos();
  return gerarNotificacoes(d, grupos, momento);
}

async function lerPreferencias(banco: Banco, usuarioId: string): Promise<PreferenciasNotificacao> {
  const [linha] = await banco
    .select({ desligados: notificacoesPreferencias.desligados })
    .from(notificacoesPreferencias)
    .where(eq(notificacoesPreferencias.usuarioId, usuarioId));
  return { desligados: (linha?.desligados ?? []) as GrupoNotificacao[] };
}

async function lerLidas(banco: Banco, usuarioId: string): Promise<Set<string>> {
  const linhas = await banco
    .select({ chave: notificacoesLidas.chave })
    .from(notificacoesLidas)
    .where(eq(notificacoesLidas.usuarioId, usuarioId));
  return new Set(linhas.map((l) => l.chave));
}

/** BL-44.2: a lista do usuário, com as não lidas. */
export async function listarNotificacoes(
  banco: Banco,
  u: UsuarioNotificado,
): Promise<ListaNotificacoes> {
  const grupos = gruposDosPerfis(u.perfis);
  if (grupos.length === 0) return { itens: [], naoLidas: 0 };
  const [preferencias, lidas, todas] = await Promise.all([
    lerPreferencias(banco, u.id),
    lerLidas(banco, u.id),
    ler(banco, () => notificacoesDeAgora(grupos)),
  ]);
  return notificacoesDoUsuario(todas, { grupos, desligados: preferencias.desligados, lidas });
}

/**
 * BL-44.3: marca como lidas (as chaves pedidas que o usuário vê agora, ou todas). As leituras de
 * situações que já se resolveram saem: se a situação voltar, volta como não lida.
 */
export async function marcarLidas(
  banco: Banco,
  u: UsuarioNotificado,
  entrada: EntradaLidas,
): Promise<ListaNotificacoes> {
  const atual = await listarNotificacoes(banco, u);
  const visiveis = atual.itens.map((n) => n.chave);
  const pedidas =
    'todas' in entrada ? visiveis : entrada.chaves.filter((c) => visiveis.includes(c));
  await banco.transaction(async (tx) => {
    await tx
      .delete(notificacoesLidas)
      .where(
        and(
          eq(notificacoesLidas.usuarioId, u.id),
          visiveis.length ? notInArray(notificacoesLidas.chave, visiveis) : sql`true`,
        ),
      );
    if (pedidas.length) {
      await tx
        .insert(notificacoesLidas)
        .values(pedidas.map((chave) => ({ usuarioId: u.id, chave })))
        .onConflictDoNothing();
    }
  });
  const lidas = new Set([...atual.itens.filter((n) => n.lida).map((n) => n.chave), ...pedidas]);
  const itens = atual.itens.map((n) => ({ ...n, lida: lidas.has(n.chave) }));
  return { itens, naoLidas: itens.filter((n) => !n.lida).length };
}

export const obterPreferencias = (banco: Banco, u: UsuarioNotificado) =>
  lerPreferencias(banco, u.id);

/** BL-44.4: salva os grupos desligados (só os do perfil fazem sentido; os outros são ignorados). */
export async function salvarPreferencias(
  banco: Banco,
  u: UsuarioNotificado,
  p: PreferenciasNotificacao,
): Promise<PreferenciasNotificacao> {
  const grupos = gruposDosPerfis(u.perfis);
  const desligados = p.desligados.filter((g) => grupos.includes(g));
  await banco
    .insert(notificacoesPreferencias)
    .values({ usuarioId: u.id, desligados })
    .onConflictDoUpdate({
      target: notificacoesPreferencias.usuarioId,
      set: { desligados, atualizadoEm: agora().toISOString() },
    });
  return { desligados };
}

/** Rotina do dia (37.0.2): as leituras com mais de 90 dias saem. */
export async function limparLidasAntigas(banco: Banco): Promise<{ removidas: number }> {
  const limite = new Date(agora().getTime() - GUARDA_LIDAS_DIAS * 86_400_000).toISOString();
  const r = await banco
    .delete(notificacoesLidas)
    .where(lt(notificacoesLidas.lidaEm, limite))
    .returning({ chave: notificacoesLidas.chave });
  return { removidas: r.length };
}
