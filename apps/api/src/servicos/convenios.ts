/**
 * Fase 45 (BL-14, D48) — Convênios no servidor. Mesmas regras de
 * `apps/web/src/services/convenios.ts`, com as contas do domínio (`utils/convenios`, `utils/tuss`):
 *
 * - operadoras com o registro na ANS único (R-CV1) e planos sem nome repetido (R-CV2);
 * - os códigos de autorização e os procedimentos padrão conferidos na tabela TUSS em vigor;
 * - o convênio do paciente (R-CV3), conferido nos cadastros (`conferirConvenioPaciente`).
 */
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { DadosOperadora, DadosPadroes, DadosPlano } from '@medicore/dominio/schemas/convenio';
import type {
  Convenio,
  Operadora,
  OperadoraDetalhada,
  PadroesProcedimento,
} from '@medicore/dominio/types';
import { TIPOS_CONSULTA } from '@medicore/dominio/types';
import { normalizar } from '@medicore/dominio/utils/busca';
import { conferirConvenio, PADROES_INICIAIS } from '@medicore/dominio/utils/convenios';
import { gerarId } from '@medicore/dominio/utils/id';
import { tabelaTuss } from '@medicore/dominio/utils/tuss-registro';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { operadoras, pacientes, procedimentosPadrao } from '../banco/esquema';
import {
  atualizarRegistro,
  conferirVersao,
  emTransacao,
  type Executor,
  inserirRegistro,
  lerOuFalhar,
  momento,
  travar,
} from './comum';

const NAO_ENCONTRADA = () => tcv.conflitos.operadoraNaoEncontrada;

/** Os códigos que não estão na tabela em vigor. */
export const foraDaTabela = (codigos: readonly string[]): string[] =>
  codigos.filter((c) => !tabelaTuss().porCodigo.has(c));

async function contarPacientes(tx: Executor): Promise<Map<string, number>> {
  const linhas = await tx
    .select({
      id: sql<string>`${pacientes.convenio} ->> 'operadoraId'`,
      n: sql<number>`count(*)::int`,
    })
    .from(pacientes)
    .where(sql`${pacientes.convenio} ->> 'operadoraId' is not null`)
    .groupBy(sql`1`);
  return new Map(linhas.map((l) => [l.id, l.n]));
}

/** BL-14.1: as operadoras, ativas primeiro, por nome. */
export async function listarOperadoras(banco: Executor): Promise<OperadoraDetalhada[]> {
  const [lista, contagem] = await Promise.all([
    banco.select().from(operadoras).orderBy(asc(operadoras.nome)),
    contarPacientes(banco),
  ]);
  return lista
    .map((o) => ({ ...(o as unknown as Operadora), pacientes: contagem.get(o.id) ?? 0 }))
    .sort((a, b) => Number(b.ativa) - Number(a.ativa));
}

/** Para as regras (convênio do paciente, autorização): todas, como estão. */
export const todasAsOperadoras = async (tx: Executor): Promise<Operadora[]> =>
  (await tx.select().from(operadoras)) as unknown as Operadora[];

async function detalhar(tx: Executor, o: Operadora): Promise<OperadoraDetalhada> {
  return { ...o, pacientes: (await contarPacientes(tx)).get(o.id) ?? 0 };
}

export async function obterOperadora(banco: Executor, id: string): Promise<OperadoraDetalhada> {
  return detalhar(banco, await lerOuFalhar<Operadora>(banco, operadoras, id, NAO_ENCONTRADA()));
}

/** R-CV1: o registro na ANS é único. */
async function garantirRegistroUnico(tx: Executor, registro: string, ignorarId?: string) {
  const [outra] = await tx
    .select({ id: operadoras.id })
    .from(operadoras)
    .where(
      and(
        eq(operadoras.registroAns, registro),
        ignorarId ? ne(operadoras.id, ignorarId) : undefined,
      ),
    )
    .limit(1);
  if (outra) {
    throw new ErroConflito('registro_ans_repetido', tcv.conflitos.registroRepetido, {
      campo: 'registroAns',
    });
  }
}

export function criarOperadora(banco: Banco, dados: DadosOperadora): Promise<OperadoraDetalhada> {
  return emTransacao(banco, async (tx) => {
    await travar(tx, 'convenios');
    await garantirRegistroUnico(tx, dados.registroAns);
    const agoraIso = momento();
    const o = await inserirRegistro<Operadora>(tx, operadoras, {
      id: gerarId(),
      criadoEm: agoraIso,
      atualizadoEm: agoraIso,
      versao: 1,
      nome: dados.nome,
      registroAns: dados.registroAns,
      ativa: true,
      planos: [],
    });
    return detalhar(tx, o);
  });
}

/** Edita a operadora (ou só os planos, por `mudar`), conferindo a versão (R-G1). */
function mudarOperadora(
  banco: Banco,
  id: string,
  versao: number,
  mudar: (atual: Operadora, tx: Executor) => Promise<Partial<Operadora>> | Partial<Operadora>,
): Promise<OperadoraDetalhada> {
  return emTransacao(banco, async (tx) => {
    await travar(tx, 'convenios');
    const atual = await lerOuFalhar<Operadora>(tx, operadoras, id, NAO_ENCONTRADA(), {
      bloquear: true,
    });
    conferirVersao(atual, versao);
    const nova = await atualizarRegistro<Operadora>(tx, operadoras, atual, await mudar(atual, tx));
    return detalhar(tx, nova);
  });
}

export const editarOperadora = (banco: Banco, id: string, dados: DadosOperadora, versao: number) =>
  mudarOperadora(banco, id, versao, async (_atual, tx) => {
    await garantirRegistroUnico(tx, dados.registroAns, id);
    return { nome: dados.nome, registroAns: dados.registroAns };
  });

export const ativarOperadora = (banco: Banco, id: string, ativa: boolean, versao: number) =>
  mudarOperadora(banco, id, versao, () => ({ ativa }));

/** BL-14.1 e BL-14.4: cria (`planoId` nulo) ou edita um plano; R-CV2; códigos na tabela. */
export const salvarPlano = (
  banco: Banco,
  operadoraId: string,
  planoId: string | null,
  dados: DadosPlano,
  versao: number,
) =>
  mudarOperadora(banco, operadoraId, versao, (atual) => {
    const ruins = foraDaTabela(dados.exigemAutorizacao);
    if (ruins.length > 0) {
      throw new ErroValidacao({
        exigemAutorizacao: tcv.conflitos.codigosInvalidos(ruins.join(', ')),
      });
    }
    if (planoId && !atual.planos.some((p) => p.id === planoId)) {
      throw new ErroNaoEncontrado(tcv.conflitos.planoNaoEncontrado);
    }
    const nome = normalizar(dados.nome);
    if (atual.planos.some((p) => p.id !== planoId && normalizar(p.nome) === nome)) {
      throw new ErroConflito('plano_repetido', tcv.conflitos.planoRepetido, { campo: 'nome' });
    }
    const plano = {
      id: planoId ?? gerarId(),
      nome: dados.nome,
      ativo: dados.ativo ?? true,
      exigemAutorizacao: dados.exigemAutorizacao,
    };
    return {
      planos: planoId
        ? atual.planos.map((p) => (p.id === planoId ? plano : p))
        : [...atual.planos, plano],
    };
  });

// ───────────────────────── procedimentos padrão (BL-14.3) ─────────────────────────

export async function obterPadroes(banco: Executor): Promise<PadroesProcedimento> {
  const linhas = await banco.select().from(procedimentosPadrao);
  const padroes = { ...PADROES_INICIAIS };
  for (const l of linhas) {
    if ((TIPOS_CONSULTA as readonly string[]).includes(l.id)) {
      padroes[l.id as keyof PadroesProcedimento] = l.codigo;
    }
  }
  return padroes;
}

export function salvarPadroes(banco: Banco, dados: DadosPadroes): Promise<PadroesProcedimento> {
  return emTransacao(banco, async (tx) => {
    const erros: Record<string, string> = {};
    for (const tipo of TIPOS_CONSULTA) {
      const codigo = dados[tipo];
      if (codigo && foraDaTabela([codigo]).length > 0) erros[tipo] = tcv.procedimentoDesconhecido;
    }
    if (Object.keys(erros).length > 0) throw new ErroValidacao(erros);
    const agoraIso = momento();
    for (const tipo of TIPOS_CONSULTA) {
      await tx
        .insert(procedimentosPadrao)
        .values({ id: tipo, codigo: dados[tipo], atualizadoEm: agoraIso })
        .onConflictDoUpdate({
          target: procedimentosPadrao.id,
          set: { codigo: dados[tipo], atualizadoEm: agoraIso },
          setWhere: sql`${procedimentosPadrao.codigo} is distinct from ${dados[tipo]}`,
        });
    }
    return obterPadroes(tx);
  });
}

// ───────────────────────── convênio do paciente (BL-14.2) ─────────────────────────

/** R-CV3: confere e devolve o convênio com o nome da operadora; falha vira erro no campo. */
export async function conferirConvenioPaciente(
  tx: Executor,
  novo: Convenio,
  anterior?: Convenio,
): Promise<Convenio> {
  if (novo.tipo !== 'convenio' || !novo.operadoraId) {
    const r = conferirConvenio([], novo, anterior);
    return 'convenio' in r ? r.convenio : novo;
  }
  const lista = await tx.select().from(operadoras).where(eq(operadoras.id, novo.operadoraId));
  const r = conferirConvenio(lista as unknown as Operadora[], novo, anterior);
  if ('convenio' in r) return r.convenio;
  const { campo, codigo } = r.falha;
  if (codigo === 'convenio_inativo') {
    throw new ErroConflito(
      'convenio_inativo',
      campo === 'convenio.planoId' ? tcv.conflitos.planoInativo : tcv.conflitos.operadoraInativa,
      { campo },
    );
  }
  throw new ErroValidacao({
    [campo]:
      campo === 'convenio.planoId'
        ? tcv.conflitos.planoNaoEncontrado
        : tcv.conflitos.operadoraNaoEncontrada,
  });
}
