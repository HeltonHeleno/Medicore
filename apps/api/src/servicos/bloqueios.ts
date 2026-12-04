/**
 * Fase 31 (D36, BL-10.2–10.4) — Bloqueios de agenda no servidor. Mesmas regras de
 * `apps/web/src/services/bloqueios.ts`: nada é cancelado (R-AG2); "atingida" é calculado na hora,
 * então encurtar ou desfazer um bloqueio devolve as consultas ao normal sem nenhum passo a mais.
 *
 * Um agendamento que acontece ao mesmo tempo que o bloqueio não é travado por ele: se passar,
 * aparece como atingido e vai para "Consultas a reagendar", como qualquer outro.
 */
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { DadosBloqueio } from '@medicore/dominio/schemas/bloqueio';
import type {
  BloqueioAgenda,
  BloqueioDetalhado,
  ConsultaDetalhada,
  FiltrosBloqueios,
  Medico,
  ResultadoBloqueio,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { bloqueioVigente, periodoDoBloqueio } from '@medicore/dominio/utils/bloqueios';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { nomeExibicaoMedico } from '@medicore/dominio/utils/cadastros';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, asc, eq, gt, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { bloqueiosAgenda, consultas, medicos } from '../banco/esquema';
import { registrarAtividade } from './atividades';
import { buscarDetalhadas, deBloqueio } from './consultas';
import {
  atualizarRegistro,
  conferirVersao,
  emTransacao,
  type Executor,
  inserirRegistro,
  lerOuFalhar,
  lerUm,
  momento,
} from './comum';

type Periodo = Pick<BloqueioAgenda, 'medicoId' | 'inicio' | 'fim'>;

/**
 * BL-10.3: consultas agendadas, ainda por acontecer, que cruzam o período e são do médico (ou
 * de qualquer médico, no bloqueio do hospital todo). É o `atingidaPor` do domínio em SQL.
 */
const atingidasPor = (b: Periodo): SQL =>
  and(
    eq(consultas.status, 'agendada'),
    gt(consultas.fim, momento()),
    sql`${consultas.inicio} < ${b.fim}`,
    sql`${consultas.fim} > ${b.inicio}`,
    b.medicoId ? eq(consultas.medicoId, b.medicoId) : undefined,
  )!;

async function contarAtingidas(tx: Executor, b: Periodo): Promise<number> {
  const [linha] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(consultas)
    .where(atingidasPor(b));
  return linha?.n ?? 0;
}

async function nomeDoMedico(tx: Executor, medicoId: string | null): Promise<string> {
  if (medicoId === null) return tbl.hospitalTodo;
  const m = await lerUm<Medico>(tx, medicos, medicoId);
  return m ? nomeExibicaoMedico(m) : '—';
}

async function detalhar(tx: Executor, b: BloqueioAgenda): Promise<BloqueioDetalhado> {
  return {
    ...b,
    ...(b.medicoId ? { medicoNome: await nomeDoMedico(tx, b.medicoId) } : {}),
    consultasAtingidas: await contarAtingidas(tx, b),
  };
}

async function obterOuFalhar(tx: Executor, id: string, bloquear = false) {
  const b = await lerOuFalhar<BloqueioAgenda>(
    tx,
    bloqueiosAgenda,
    id,
    t.erros.bloqueioNaoEncontrado,
    { bloquear },
  );
  return { ...b, medicoId: b.medicoId ?? null };
}

/** Período, médico existente e ativo, e fim depois de agora (E-01). */
async function conferir(tx: Executor, dados: DadosBloqueio) {
  const periodo = periodoDoBloqueio(dados);
  if (!bloqueioVigente(periodo, agora())) {
    throw new ErroValidacao({ [dados.horaAte ? 'horaAte' : 'ate']: t.validacao.bloqueioNoPassado });
  }
  if (dados.medicoId !== null) {
    const m = await lerUm<Medico>(tx, medicos, dados.medicoId, { bloquear: 'compartilhado' });
    if (!m) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
    if (!m.ativo) {
      throw new ErroConflito('medico_inativo', t.erros.medicoInativo, { campo: 'medicoId' });
    }
  }
  return periodo;
}

const camposDe = (dados: DadosBloqueio) => ({
  medicoId: dados.medicoId,
  motivo: dados.motivo,
  observacao: dados.observacao ?? null,
});

// ───────────────────────── leitura ─────────────────────────

/** Bloqueios em ordem de início; por padrão, só os que ainda não terminaram. */
export async function listarBloqueios(
  banco: Executor,
  filtros: FiltrosBloqueios = {},
): Promise<BloqueioDetalhado[]> {
  const linhas = await banco
    .select()
    .from(bloqueiosAgenda)
    .where(
      and(
        filtros.vigentes === false ? undefined : gt(bloqueiosAgenda.fim, momento()),
        filtros.medicoId
          ? or(isNull(bloqueiosAgenda.medicoId), eq(bloqueiosAgenda.medicoId, filtros.medicoId))
          : undefined,
      ),
    )
    .orderBy(asc(bloqueiosAgenda.inicio), asc(bloqueiosAgenda.id));
  const lista: BloqueioDetalhado[] = [];
  for (const l of linhas) lista.push(await detalhar(banco, deBloqueio(l)));
  return lista;
}

export async function obterBloqueio(banco: Executor, id: string): Promise<BloqueioDetalhado> {
  return detalhar(banco, await obterOuFalhar(banco, id));
}

/** BL-10.2 passo 1: quantas consultas o bloqueio atingiria, antes de confirmar. */
export const previaBloqueio = (banco: Banco, dados: DadosBloqueio): Promise<number> =>
  emTransacao(banco, async (tx) =>
    contarAtingidas(tx, { medicoId: dados.medicoId, ...(await conferir(tx, dados)) }),
  );

/** BL-10.3: consultas a reagendar (de todos os bloqueios, ou de um só). */
export async function listarConsultasAtingidas(
  banco: Executor,
  filtros: { bloqueioId?: string; medicoId?: string } = {},
): Promise<ConsultaDetalhada[]> {
  if (filtros.bloqueioId) await obterOuFalhar(banco, filtros.bloqueioId);
  const b = bloqueiosAgenda;
  const algumBloqueio = sql`exists (
    select 1 from ${b}
     where (${b.medicoId} is null or ${b.medicoId} = ${consultas.medicoId})
       and ${b.inicio} < ${consultas.fim} and ${b.fim} > ${consultas.inicio}
       ${filtros.bloqueioId ? sql`and ${b.id} = ${filtros.bloqueioId}` : sql``})`;
  return buscarDetalhadas(
    banco,
    and(
      eq(consultas.status, 'agendada'),
      gt(consultas.fim, momento()),
      algumBloqueio,
      filtros.medicoId ? eq(consultas.medicoId, filtros.medicoId) : undefined,
    ),
  );
}

// ───────────────────────── escrita ─────────────────────────

/** BL-10.2: grava o bloqueio; nada é cancelado (R-AG2). */
export function bloquearAgenda(banco: Banco, dados: DadosBloqueio): Promise<ResultadoBloqueio> {
  return emTransacao(banco, async (tx) => {
    const periodo = await conferir(tx, dados);
    const agoraIso = momento();
    const bloqueio = deBloqueio(
      await inserirRegistro<Record<string, unknown>>(tx, bloqueiosAgenda, {
        id: gerarId(),
        criadoEm: agoraIso,
        atualizadoEm: agoraIso,
        versao: 1,
        ...camposDe(dados),
        ...periodo,
        ...autoria(),
      }),
    );
    const atingidas = await contarAtingidas(tx, bloqueio);
    await registrarAtividade(
      tx,
      'agenda_bloqueada',
      tbl.atividades.agendaBloqueada(
        await nomeDoMedico(tx, bloqueio.medicoId),
        descreverPeriodo(bloqueio),
        atingidas,
      ),
      bloqueio.id,
    );
    return { bloqueio, consultasAtingidas: atingidas };
  });
}

/** BL-10.4: encurtar (ou corrigir). As consultas que saem do período voltam ao normal. */
export function editarBloqueio(
  banco: Banco,
  id: string,
  dados: DadosBloqueio,
  versao: number,
): Promise<ResultadoBloqueio> {
  return emTransacao(banco, async (tx) => {
    const atual = await obterOuFalhar(tx, id, true);
    conferirVersao(atual, versao);
    const periodo = await conferir(tx, dados);
    const bloqueio = deBloqueio(
      (await atualizarRegistro(tx, bloqueiosAgenda, atual, {
        ...camposDe(dados),
        ...periodo,
      })) as unknown as Record<string, unknown>,
    );
    return { bloqueio, consultasAtingidas: await contarAtingidas(tx, bloqueio) };
  });
}

/** BL-10.4: desfazer. O registro sai; a auditoria guarda a linha e a atividade guarda o motivo. */
export function excluirBloqueio(
  banco: Banco,
  id: string,
  versao: number,
  motivo?: string,
): Promise<void> {
  return emTransacao(banco, async (tx) => {
    const atual = await obterOuFalhar(tx, id, true);
    conferirVersao(atual, versao);
    await tx.delete(bloqueiosAgenda).where(eq(bloqueiosAgenda.id, id));
    await registrarAtividade(
      tx,
      'bloqueio_desfeito',
      tbl.atividades.bloqueioDesfeito(
        await nomeDoMedico(tx, atual.medicoId),
        descreverPeriodo(atual),
        motivo?.trim() || undefined,
      ),
      id,
    );
  });
}
