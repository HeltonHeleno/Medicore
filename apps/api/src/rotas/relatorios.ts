/**
 * Fase 36 (BL-40, D41, R-RL1–R-RL3) — Relatórios gerenciais: uma rota de leitura e uma de exportação
 * (CSV, XLSX ou PDF) por tipo. A permissão é por tipo (a Farmácia vê só o da farmácia, ver
 * `rotas-permissoes.ts`); toda exportação entra na auditoria (36.6.2).
 */
import {
  consultaExportacao,
  filtrosRelatorio,
  relatorio,
} from '@medicore/dominio/contrato/relatorios';
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import { exportarRelatorio } from '@medicore/dominio/relatorios/exportar/index';
import { TIPOS_RELATORIO, type FiltrosRelatorio } from '@medicore/dominio/types/relatorio';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { registrarAcesso } from '../auditoria/servico';
import type { Banco } from '../banco/conexao';
import { gerarRelatorioDoBanco } from '../servicos/operacoes/relatorios';
import { ler } from '../servicos/operacoes/unidade';

const tags = ['relatórios'];

/** O que vai no `detalhe` da auditoria: o tipo, o formato e os filtros usados. */
const detalheDaExportacao = (tipo: string, formato: string, f: FiltrosRelatorio) =>
  `exportacao_relatorio (${[
    `tipo=${tipo}`,
    `formato=${formato}`,
    ...Object.entries(f)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${String(v)}`),
  ].join(' ')})`;

export function rotasRelatorios(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    for (const tipo of TIPOS_RELATORIO) {
      const nome = trl.tipos[tipo].nome;
      app.get(
        `/relatorios/${tipo}`,
        {
          schema: {
            tags,
            summary: `${trl.tituloDo(nome)}: ${trl.tipos[tipo].descricao}`,
            querystring: filtrosRelatorio,
            response: { 200: relatorio },
          },
        },
        async (req) => ler(banco, () => gerarRelatorioDoBanco(tipo, req.query)),
      );

      app.get(
        `/relatorios/${tipo}/exportar`,
        {
          schema: {
            tags,
            summary: `${trl.tituloDo(nome)} em CSV, XLSX ou PDF (a exportação é registrada na auditoria)`,
            querystring: consultaExportacao,
          },
        },
        async (req, res) => {
          const { formato, ...filtros } = req.query;
          const r = await ler(banco, () => gerarRelatorioDoBanco(tipo, filtros));
          const arquivo = exportarRelatorio(r, formato);
          await registrarAcesso(banco, {
            acao: 'exportacao',
            entidade: 'relatorios',
            detalhe: detalheDaExportacao(tipo, formato, filtros),
          });
          return res
            .header('Content-Type', arquivo.tipoMime)
            .header('Content-Disposition', `attachment; filename="${arquivo.nome}"`)
            .header('Cache-Control', 'no-store')
            .send(Buffer.from(arquivo.conteudo));
        },
      );
    }
  };
}
