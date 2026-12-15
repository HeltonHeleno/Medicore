/**
 * Fase 47 (BL-16, D50) — Importação de cadastros (pré-visualização e gravação, só o Administrador)
 * e exportação das listas em CSV (com os filtros da tela; toda exportação entra na auditoria).
 */
import {
  arquivoImportacao,
  filtrosExportacaoConsultas,
  filtrosExportacaoMedicos,
  filtrosExportacaoPacientes,
  previaImportacao,
  resultadoImportacao,
  tipoImportacao,
} from '@medicore/dominio/contrato/importacao';
import {
  consultasEmCsv,
  medicosEmCsv,
  pacientesEmCsv,
} from '@medicore/dominio/importacao/exportar';
import { pode } from '@medicore/dominio/permissoes';
import type { ArquivoCsv, ListaExportacao } from '@medicore/dominio/types/importacao';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { registrarAcesso } from '../auditoria/servico';
import type { Banco } from '../banco/conexao';
import { listarConsultas } from '../servicos/consultas';
import { importarArquivo, previaDoArquivo } from '../servicos/importacao';
import { medicosParaExportar } from '../servicos/medicos';
import { pacientesParaExportar } from '../servicos/pacientes';

const tags = ['importação e exportação'];
const comTipo = z.object({ tipo: tipoImportacao });
/** 4 milhões de caracteres viram mais no JSON (acentos, aspas e quebras de linha escapadas). */
const LIMITE_CORPO = 16 * 1024 * 1024;

/** O que vai no `detalhe` da auditoria: a lista, os filtros usados e se o CPF saiu completo. */
const detalhe = (lista: ListaExportacao, filtros: object, extra: string[] = []) =>
  `exportacao_lista (${[
    `lista=${lista}`,
    ...Object.entries(filtros)
      .filter(([k, v]) => v !== undefined && v !== '' && !['pagina', 'porPagina'].includes(k))
      .map(([k, v]) => `${k}=${String(v)}`),
    ...extra,
  ].join(' ')})`;

async function enviar(
  banco: Banco,
  res: FastifyReply,
  arquivo: ArquivoCsv,
  lista: ListaExportacao,
  texto: string,
) {
  await registrarAcesso(banco, { acao: 'exportacao', entidade: lista, detalhe: texto });
  return res
    .header('Content-Type', arquivo.tipoMime)
    .header('Content-Disposition', `attachment; filename="${arquivo.nome}"`)
    .header('Cache-Control', 'no-store')
    .send(Buffer.from(arquivo.conteudo));
}

/** BL-03: o CPF completo só para quem pode vê-lo (sem sessão, só nos testes da API). */
const veCpf = (req: FastifyRequest) =>
  !req.sessao || pode(req.sessao.usuario.perfis, 'pacientes.verCpf');

export function rotasImportacao(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/importacao/:tipo/previa',
      {
        bodyLimit: LIMITE_CORPO,
        schema: {
          tags,
          summary: 'BL-16.2: confere cada linha do arquivo (nada é gravado)',
          params: comTipo,
          body: arquivoImportacao,
          response: { 200: previaImportacao },
        },
      },
      async (req) => previaDoArquivo(banco, req.params.tipo, req.body.conteudo),
    );

    app.post(
      '/importacao/:tipo',
      {
        bodyLimit: LIMITE_CORPO,
        schema: {
          tags,
          summary: 'BL-16.2 (D50): grava só as linhas válidas, numa transação',
          params: comTipo,
          body: arquivoImportacao,
          response: { 200: resultadoImportacao },
        },
      },
      async (req) => importarArquivo(banco, req.params.tipo, req.body.conteudo),
    );

    app.get(
      '/exportacao/pacientes',
      {
        schema: {
          tags,
          summary: 'BL-16.3: lista de pacientes em CSV (documento oculto sem `pacientes.verCpf`)',
          querystring: filtrosExportacaoPacientes,
        },
      },
      async (req, res) => {
        const verCpf = veCpf(req);
        const lista = await pacientesParaExportar(banco, req.query);
        return enviar(
          banco,
          res,
          pacientesEmCsv(lista, { verCpf }),
          'pacientes',
          detalhe('pacientes', req.query, verCpf ? ['cpf_completo'] : []),
        );
      },
    );

    app.get(
      '/exportacao/medicos',
      {
        schema: {
          tags,
          summary: 'BL-16.3: lista de médicos em CSV (as colunas do modelo de importação)',
          querystring: filtrosExportacaoMedicos,
        },
      },
      async (req, res) =>
        enviar(
          banco,
          res,
          medicosEmCsv(await medicosParaExportar(banco, req.query)),
          'medicos',
          detalhe('medicos', req.query),
        ),
    );

    app.get(
      '/exportacao/consultas',
      {
        schema: {
          tags,
          summary: 'BL-16.3: consultas da agenda em CSV (os filtros da agenda)',
          querystring: filtrosExportacaoConsultas,
        },
      },
      async (req, res) =>
        enviar(
          banco,
          res,
          consultasEmCsv(await listarConsultas(banco, req.query)),
          'consultas',
          detalhe('consultas', req.query),
        ),
    );
  };
}
