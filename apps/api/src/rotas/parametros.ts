/**
 * Fase 38 (BL-50, D43) — Parâmetros do sistema: os valores em vigor (qualquer sessão: as telas
 * usam os prazos), alterar (só o Administrador) e o histórico (Administrador e Gestão).
 */
import {
  alteracaoParametros,
  filtroHistoricoParametros,
  historicoParametros,
  parametrosEmVigor,
} from '@medicore/dominio/contrato/parametros';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Banco } from '../banco/conexao';
import * as s from '../servicos/parametros';

const tags = ['parâmetros'];

export function rotasParametros(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/parametros',
      {
        schema: {
          tags,
          summary:
            'BL-50.1: os valores em vigor de todos os parâmetros (os não mudados, no padrão)',
          response: { 200: parametrosEmVigor },
        },
      },
      async (_req, res) => {
        res.header('Cache-Control', 'no-store');
        return s.obterParametros(banco);
      },
    );

    app.put(
      '/parametros',
      {
        schema: {
          tags,
          summary:
            'BL-50.2: altera parâmetros (faixa e ordem dos tempos-alvo, R-CF1; 412 se outro mudou antes; vale a partir da próxima operação, R-CF2)',
          body: alteracaoParametros,
          response: { 200: parametrosEmVigor },
        },
      },
      async (req) =>
        s.alterarParametros(
          banco,
          { id: req.sessao!.usuario.id, nome: req.sessao!.usuario.nome },
          req.body,
        ),
    );

    app.get(
      '/parametros/historico',
      {
        schema: {
          tags,
          summary: 'BL-50.3: quem mudou cada parâmetro, de quanto para quanto e quando',
          querystring: filtroHistoricoParametros,
          response: { 200: historicoParametros },
        },
      },
      async (req) => s.historicoParametros(banco, req.query.chave),
    );
  };
}
