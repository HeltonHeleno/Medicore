/** Fase 25 (25.1.1) — Rotas de pacientes (P1–P5). */
import {
  consulta,
  duplicadoSugerido,
  filtrosPacientes,
  paciente,
  pacienteResumo,
  pacienteARevisar,
  pendenciaModulo,
  previaUniao,
  referenciaCadastro,
} from '@medicore/dominio/contrato/cadastros';
import { TIPOS_DOCUMENTO } from '@medicore/dominio/types';
import { respostaLista } from '@medicore/dominio/contrato/lista';
import {
  esquemaPaciente,
  esquemaRecemNascido,
  esquemaUniao,
} from '@medicore/dominio/schemas/paciente';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { naoModificado, responderComVersao, versaoExigida, versaoOpcional } from '../http/versao';
import * as s from '../servicos/pacientes';
import * as u from '../servicos/operacoes/uniao';
import * as al from '../servicos/alergias';
import {
  esquemaAlergia,
  esquemaInativarAlergia,
  esquemaRevisaoAlergias,
} from '@medicore/dominio/schemas/alergia';
import { gravar, ler } from '../servicos/operacoes/unidade';

const comId = z.object({ id: z.string() });
const tags = ['pacientes'];

export function rotasPacientes(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/pacientes',
      {
        schema: {
          tags,
          summary: 'Lista paginada (busca por nome, nome social, CPF ou telefone)',
          querystring: filtrosPacientes,
          response: { 200: respostaLista(pacienteResumo) },
        },
      },
      async (req) => s.listarPacientes(banco, req.query),
    );

    app.get(
      '/pacientes/:id',
      { schema: { tags, params: comId, response: { 200: paciente } } },
      async (req, res) => {
        const p = await s.obterPaciente(banco, req.params.id);
        if (responderComVersao(req, res, p.versao)) return naoModificado(res);
        return p;
      },
    );

    app.get(
      '/pacientes/cpf/:cpf',
      {
        schema: {
          tags,
          summary: 'Cadastro que já usa o CPF (R-P1)',
          params: z.object({ cpf: z.string().regex(/^\d{11}$/) }),
          querystring: z.object({ ignorarId: z.string().optional() }),
          response: { 200: referenciaCadastro },
        },
      },
      async (req) => s.pacienteComCpf(banco, req.params.cpf, req.query.ignorarId),
    );

    // ── Fase 33 (BL-18): alergias estruturadas ──
    app.get(
      '/pacientes/alergias-a-revisar',
      {
        schema: {
          tags,
          summary: 'BL-18.4: pacientes com alergias em texto antigo, a revisar',
          response: { 200: z.array(pacienteARevisar) },
        },
      },
      async () => al.pacientesComAlergiasARevisar(banco),
    );

    const comAlergia = z.object({ id: z.string(), alergiaId: z.string() });
    const respostaPaciente = { 200: paciente };

    app.post(
      '/pacientes/:id/alergias',
      {
        schema: {
          tags,
          summary: 'BL-18.1: registrar alergia (R-AL1; If-Match obrigatório)',
          params: comId,
          body: esquemaAlergia,
          response: respostaPaciente,
        },
      },
      async (req, res) => {
        const p = await al.registrarAlergia(banco, req.params.id, req.body, versaoExigida(req));
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.post(
      '/pacientes/:id/alergias/:alergiaId/inativar',
      {
        schema: {
          tags,
          summary: 'BL-18.3: inativar alergia (R-AL3; If-Match obrigatório)',
          params: comAlergia,
          body: esquemaInativarAlergia,
          response: respostaPaciente,
        },
      },
      async (req, res) => {
        const p = await al.inativarAlergia(
          banco,
          req.params.id,
          req.params.alergiaId,
          req.body.motivo,
          versaoExigida(req),
        );
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.post(
      '/pacientes/:id/sem-alergias',
      {
        schema: {
          tags,
          summary: 'BL-18.2: registrar "sem alergias conhecidas" (R-AL2; If-Match obrigatório)',
          params: comId,
          body: z.object({}).optional(),
          response: respostaPaciente,
        },
      },
      async (req, res) => {
        const p = await al.marcarSemAlergias(banco, req.params.id, versaoExigida(req));
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.post(
      '/pacientes/:id/alergias/revisar',
      {
        schema: {
          tags,
          summary: 'BL-18.4: revisar o texto antigo (If-Match obrigatório)',
          params: comId,
          body: esquemaRevisaoAlergias,
          response: respostaPaciente,
        },
      },
      async (req, res) => {
        const p = await al.revisarAlergias(
          banco,
          req.params.id,
          req.body.itens,
          versaoExigida(req),
        );
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.get(
      '/pacientes/documento/:tipo/:numero',
      {
        schema: {
          tags,
          summary: 'Fase 32: cadastro que já usa o documento (tipo + número, R-ID1)',
          params: z.object({ tipo: z.enum(TIPOS_DOCUMENTO), numero: z.string().min(1).max(30) }),
          querystring: z.object({ ignorarId: z.string().optional() }),
          response: { 200: referenciaCadastro },
        },
      },
      async (req) =>
        s.pacienteComDocumento(
          banco,
          { tipo: req.params.tipo, numero: req.params.numero },
          req.query.ignorarId,
        ),
    );

    app.get(
      '/pacientes/:id/duplicados',
      {
        schema: {
          tags,
          summary: 'A20: cadastros que podem ser o mesmo paciente',
          params: comId,
          response: { 200: z.array(duplicadoSugerido) },
        },
      },
      async (req) => s.duplicadosDoPaciente(banco, req.params.id),
    );

    app.get(
      '/pacientes/:id/uniao/:outroId',
      {
        schema: {
          tags,
          summary: 'BL-13.4: prévia da união (diferenças, o que passa e os conflitos)',
          params: z.object({ id: z.string(), outroId: z.string() }),
          response: { 200: previaUniao },
        },
      },
      async (req) => ler(banco, () => u.previaUniao(req.params.id, req.params.outroId)),
    );

    app.post(
      '/pacientes/:id/uniao',
      {
        schema: {
          tags,
          summary: 'BL-13.4: une o outro cadastro a este (If-Match obrigatório, deste cadastro)',
          params: comId,
          body: esquemaUniao,
          response: { 200: paciente },
        },
      },
      async (req, res) => {
        const p = await gravar(banco, ['internacao', 'estoque'], () =>
          u.unirPacientes(req.params.id, req.body, versaoExigida(req)),
        );
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.post(
      '/pacientes/:id/recem-nascido',
      {
        schema: {
          tags,
          summary: 'BL-13.2: cadastra o recém-nascido a partir da mãe',
          params: comId,
          body: esquemaRecemNascido,
          response: { 201: paciente },
        },
      },
      async (req, res) => {
        const p = await s.cadastrarRecemNascido(banco, req.params.id, req.body);
        responderComVersao(req, res, p.versao);
        return res.status(201).send(p);
      },
    );

    app.get(
      '/pacientes/:id/tem-consultas',
      {
        schema: { tags, params: comId, response: { 200: z.object({ temConsultas: z.boolean() }) } },
      },
      async (req) => ({ temConsultas: await s.pacienteTemConsultas(banco, req.params.id) }),
    );

    app.get(
      '/pacientes/:id/consultas-futuras',
      { schema: { tags, params: comId, response: { 200: z.array(consulta) } } },
      async (req) => s.consultasFuturasDoPaciente(banco, req.params.id),
    );

    app.get(
      '/pacientes/:id/pendencias',
      {
        schema: {
          tags,
          summary: 'R-X2',
          params: comId,
          response: { 200: z.array(pendenciaModulo) },
        },
      },
      async (req) => s.pendenciasDoPaciente(banco, req.params.id),
    );

    app.post(
      '/pacientes',
      { schema: { tags, summary: 'P1', body: esquemaPaciente, response: { 201: paciente } } },
      async (req, res) => {
        const p = await s.criarPaciente(banco, req.body);
        responderComVersao(req, res, p.versao);
        return res.status(201).send(p);
      },
    );

    app.put(
      '/pacientes/:id',
      {
        schema: {
          tags,
          summary: 'P2 (If-Match obrigatório)',
          params: comId,
          body: esquemaPaciente,
          response: { 200: paciente },
        },
      },
      async (req, res) => {
        const p = await s.atualizarPaciente(banco, req.params.id, req.body, versaoExigida(req));
        responderComVersao(req, res, p.versao);
        return p;
      },
    );

    app.post(
      '/pacientes/:id/inativar',
      {
        schema: {
          tags,
          summary: 'P3: inativa e cancela as consultas futuras',
          params: comId,
          body: z.object({ motivo: z.string().max(300).optional() }).optional(),
          response: { 200: z.object({ consultasCanceladas: z.number().int() }) },
        },
      },
      async (req) => ({
        consultasCanceladas: await s.inativarPaciente(
          banco,
          req.params.id,
          req.body?.motivo,
          versaoOpcional(req),
        ),
      }),
    );

    app.post(
      '/pacientes/:id/reativar',
      { schema: { tags, summary: 'P4', params: comId, response: { 200: paciente } } },
      async (req) => s.reativarPaciente(banco, req.params.id, versaoOpcional(req)),
    );

    app.delete(
      '/pacientes/:id',
      {
        schema: {
          tags,
          summary: 'P5 (só sem histórico)',
          params: comId,
          response: { 204: z.null() },
        },
      },
      async (req, res) => {
        await s.excluirPaciente(banco, req.params.id, versaoOpcional(req));
        return res.status(204).send(null);
      },
    );
  };
}
