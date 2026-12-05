/** Fase 34 (BL-30, D39) — Rotas da estrutura hospitalar: setores, quartos e leitos. */
import { estrutura, leito, setor } from '@medicore/dominio/contrato/operacoes';
import {
  esquemaDesativar,
  esquemaLeito,
  esquemaLeitosNovos,
  esquemaSetor,
} from '@medicore/dominio/schemas/estrutura';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { versaoExigida } from '../http/versao';
import * as s from '../servicos/operacoes/estrutura';
import { gravar, ler } from '../servicos/operacoes/unidade';
import { comId, gravado } from './apoio';

const tags = ['estrutura'];
const exigeVersao = 'If-Match obrigatório';

export function rotasEstrutura(banco: Banco): FastifyPluginAsyncZod {
  // A estrutura mexe nos leitos: grava na área `internacao` (a mesma trava dos leitos, R-API3).
  const g = <T>(op: () => T) => gravar(banco, 'internacao', op);
  const l = <T>(op: () => T) => ler(banco, op);

  return async (app) => {
    app.get(
      '/setores',
      {
        schema: {
          tags,
          summary: 'Setores cadastrados, na ordem do mapa (com os desativados)',
          response: { 200: z.array(setor) },
        },
      },
      async () => l(() => s.listarSetores()),
    );

    app.get(
      '/estrutura',
      {
        schema: {
          tags,
          summary:
            'BL-30: setores e leitos (com os desativados) e o "já usado" de cada leito (R-ES1)',
          response: { 200: estrutura },
        },
      },
      async () => l(() => s.obterEstrutura()),
    );

    app.post(
      '/setores',
      {
        schema: {
          tags,
          summary: 'BL-30.1: novo setor (nome único, E-02)',
          body: esquemaSetor,
          response: { 201: setor },
        },
      },
      async (req, res) => gravado(req, res, await g(() => s.criarSetor(req.body)), 201),
    );

    app.put(
      '/setores/:id',
      {
        schema: {
          tags,
          summary: `BL-30.1: editar o setor; o tipo só muda sem leitos (${exigeVersao})`,
          params: comId,
          body: esquemaSetor,
          response: { 200: setor },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() => s.editarSetor(req.params.id, req.body, versaoExigida(req))),
        ),
    );

    app.post(
      '/setores/:id/desativar',
      {
        schema: {
          tags,
          summary: `BL-30.3: desativar o setor sem leitos ativos (R-ES2, ${exigeVersao})`,
          params: comId,
          body: esquemaDesativar,
          response: { 200: setor },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() => s.desativarSetor(req.params.id, req.body, versaoExigida(req))),
        ),
    );

    app.post(
      '/setores/:id/reativar',
      {
        schema: {
          tags,
          summary: `BL-30.4: reativar o setor (${exigeVersao})`,
          params: comId,
          response: { 200: setor },
        },
      },
      async (req, res) =>
        gravado(req, res, await g(() => s.reativarSetor(req.params.id, versaoExigida(req)))),
    );

    app.post(
      '/setores/:id/leitos',
      {
        schema: {
          tags,
          summary: 'BL-30.2: um quarto com N leitos livres (códigos únicos, R-ES1)',
          params: comId,
          body: esquemaLeitosNovos,
          response: { 201: z.array(leito) },
        },
      },
      async (req, res) => {
        const novos = await g(() => s.criarLeitos({ ...req.body, setorId: req.params.id }));
        return res.status(201).send(novos);
      },
    );

    app.put(
      '/leitos/:id',
      {
        schema: {
          tags,
          summary: `BL-30.2: editar o leito; o código não muda depois do uso (R-ES1, ${exigeVersao})`,
          params: comId,
          body: esquemaLeito,
          response: { 200: leito },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() => s.editarLeito(req.params.id, req.body, versaoExigida(req))),
        ),
    );

    app.post(
      '/leitos/:id/desativar',
      {
        schema: {
          tags,
          summary: `BL-30.3: desativar o leito livre ou bloqueado (R-ES2, E-16, ${exigeVersao})`,
          params: comId,
          body: esquemaDesativar,
          response: { 200: leito },
        },
      },
      async (req, res) =>
        gravado(
          req,
          res,
          await g(() => s.desativarLeito(req.params.id, req.body, versaoExigida(req))),
        ),
    );

    app.post(
      '/leitos/:id/reativar',
      {
        schema: {
          tags,
          summary: `BL-30.4: reativar o leito como livre (${exigeVersao})`,
          params: comId,
          response: { 200: leito },
        },
      },
      async (req, res) =>
        gravado(req, res, await g(() => s.reativarLeito(req.params.id, versaoExigida(req)))),
    );
  };
}
