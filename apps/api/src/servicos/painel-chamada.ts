/**
 * Fase 50 (BL-31, D53) — Painel de chamada: os dados da TV (pela função do domínio) e as TVs
 * cadastradas (um token por TV, só o hash no banco).
 */
import { ErroNaoEncontrado, ErroSessao } from '@medicore/dominio/erros';
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import type { Atendimento } from '@medicore/dominio/types';
import type { DispositivoPainel, PainelChamada } from '@medicore/dominio/types/painel-chamada';
import { autoria } from '@medicore/dominio/utils/autor';
import { gerarId } from '@medicore/dominio/utils/id';
import { atendimentoDoPainel, painelChamada } from '@medicore/dominio/utils/painel-chamada';
import { agora } from '@medicore/dominio/utils/relogio';
import { JANELA_ESPERA_MEDIA_H } from '@medicore/dominio/config/limites';
import { and, asc, eq, gte, isNull, or } from 'drizzle-orm';
import { comAutor } from '../acesso/contexto';
import { novoToken, resumoToken } from '../acesso/segredos';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { atendimentos, paineisChamada } from '../banco/esquema';
import { emTransacao, momento } from './comum';

/** Só o que a TV mostra: número, sala, espera por cor (nada do paciente). */
export async function dadosDoPainel(banco: Banco): Promise<PainelChamada> {
  const agoraData = agora();
  const desde = new Date(agoraData.getTime() - JANELA_ESPERA_MEDIA_H * 3_600_000).toISOString();
  const linhas = await banco
    .select()
    .from(atendimentos)
    .where(
      or(eq(atendimentos.status, 'aguardando_atendimento'), gte(atendimentos.chegadaEm, desde)),
    );
  const lista = linhas
    .map((l) => deLinha<Atendimento>(atendimentos, l))
    .filter((a) => atendimentoDoPainel(a, agoraData));
  return painelChamada(lista, agoraData);
}

const paraDispositivo = (l: typeof paineisChamada.$inferSelect): DispositivoPainel => ({
  id: l.id,
  nome: l.nome,
  criadoEm: new Date(l.criadoEm).toISOString(),
  ...(l.criadoPor ? { criadoPor: l.criadoPor } : {}),
  ...(l.ativadoEm ? { ativadoEm: new Date(l.ativadoEm).toISOString() } : {}),
  ...(l.revogadoEm ? { revogadoEm: new Date(l.revogadoEm).toISOString() } : {}),
});

/** O painel ativo do token (ou `null`). */
export async function painelDoToken(
  banco: Banco,
  token: string | undefined,
): Promise<DispositivoPainel | null> {
  if (!token) return null;
  const [l] = await banco
    .select()
    .from(paineisChamada)
    .where(
      and(eq(paineisChamada.tokenHash, resumoToken(token)), isNull(paineisChamada.revogadoEm)),
    );
  return l ? paraDispositivo(l) : null;
}

/** A TV abriu o link: confere o token e anota quando (na auditoria, como "Painel de chamada"). */
export async function ligarPainel(banco: Banco, token: string): Promise<DispositivoPainel> {
  const p = await painelDoToken(banco, token);
  if (!p) throw new ErroSessao();
  return comAutor(`${tpc.titulo} (${p.nome})`, () =>
    emTransacao(banco, async (tx) => {
      const [l] = await tx
        .update(paineisChamada)
        .set({ ativadoEm: momento() })
        .where(eq(paineisChamada.id, p.id))
        .returning();
      return paraDispositivo(l!);
    }),
  );
}

export async function listarPaineis(banco: Banco): Promise<DispositivoPainel[]> {
  const linhas = await banco.select().from(paineisChamada).orderBy(asc(paineisChamada.criadoEm));
  return linhas.map(paraDispositivo);
}

/** O token volta só aqui. */
export function criarPainel(
  banco: Banco,
  nome: string,
): Promise<{ painel: DispositivoPainel; token: string }> {
  const token = novoToken();
  return emTransacao(banco, async (tx) => {
    const [l] = await tx
      .insert(paineisChamada)
      .values({
        id: gerarId(),
        nome: nome.trim(),
        tokenHash: resumoToken(token),
        criadoEm: momento(),
        criadoPor: autoria().autor,
      })
      .returning();
    return { painel: paraDispositivo(l!), token };
  });
}

export function revogarPainel(banco: Banco, id: string): Promise<DispositivoPainel> {
  return emTransacao(banco, async (tx) => {
    const [l] = await tx
      .update(paineisChamada)
      .set({ revogadoEm: momento() })
      .where(and(eq(paineisChamada.id, id), isNull(paineisChamada.revogadoEm)))
      .returning();
    if (l) return paraDispositivo(l);
    const [existe] = await tx.select().from(paineisChamada).where(eq(paineisChamada.id, id));
    if (!existe) throw new ErroNaoEncontrado(tpc.naoEncontrado);
    return paraDispositivo(existe);
  });
}
