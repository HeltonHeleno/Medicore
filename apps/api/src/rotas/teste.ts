/**
 * Fase 27 (27.T.1) — Rotas só para os testes de ponta a ponta contra a API (`AMBIENTE=teste` e
 * `ROTAS_TESTE=sim`; fora do OpenAPI). Fazem pelo servidor o que os testes do navegador faziam no
 * `localStorage`: começar com os dados de exemplo num instante fixo, ler uma coleção, gravar direto
 * ("outra pessoa") e acertar o relógio do servidor com o do navegador (`page.clock`).
 */
import { executarLembretes, type DepsLembretes } from '../lembretes/servico';
import type { MensagemSimulada } from '../lembretes/provedor';
import { definirDeslocamentoDoRelogio, agora } from '@medicore/dominio/utils/relogio';
import { getTableColumns, getTableName, inArray, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { deLinha, paraGravar } from '../banco/conversao';
import * as e from '../banco/esquema';
import { linhaAtendimento, linhaConsulta, semear } from '../banco/semear';
import { paraBanco } from '../servicos/comum';
import { esquecerParametros } from '../servicos/parametros';

/** Nome da coleção no navegador → tabela. */
const COLECOES: Record<string, PgTable> = {
  pacientes: e.pacientes,
  medicos: e.medicos,
  consultas: e.consultas,
  atividades: e.atividades,
  leitos: e.leitos,
  internacoes: e.internacoes,
  solicitacoes_leito: e.solicitacoes,
  atendimentos: e.atendimentos,
  medicamentos: e.medicamentos,
  lotes: e.lotes,
  movimentacoes: e.movimentacoes,
  dispensacoes: e.dispensacoes,
  resumos_mensais: e.resumos,
  // Fase 31
  bloqueios: e.bloqueiosAgenda,
  // Fase 34
  setores: e.setores,
  // Fase 44
  lista_espera: e.listaEspera,
  // Fase 45
  operadoras: e.operadoras,
  // Fase 46
  lembretes: e.lembretes,
  // Fase 48
  prescricoes: e.prescricoes,
};

const instante = z.object({ agora: z.string().datetime({ offset: true }) });
const comNome = z.object({ nome: z.enum(Object.keys(COLECOES) as [string, ...string[]]) });

const acertarRelogio = (iso: string) => definirDeslocamentoDoRelogio(Date.parse(iso) - Date.now());

function paraLinha(tabela: PgTable, item: Record<string, unknown>) {
  const linha =
    tabela === e.consultas
      ? linhaConsulta(item as never)
      : tabela === e.atendimentos
        ? linhaAtendimento(item as never)
        : item;
  const colunas = Object.keys(getTableColumns(tabela));
  const cifrada = paraGravar(tabela, linha as Record<string, unknown>);
  return paraBanco(Object.fromEntries(colunas.map((c) => [c, cifrada[c]])));
}

/** Sessões abertas passam a valer a partir do novo "agora" do servidor (só nos testes). */
async function renovarSessoes(dono: Banco) {
  const momento = agora();
  await dono
    .update(e.sessoes)
    .set({
      criadaEm: momento.toISOString(),
      ultimoUsoEm: momento.toISOString(),
      expiraEm: new Date(momento.getTime() + 12 * 3600_000).toISOString(),
    })
    .where(sql`${e.sessoes.encerradaEm} is null and ${e.sessoes.etapa} = 'ativa'`);
}

/** `dono`: a conexão do dono das tabelas (só ele apaga movimentações). */
export function rotasDeTeste(
  dono: Banco,
  lembretes?: DepsLembretes & { caixa?: MensagemSimulada[] },
): FastifyPluginAsyncZod {
  return async (app) => {
    const schema = { hide: true } as const;

    // Fase 46: roda a volta dos lembretes agora (o e2e não espera o relógio) e lê a caixa do
    // provedor simulado (o link da mensagem).
    if (lembretes) {
      app.post('/_teste/lembretes/executar', { schema }, async () =>
        executarLembretes(dono, lembretes),
      );
      app.get('/_teste/lembretes/caixa', { schema }, async () => lembretes.caixa ?? []);
    }

    app.post('/_teste/reiniciar', { schema: { ...schema, body: instante } }, async (req) => {
      // Fase 46: a caixa do provedor simulado começa vazia a cada teste.
      if (lembretes?.caixa) lembretes.caixa.length = 0;
      acertarRelogio(req.body.agora);
      const contagens = await semear(dono, { substituir: true, momento: agora() });
      await dono.execute(sql`truncate ${e.rotinas}`);
      // Fase 39 (antes de limpar a trilha): as contas de demonstração voltam sem foto, nome de
      // exibição e preferências.
      await dono.execute(sql`truncate ${e.usuariosFotos}, ${e.mfaPendentes}`);
      await dono
        .update(e.usuarios)
        .set({ nomeExibicao: null, telefone: null, fotoEm: null, preferencias: {} })
        .where(sql`${e.usuarios.demonstracao}`);
      // Fase 31: cada teste começa com a trilha vazia. A semeadura não grava trilha, mas a de um
      // teste anterior no mesmo minuto simulado empurrava a do teste seguinte para fora da 1ª
      // página do histórico (o modo API roda um teste por vez; só o dono apaga a trilha).
      await dono.execute(sql`truncate ${e.auditoria}, ${e.auditoriaSelos}`);
      // Fase 38: cada teste começa com os parâmetros no padrão e sem notificações lidas (as chaves
      // — e, na Fase 50, sem as TVs do painel de chamada —
      // se repetem a cada semeadura no mesmo instante: a leitura de uma rodada passava à seguinte).
      await dono.execute(
        sql`truncate ${e.parametros}, ${e.parametrosHistorico}, ${e.notificacoesLidas}, ${e.notificacoesPreferencias}, ${e.procedimentosPadrao}, ${e.paineisChamada}`,
      );
      esquecerParametros();
      // Fase 39: o teste entra depois do reinício; as sessões dos testes anteriores (as mesmas
      // contas de demonstração) não aparecem na lista de "Meu perfil" deste.
      await dono
        .update(e.sessoes)
        .set({ encerradaEm: agora().toISOString() })
        .where(sql`${e.sessoes.encerradaEm} is null`);
      return { agora: agora().toISOString(), contagens: contagens.contagens };
    });

    app.post('/_teste/relogio', { schema: { ...schema, body: instante } }, async (req) => {
      acertarRelogio(req.body.agora);
      // Fase 28: o teste que pula horas (prazo de 24 h, vencimento) não perde a sessão por isso. A
      // expiração tem testes próprios (API e o cenário da sessão que termina com a tela aberta).
      await renovarSessoes(dono);
      return { agora: agora().toISOString() };
    });

    app.post('/_teste/sessoes/encerrar', { schema }, async () => {
      await dono.update(e.sessoes).set({ encerradaEm: agora().toISOString() });
      return {};
    });

    app.get('/_teste/colecoes/:nome', { schema: { ...schema, params: comNome } }, async (req) => {
      const tabela = COLECOES[req.params.nome]!;
      const linhas = (await dono
        .select()
        .from(tabela)
        .orderBy(sql`ctid`)) as Record<string, unknown>[];
      return linhas.map((l) => deLinha(tabela, l));
    });

    app.put(
      '/_teste/colecoes/:nome',
      {
        schema: {
          ...schema,
          params: comNome,
          body: z.array(z.looseObject({ id: z.string() })),
        },
      },
      async (req) => {
        const tabela = COLECOES[req.params.nome]!;
        const id = (getTableColumns(tabela) as Record<string, never>).id;
        await dono.transaction(async (tx) => {
          const atuais = (await tx.select().from(tabela)) as { id: string }[];
          const novos = new Set(req.body.map((x) => x.id));
          const sair = atuais.map((x) => x.id).filter((x) => !novos.has(x));
          for (const item of req.body) {
            const linha = paraLinha(tabela, item);
            await tx
              .insert(tabela)
              .values(linha as never)
              .onConflictDoUpdate({ target: id, set: linha as never });
          }
          if (sair.length) await tx.delete(tabela).where(inArray(id, sair));
        });
        return { total: req.body.length, tabela: getTableName(tabela) };
      },
    );
  };
}
