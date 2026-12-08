/**
 * Fase 38 (BL-50, D43, R-CF1, R-CF2) — Parâmetros do sistema no servidor.
 *
 * O banco guarda só os mudados; o registro do domínio (`config/parametros.ts`) guarda os valores em
 * vigor neste processo, e as regras leem dele na hora de cada operação. O cache é curto (30 s), para
 * outra instância da API ver a mudança logo; quem grava recarrega na hora.
 */
import {
  CHAVES_PARAMETRO,
  conferirParametros,
  ehChaveParametro,
  PARAMETROS,
  registrarParametros,
  valoresEmVigor,
  type ChaveParametro,
  type ValoresParametros,
} from '@medicore/dominio/config/parametros';
import { ErroConcorrencia, ErroValidacao } from '@medicore/dominio/erros';
import { mensagemDaFalha } from '@medicore/dominio/i18n/pt-BR/configuracoes';
import type {
  AlteracaoParametros,
  MudancaParametro,
  ParametrosEmVigor,
} from '@medicore/dominio/types';
import { agora } from '@medicore/dominio/utils/relogio';
import { randomUUID } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { parametros, parametrosHistorico } from '../banco/esquema';

/** 38.2.1: o cache curto (relógio do processo: o `Date` dos testes pode estar parado). */
export const CACHE_PARAMETROS_MS = 30_000;
/** O histórico mostra as últimas mudanças (cada uma é rara; 200 cobre anos). */
export const HISTORICO_MAX = 200;

let carregadoEm = Number.NEGATIVE_INFINITY;
let atualizadoEm: string | null = null;

/** Lê o banco e troca os valores em vigor deste processo. */
export async function recarregarParametros(banco: Banco): Promise<void> {
  const linhas = await banco
    .select({ id: parametros.id, valor: parametros.valor, em: parametros.atualizadoEm })
    .from(parametros);
  registrarParametros(Object.fromEntries(linhas.map((l) => [l.id, l.valor])));
  const ultimo = Math.max(...linhas.map((l) => new Date(l.em).getTime()));
  atualizadoEm = linhas.length ? new Date(ultimo).toISOString() : null;
  carregadoEm = performance.now();
}

/**
 * Garante os valores em vigor (a cada requisição; só vai ao banco a cada 30 s). Se o banco falhar,
 * mantém os últimos valores: um parâmetro não pode derrubar a requisição.
 */
export async function garantirParametros(
  banco: Banco,
  aoFalhar?: (erro: unknown) => void,
): Promise<void> {
  if (performance.now() - carregadoEm < CACHE_PARAMETROS_MS) return;
  try {
    await recarregarParametros(banco);
  } catch (e) {
    carregadoEm = performance.now(); // tenta de novo daqui a 30 s, não a cada requisição
    aoFalhar?.(e);
  }
}

/** Testes e reinício da demonstração: volta ao padrão e força a próxima leitura do banco. */
export function esquecerParametros(): void {
  registrarParametros({});
  carregadoEm = Number.NEGATIVE_INFINITY;
  atualizadoEm = null;
}

/** BL-50.1: os valores em vigor de todas as chaves. */
export async function obterParametros(banco: Banco): Promise<ParametrosEmVigor> {
  await garantirParametros(banco);
  return { valores: valoresEmVigor(), atualizadoEm };
}

export interface AutorMudanca {
  id: string;
  nome: string;
}

/**
 * BL-50.2: grava as mudanças numa transação. Cada mudança traz o valor que a tela mostrava (`de`);
 * se o valor atual for outro (alguém mudou no meio tempo), recusa com 412 (R-G1). R-CF1: faixa,
 * inteiro e ordem dos tempos-alvo, conferidos sobre os valores atuais do banco.
 */
export async function alterarParametros(
  banco: Banco,
  autor: AutorMudanca,
  entrada: AlteracaoParametros,
): Promise<ParametrosEmVigor> {
  await banco.transaction(async (tx) => {
    // Trava a tabela contra outra gravação de parâmetros (são poucas linhas e raras mudanças).
    await tx.execute(sql`lock table ${parametros} in share row exclusive mode`);
    const linhas = await tx.select({ id: parametros.id, valor: parametros.valor }).from(parametros);
    const doBanco = new Map(linhas.map((l) => [l.id, l.valor]));
    const atuais = Object.fromEntries(
      CHAVES_PARAMETRO.map((c) => [c, doBanco.get(c) ?? PARAMETROS[c].padrao]),
    ) as Record<ChaveParametro, number>;

    const novos: ValoresParametros = {};
    for (const m of entrada.mudancas) {
      if (!ehChaveParametro(m.chave)) continue; // o contrato já recusa
      if (atuais[m.chave] !== m.de) throw new ErroConcorrencia();
      if (m.para !== m.de) novos[m.chave] = m.para;
    }
    const falhas = conferirParametros(novos, atuais);
    const campos = Object.entries(falhas).map(([c, f]) => [
      c,
      mensagemDaFalha(c as ChaveParametro, f),
    ]);
    if (campos.length) throw new ErroValidacao(Object.fromEntries(campos));

    const momento = agora().toISOString();
    for (const [chave, para] of Object.entries(novos) as [ChaveParametro, number][]) {
      await tx
        .insert(parametros)
        .values({ id: chave, valor: para, atualizadoEm: momento, atualizadoPor: autor.id })
        .onConflictDoUpdate({
          target: parametros.id,
          set: { valor: para, atualizadoEm: momento, atualizadoPor: autor.id },
        });
      await tx.insert(parametrosHistorico).values({
        id: randomUUID(),
        chave,
        de: atuais[chave],
        para,
        em: momento,
        usuarioId: autor.id,
        usuarioNome: autor.nome,
      });
    }
  });
  // R-CF2: vale a partir da próxima operação deste processo (as outras instâncias, em até 30 s).
  await recarregarParametros(banco);
  return { valores: valoresEmVigor(), atualizadoEm };
}

/** BL-50.3: as últimas mudanças (de uma chave, ou de todas), a mais recente primeiro. */
export async function historicoParametros(
  banco: Banco,
  chave?: string,
): Promise<{ itens: MudancaParametro[] }> {
  const q = banco
    .select({
      id: parametrosHistorico.id,
      chave: parametrosHistorico.chave,
      de: parametrosHistorico.de,
      para: parametrosHistorico.para,
      em: parametrosHistorico.em,
      usuarioNome: parametrosHistorico.usuarioNome,
    })
    .from(parametrosHistorico)
    .$dynamic();
  const filtrada = chave ? q.where(eq(parametrosHistorico.chave, chave)) : q;
  const itens = await filtrada
    .orderBy(desc(parametrosHistorico.em), desc(parametrosHistorico.id))
    .limit(HISTORICO_MAX);
  return { itens: itens.map((i) => ({ ...i, em: new Date(i.em).toISOString() })) };
}
