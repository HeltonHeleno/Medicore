/** Fase 45 (BL-14, D48) — Rotas dos convênios e dos procedimentos (TUSS). */
import {
  buscaTuss,
  operadoraDetalhada,
  padroesProcedimento,
  procedimentoTuss,
  versaoTuss,
} from '@medicore/dominio/contrato/cadastros';
import { esquemaOperadora, esquemaPadroes, esquemaPlano } from '@medicore/dominio/schemas/convenio';
import { buscarTuss } from '@medicore/dominio/utils/tuss';
import { tabelaTuss } from '@medicore/dominio/utils/tuss-registro';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { informarVersao, versaoExigida } from '../http/versao';
import * as s from '../servicos/convenios';

const comId = z.object({ id: z.string() });
const tags = ['convenios'];

export function rotasConvenios(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/convenios',
      {
        schema: {
          tags,
          summary: 'BL-14.1: operadoras (ativas primeiro), com os planos',
          response: { 200: z.array(operadoraDetalhada) },
        },
      },
      async () => s.listarOperadoras(banco),
    );

    app.get(
      '/convenios/:id',
      { schema: { tags, params: comId, response: { 200: operadoraDetalhada } } },
      async (req, res) => {
        const o = await s.obterOperadora(banco, req.params.id);
        // A contagem de pacientes muda sem mudar a versão: ETag sem 304.
        informarVersao(res, o.versao);
        return o;
      },
    );

    app.post(
      '/convenios',
      {
        schema: {
          tags,
          summary: 'BL-14.1: nova operadora (R-CV1: registro na ANS único)',
          body: esquemaOperadora,
          response: { 201: operadoraDetalhada },
        },
      },
      async (req, res) => {
        const o = await s.criarOperadora(banco, req.body);
        informarVersao(res, o.versao);
        return res.status(201).send(o);
      },
    );

    app.put(
      '/convenios/:id',
      {
        schema: {
          tags,
          summary: 'Editar a operadora (If-Match obrigatório)',
          params: comId,
          body: esquemaOperadora,
          response: { 200: operadoraDetalhada },
        },
      },
      async (req, res) => {
        const o = await s.editarOperadora(banco, req.params.id, req.body, versaoExigida(req));
        informarVersao(res, o.versao);
        return o;
      },
    );

    for (const [rota, ativa] of [
      ['desativar', false],
      ['reativar', true],
    ] as const) {
      app.post(
        `/convenios/:id/${rota}`,
        {
          schema: {
            tags,
            summary: `${ativa ? 'Reativar' : 'Desativar'} a operadora (If-Match obrigatório)`,
            params: comId,
            response: { 200: operadoraDetalhada },
          },
        },
        async (req, res) => {
          const o = await s.ativarOperadora(banco, req.params.id, ativa, versaoExigida(req));
          informarVersao(res, o.versao);
          return o;
        },
      );
    }

    app.post(
      '/convenios/:id/planos',
      {
        schema: {
          tags,
          summary: 'BL-14.1/14.4: novo plano, com os procedimentos que exigem autorização',
          params: comId,
          body: esquemaPlano,
          response: { 200: operadoraDetalhada },
        },
      },
      async (req, res) => {
        const o = await s.salvarPlano(banco, req.params.id, null, req.body, versaoExigida(req));
        informarVersao(res, o.versao);
        return o;
      },
    );

    app.put(
      '/convenios/:id/planos/:planoId',
      {
        schema: {
          tags,
          summary: 'Editar o plano (R-CV2; If-Match da operadora)',
          params: z.object({ id: z.string(), planoId: z.string() }),
          body: esquemaPlano,
          response: { 200: operadoraDetalhada },
        },
      },
      async (req, res) => {
        const o = await s.salvarPlano(
          banco,
          req.params.id,
          req.params.planoId,
          req.body,
          versaoExigida(req),
        );
        informarVersao(res, o.versao);
        return o;
      },
    );

    app.get(
      '/procedimentos',
      {
        schema: {
          tags,
          summary: 'BL-14.3: busca na tabela TUSS em vigor (código ou descrição, até 20)',
          querystring: buscaTuss,
          response: { 200: z.array(procedimentoTuss) },
        },
      },
      async (req) => buscarTuss(tabelaTuss(), req.query.busca ?? ''),
    );

    app.get(
      '/procedimentos/versao',
      {
        schema: {
          tags,
          summary: 'A versão da tabela TUSS em vigor',
          response: { 200: versaoTuss },
        },
      },
      async () => {
        const t = tabelaTuss();
        return { versao: t.versao, origem: t.origem, codigos: t.codigos.length };
      },
    );

    app.get(
      '/procedimentos/padroes',
      {
        schema: {
          tags,
          summary: 'BL-14.3: o procedimento padrão de cada tipo de consulta',
          response: { 200: padroesProcedimento },
        },
      },
      async () => s.obterPadroes(banco),
    );

    app.put(
      '/procedimentos/padroes',
      {
        schema: {
          tags,
          summary: 'Mudar os procedimentos padrão (códigos da tabela em vigor)',
          body: esquemaPadroes,
          response: { 200: padroesProcedimento },
        },
      },
      async (req) => s.salvarPadroes(banco, req.body),
    );
  };
}
