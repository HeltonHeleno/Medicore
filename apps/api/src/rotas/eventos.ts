/**
 * Fase 42 (BL-06.1, BL-06.4, D45, R-TR1) — `GET /api/v1/eventos`: o canal de tempo real (SSE).
 *
 * - Exige a sessão como qualquer leitura (`ver`, pela guarda). Cada assinante só recebe as
 *   coleções que os perfis da sessão podem ler.
 * - O fluxo leva `retry:` e, em cada evento, o número (`id:`), para o navegador reconectar com
 *   `Last-Event-ID` (ou `?desde=`) e receber o que perdeu (ou `recarregar`).
 * - `: ping` a cada 20 s, para os proxies não fecharem a conexão parada.
 * - De minuto em minuto confere a sessão **sem renová-la**: encerrada (sair, "encerrar as outras
 *   sessões", usuário desativado) ou vencida → `event: sessao` e fecha. Os perfis em vigor valem
 *   para os eventos seguintes.
 * - Fecha sozinha depois de 4 min com `event: renovar`: o Cloud Run e a Vercel cortam conexões de
 *   300 s. O navegador reconecta na hora, sem perder nada (histórico da instância).
 */
import { LEITURA_DA_COLECAO, type ColecaoComEventos } from '@medicore/dominio/contrato/eventos';
import { pode, type Perfil } from '@medicore/dominio/permissoes';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { perfisDaSessaoAtiva } from '../acesso/servico';
import type { Banco } from '../banco/conexao';
import type { CanalEventos } from '../eventos/canal';
import { abrirFluxo } from '../eventos/fluxo';

export interface OpcoesRotaEventos {
  duracaoMs?: number;
  pingMs?: number;
  /** De quanto em quanto tempo a sessão é conferida. */
  sessaoMs?: number;
  /** Conexões abertas por instância; acima disso, 503 (o navegador tenta de novo mais tarde). */
  maximo?: number;
}

export const MAXIMO_CONEXOES = 1_000;

const podeLer = (perfis: readonly Perfil[], colecao: string) => {
  const acao = LEITURA_DA_COLECAO[colecao as ColecaoComEventos];
  return acao !== undefined && pode(perfis, acao);
};

export const rotasEventos =
  (banco: Banco, canal: CanalEventos, opcoes: OpcoesRotaEventos = {}) =>
  async (app: FastifyInstance) => {
    // Encerrar a API (SIGTERM, testes) fecha as conexões abertas antes do servidor: sem isso, o
    // `close` esperaria cada uma terminar sozinha.
    const abertas = new Set<() => void>();
    app.addHook('preClose', async () => {
      for (const fechar of [...abertas]) fechar();
    });
    app.get(
      '/eventos',
      {
        schema: {
          tags: ['sistema'],
          summary: 'Canal de tempo real (Server-Sent Events, BL-06)',
          description:
            'Fluxo `text/event-stream` com `mudanca` (`{ colecao, id?, versao? }`, sem dados do registro), `recarregar`, `renovar` e `sessao`. Reconexão com `Last-Event-ID` ou `?desde=`.',
          querystring: z.object({ desde: z.string().max(40).optional() }),
        },
      },
      async (requisicao, resposta) => {
        const sessao = requisicao.sessao!;
        if (canal.conexoes >= (opcoes.maximo ?? MAXIMO_CONEXOES)) {
          return resposta.code(503).send({ codigo: 'interno' });
        }
        let perfis: readonly Perfil[] = sessao.usuario.perfis;
        const ultimo =
          (requisicao.headers['last-event-id'] as string | undefined) ??
          (requisicao.query as { desde?: string }).desde;

        abrirFluxo(requisicao, resposta, {
          canal,
          ultimo,
          abertas,
          pode: (colecao) => podeLer(perfis, colecao),
          conferir: async () => {
            const atuais = await perfisDaSessaoAtiva(banco, sessao.id);
            if (atuais) perfis = atuais;
            return atuais !== null;
          },
          opcoes: {
            duracaoMs: opcoes.duracaoMs,
            pingMs: opcoes.pingMs,
            conferirMs: opcoes.sessaoMs,
          },
        });
      },
    );
  };
