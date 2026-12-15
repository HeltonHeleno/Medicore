/**
 * Fase 48 (BL-21, D51) — Rotas da prescrição eletrônica e do plano de cuidados (aprazamento).
 *
 * Quem pode (`rotas-permissoes.ts`): o Médico prescreve, renova, suspende e assume; a Enfermagem
 * apraza e checa; ler é de qualquer perfil com sessão. A assinatura (senha e MFA) é conferida
 * antes da transação; o médico que assina é o do usuário da sessão.
 */
import {
  consultaPlano,
  consultaPrescricoes,
  planoDeCuidados,
  prescricaoDetalhada,
  sugestaoDispensacao,
} from '@medicore/dominio/contrato/prescricao';
import {
  esquemaAdministracao,
  esquemaAjusteAprazamento,
  esquemaAprazamento,
  esquemaAssumir,
  esquemaPrescricaoAssinada,
  esquemaSuspensao,
} from '@medicore/dominio/schemas/prescricao';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { conferirAssinatura } from '../acesso/perfil';
import type { Banco } from '../banco/conexao';
import { versaoExigida } from '../http/versao';
import * as s from '../servicos/operacoes/prescricoes';
import { gravar, ler } from '../servicos/operacoes/unidade';
import { comEtag, comId, gravado } from './apoio';

const tags = ['prescrição'];
const exigeVersao = 'If-Match obrigatório';
const comItem = z.object({ id: z.string(), itemId: z.string() });

/** Com login, vale o médico do usuário (D51); o corpo só escolhe sem sessão (testes de serviço). */
const medicoDaSessao = (req: FastifyRequest, doCorpo?: string) =>
  req.sessao ? req.sessao.usuario.medicoId : doCorpo;

export function rotasPrescricoes(banco: Banco): FastifyPluginAsyncZod {
  const g = <T>(op: () => T) => gravar(banco, 'internacao', op);
  const l = <T>(op: () => T) => ler(banco, op);

  return async (app) => {
    app.get(
      '/prescricoes',
      {
        schema: {
          tags,
          summary: 'BL-21.1: as prescrições da internação (a mais recente primeiro)',
          querystring: consultaPrescricoes,
          response: { 200: z.array(prescricaoDetalhada) },
        },
      },
      async (req) => l(() => s.listarPrescricoes(req.query.internacaoId)),
    );

    app.get(
      '/prescricoes/plano',
      {
        schema: {
          tags,
          summary: 'BL-21.3: o plano de cuidados do plantão (doses, a aprazar, "se necessário")',
          querystring: consultaPlano,
          response: { 200: planoDeCuidados },
        },
      },
      async (req) => l(() => s.planoDeCuidados(req.query.setorId)),
    );

    app.get(
      '/prescricoes/:id',
      { schema: { tags, params: comId, response: { 200: prescricaoDetalhada } } },
      async (req, res) => comEtag(req, res, await l(() => s.obterPrescricao(req.params.id))),
    );

    app.get(
      '/prescricoes/:id/dispensacao',
      {
        schema: {
          tags,
          summary: 'BL-21.4: a sugestão da farmácia (uma unidade por dose das próximas 24 h)',
          params: comId,
          response: { 200: sugestaoDispensacao },
        },
      },
      async (req) => l(() => s.sugestaoDispensacao(req.params.id)),
    );

    app.post(
      '/prescricoes',
      {
        schema: {
          tags,
          summary: 'BL-21.1 (D51): prescrever e assinar (senha e, com MFA, o código)',
          body: esquemaPrescricaoAssinada,
          response: { 201: prescricaoDetalhada },
        },
      },
      async (req, res) => {
        const { assinatura, ...entrada } = req.body;
        if (req.sessao) await conferirAssinatura(banco, req.sessao, assinatura);
        const medicoId = medicoDaSessao(req, entrada.medicoId);
        return gravado(req, res, await g(() => s.prescrever(entrada, medicoId)), 201);
      },
    );

    app.post(
      '/prescricoes/:id/renovar',
      {
        schema: {
          tags,
          summary: `R-RX1: renovar por mais 24 h, assinando de novo (${exigeVersao})`,
          params: comId,
          body: esquemaPrescricaoAssinada,
          response: { 201: prescricaoDetalhada },
        },
      },
      async (req, res) => {
        const { assinatura, ...entrada } = req.body;
        const versao = versaoExigida(req);
        if (req.sessao) await conferirAssinatura(banco, req.sessao, assinatura);
        const medicoId = medicoDaSessao(req, entrada.medicoId);
        return gravado(
          req,
          res,
          await g(() => s.renovar(req.params.id, entrada, versao, medicoId)),
          201,
        );
      },
    );

    app.post(
      '/prescricoes/:id/assumir',
      {
        schema: {
          tags,
          summary: `D51: o médico que entrou no plantão assume (${exigeVersao})`,
          params: comId,
          body: esquemaAssumir.optional(),
          response: { 200: prescricaoDetalhada },
        },
      },
      async (req, res) => {
        const medicoId = medicoDaSessao(req, req.body?.medicoId);
        return gravado(
          req,
          res,
          await g(() => s.assumir(req.params.id, versaoExigida(req), medicoId)),
        );
      },
    );

    app.post(
      '/prescricoes/:id/itens/:itemId/suspender',
      {
        schema: {
          tags,
          summary: `BL-21.1: suspender um item (${exigeVersao})`,
          params: comItem,
          body: esquemaSuspensao,
          response: { 200: prescricaoDetalhada },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() =>
            s.suspenderItem(req.params.id, req.params.itemId, req.body.motivo, versaoExigida(req)),
          ),
        ),
    );

    app.post(
      '/prescricoes/:id/itens/:itemId/aprazar',
      {
        schema: {
          tags,
          summary: `BL-21.2 (A21): aprazar a partir do primeiro horário (${exigeVersao})`,
          params: comItem,
          body: esquemaAprazamento,
          response: { 200: prescricaoDetalhada },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() =>
            s.aprazarItem(req.params.id, req.params.itemId, req.body.inicio, versaoExigida(req)),
          ),
        ),
    );

    app.post(
      '/prescricoes/:id/itens/:itemId/ajustar',
      {
        schema: {
          tags,
          summary: `BL-21.2: trocar um horário pendente (${exigeVersao})`,
          params: comItem,
          body: esquemaAjusteAprazamento,
          response: { 200: prescricaoDetalhada },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() =>
            s.ajustarHorario(req.params.id, req.params.itemId, req.body, versaoExigida(req)),
          ),
        ),
    );

    app.post(
      '/prescricoes/:id/itens/:itemId/administracoes',
      {
        schema: {
          tags,
          summary: `BL-21.3: checar a dose — administrado, não administrado ou adiado (${exigeVersao})`,
          params: comItem,
          body: esquemaAdministracao,
          response: { 200: prescricaoDetalhada },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() =>
            s.administrar(req.params.id, req.params.itemId, req.body, versaoExigida(req)),
          ),
        ),
    );
  };
}
