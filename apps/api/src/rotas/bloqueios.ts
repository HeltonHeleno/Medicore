/** Fase 31 (BL-10.2–10.4) — Rotas dos bloqueios de agenda e das consultas a reagendar. */
import {
  bloqueioDetalhado,
  consultaDetalhada,
  filtrosAtingidas,
  filtrosBloqueios,
  resultadoBloqueio,
} from '@medicore/dominio/contrato/cadastros';
import { esquemaBloqueio } from '@medicore/dominio/schemas/bloqueio';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { informarVersao, versaoExigida } from '../http/versao';
import * as s from '../servicos/bloqueios';

const comId = z.object({ id: z.string() });
const tags = ['agenda'];

export function rotasBloqueios(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/bloqueios',
      {
        schema: {
          tags,
          summary: 'BL-10.2: bloqueios em ordem de início (padrão: os que ainda não terminaram)',
          querystring: filtrosBloqueios,
          response: { 200: z.array(bloqueioDetalhado) },
        },
      },
      async (req) => s.listarBloqueios(banco, req.query),
    );

    app.get(
      '/bloqueios/:id',
      { schema: { tags, params: comId, response: { 200: bloqueioDetalhado } } },
      async (req, res) => {
        const b = await s.obterBloqueio(banco, req.params.id);
        // "consultas atingidas" muda sem mudar a versão: ETag sem 304.
        informarVersao(res, b.versao);
        return b;
      },
    );

    app.post(
      '/bloqueios/previa',
      {
        schema: {
          tags,
          summary: 'BL-10.2 passo 1: quantas consultas o bloqueio atingiria (nada é gravado)',
          body: esquemaBloqueio,
          response: { 200: z.object({ consultasAtingidas: z.number().int() }) },
        },
      },
      async (req) => ({ consultasAtingidas: await s.previaBloqueio(banco, req.body) }),
    );

    app.post(
      '/bloqueios',
      {
        schema: {
          tags,
          summary: 'BL-10.2: bloquear a agenda; nenhuma consulta é cancelada (R-AG2)',
          body: esquemaBloqueio,
          response: { 201: resultadoBloqueio },
        },
      },
      async (req, res) => {
        const r = await s.bloquearAgenda(banco, req.body);
        informarVersao(res, r.bloqueio.versao);
        return res.status(201).send(r);
      },
    );

    app.put(
      '/bloqueios/:id',
      {
        schema: {
          tags,
          summary: 'BL-10.4: encurtar ou corrigir (If-Match obrigatório)',
          params: comId,
          body: esquemaBloqueio,
          response: { 200: resultadoBloqueio },
        },
      },
      async (req, res) => {
        const r = await s.editarBloqueio(banco, req.params.id, req.body, versaoExigida(req));
        informarVersao(res, r.bloqueio.versao);
        return r;
      },
    );

    app.post(
      '/bloqueios/:id/desfazer',
      {
        schema: {
          tags,
          summary: 'BL-10.4: desfazer (If-Match obrigatório); as consultas voltam ao normal',
          params: comId,
          body: z.object({ motivo: z.string().max(200).optional() }),
          response: { 204: z.null() },
        },
      },
      async (req, res) => {
        await s.excluirBloqueio(banco, req.params.id, versaoExigida(req), req.body.motivo);
        return res.status(204).send(null);
      },
    );

    app.get(
      '/agenda/atingidas',
      {
        schema: {
          tags,
          summary: 'BL-10.3: consultas agendadas dentro de um bloqueio (a reagendar)',
          querystring: filtrosAtingidas,
          response: { 200: z.array(consultaDetalhada) },
        },
      },
      async (req) => s.listarConsultasAtingidas(banco, req.query),
    );
  };
}
