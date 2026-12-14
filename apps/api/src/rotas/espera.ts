/** Fase 44 (BL-12.2–12.4, D47) — Rotas da lista de espera e dos horários liberados. */
import {
  filtrosEspera,
  filtrosVagas,
  itemEsperaDetalhado,
  vagaComSugestoes,
} from '@medicore/dominio/contrato/cadastros';
import { esquemaEspera, esquemaSaidaEspera } from '@medicore/dominio/schemas/espera';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { informarVersao, versaoExigida } from '../http/versao';
import * as s from '../servicos/espera';

const comId = z.object({ id: z.string() });
const tags = ['agenda'];

export function rotasEspera(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/espera',
      {
        schema: {
          tags,
          summary: 'BL-12.2: a lista de espera (padrão: quem aguarda), na ordem de chamada',
          querystring: filtrosEspera,
          response: { 200: z.array(itemEsperaDetalhado) },
        },
      },
      async (req) => s.listarEspera(banco, req.query),
    );

    // Antes de `/espera/:id`.
    app.get(
      '/espera/vagas',
      {
        schema: {
          tags,
          summary:
            'BL-12.3: horários liberados por cancelamento ou reagendamento, com os compatíveis (A25)',
          querystring: filtrosVagas,
          response: { 200: z.array(vagaComSugestoes) },
        },
      },
      async (req) => s.listarVagasLiberadas(banco, req.query),
    );

    app.get(
      '/espera/:id',
      { schema: { tags, params: comId, response: { 200: itemEsperaDetalhado } } },
      async (req, res) => {
        const item = await s.obterEspera(banco, req.params.id);
        // A situação (vencida) muda com o relógio, sem mudar a versão: ETag sem 304.
        informarVersao(res, item.versao);
        return item;
      },
    );

    app.post(
      '/espera',
      {
        schema: {
          tags,
          summary: 'BL-12.2: incluir na lista de espera (R-LE1: sem pedido repetido)',
          body: esquemaEspera,
          response: { 201: itemEsperaDetalhado },
        },
      },
      async (req, res) => {
        const item = await s.incluirEspera(banco, req.body);
        informarVersao(res, item.versao);
        return res.status(201).send(item);
      },
    );

    app.post(
      '/espera/:id/retirar',
      {
        schema: {
          tags,
          summary: 'BL-12.4: retirar da lista por pedido (If-Match obrigatório)',
          params: comId,
          body: esquemaSaidaEspera,
          response: { 200: itemEsperaDetalhado },
        },
      },
      async (req, res) => {
        const item = await s.retirarEspera(banco, req.params.id, req.body, versaoExigida(req));
        informarVersao(res, item.versao);
        return item;
      },
    );
  };
}
