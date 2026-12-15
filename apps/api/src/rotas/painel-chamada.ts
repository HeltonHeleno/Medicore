/**
 * Fase 50 (BL-31, D53) — Painel de chamada.
 *
 * - A TV (sem login de pessoa): `POST /painel-chamada/ligar` troca o token do link por um cookie
 *   próprio (`medicore_painel`, só nas rotas do painel); `GET /painel-chamada` devolve o que a TV
 *   mostra; `GET /painel-chamada/eventos` avisa quando os atendimentos mudam (o mesmo canal da
 *   Fase 42, só com essa coleção). Token revogado: 401, e o fluxo fecha com `sessao`.
 * - O Administrador (`usuarios.administrar`): listar, criar (o token volta uma vez) e revogar.
 */
import {
  dispositivoPainel,
  ligarPainel as corpoLigar,
  novoPainel,
  painelChamada,
  painelCriado,
} from '@medicore/dominio/contrato/painel-chamada';
import { ErroSessao } from '@medicore/dominio/erros';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { lerCookie } from '../acesso/guarda';
import type { Banco } from '../banco/conexao';
import type { CanalEventos } from '../eventos/canal';
import { abrirFluxo, type OpcoesFluxo } from '../eventos/fluxo';
import * as s from '../servicos/painel-chamada';

const tags = ['painel de chamada'];
export const COOKIE_PAINEL = 'medicore_painel';
const UM_ANO = 365 * 24 * 3600;

const cookiePainel = (token: string) =>
  `${COOKIE_PAINEL}=${token}; Path=/api/v1/painel-chamada; HttpOnly; Secure; SameSite=Lax; Max-Age=${UM_ANO}`;

const tokenDe = (req: FastifyRequest) => lerCookie(req.headers.cookie, COOKIE_PAINEL);

async function exigirPainel(banco: Banco, req: FastifyRequest) {
  const painel = await s.painelDoToken(banco, tokenDe(req));
  if (!painel) throw new ErroSessao();
  return painel;
}

export function rotasPainelChamada(
  banco: Banco,
  canal: CanalEventos,
  opcoes: OpcoesFluxo = {},
): FastifyPluginAsyncZod {
  return async (app) => {
    const abertas = new Set<() => void>();
    // Os fluxos abertos de cada painel: revogar fecha os desta instância na hora (as outras
    // instâncias percebem na conferência do minuto).
    const porPainel = new Map<string, Set<(ultimo?: string) => void>>();
    app.addHook('preClose', async () => {
      for (const fechar of [...abertas]) fechar();
    });

    app.post(
      '/painel-chamada/ligar',
      {
        schema: {
          tags,
          summary: 'BL-31.1: a TV troca o token do link pelo cookie do painel',
          body: corpoLigar,
          response: { 200: z.object({ nome: z.string() }) },
        },
      },
      async (req, res) => {
        const p = await s.ligarPainel(banco, req.body.token);
        res.header('Set-Cookie', cookiePainel(req.body.token)).header('Cache-Control', 'no-store');
        return { nome: p.nome };
      },
    );

    app.get(
      '/painel-chamada',
      {
        schema: {
          tags,
          summary: 'BL-31.1 (D53): o que a TV mostra — número e sala, nunca o nome',
          response: { 200: painelChamada },
        },
      },
      async (req, res) => {
        await exigirPainel(banco, req);
        res.header('Cache-Control', 'no-store');
        return s.dadosDoPainel(banco);
      },
    );

    {
      app.get(
        '/painel-chamada/eventos',
        {
          schema: {
            tags,
            summary: 'BL-31.3: avisa a TV quando os atendimentos mudam (SSE)',
            querystring: z.object({ desde: z.string().max(40).optional() }),
          },
        },
        async (req, res) => {
          const painel = await exigirPainel(banco, req);
          const token = tokenDe(req);
          const fechar = abrirFluxo(req, res, {
            canal,
            abertas,
            ultimo:
              (req.headers['last-event-id'] as string | undefined) ??
              (req.query as { desde?: string }).desde,
            pode: (colecao) => colecao === 'atendimentos',
            conferir: async () => (await s.painelDoToken(banco, token))?.id === painel.id,
            opcoes,
          });
          const deste = porPainel.get(painel.id) ?? new Set();
          deste.add(fechar);
          porPainel.set(painel.id, deste);
          req.raw.on('close', () => {
            deste.delete(fechar);
            if (deste.size === 0) porPainel.delete(painel.id);
          });
        },
      );
    }

    app.get(
      '/paineis-chamada',
      {
        schema: {
          tags,
          summary: 'As TVs cadastradas',
          response: { 200: z.array(dispositivoPainel) },
        },
      },
      async () => s.listarPaineis(banco),
    );

    app.post(
      '/paineis-chamada',
      {
        schema: {
          tags,
          summary: 'Nova TV: o token volta só nesta resposta',
          body: novoPainel,
          response: { 201: painelCriado },
        },
      },
      async (req, res) => {
        res.header('Cache-Control', 'no-store');
        return res.status(201).send(await s.criarPainel(banco, req.body.nome));
      },
    );

    app.post(
      '/paineis-chamada/:id/revogar',
      {
        schema: {
          tags,
          summary: 'Desliga a TV na hora',
          params: z.object({ id: z.string() }),
          response: { 200: dispositivoPainel },
        },
      },
      async (req) => {
        const p = await s.revogarPainel(banco, req.params.id);
        for (const fechar of porPainel.get(p.id) ?? []) fechar('sessao');
        return p;
      },
    );
  };
}
