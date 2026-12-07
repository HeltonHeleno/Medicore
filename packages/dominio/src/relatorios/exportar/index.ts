/**
 * BL-40.6 — Exporta um relatório em CSV, XLSX ou PDF. No navegador, este módulo só é carregado ao
 * clicar em "Baixar"; na API, gera o arquivo da rota de exportação.
 */
import type { ArquivoRelatorio, FormatoExportacao, Relatorio } from '../../types';
import { relatorioEmCsv } from './csv';
import { relatorioEmPdf } from './pdf';
import { relatorioEmXlsx } from './xlsx';

export const TIPOS_MIME: Record<FormatoExportacao, string> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

/** `relatorio-leitos-2026-11-01-a-2026-11-30.xlsx` */
export const nomeDoArquivo = (r: Pick<Relatorio, 'tipo' | 'de' | 'ate'>, f: FormatoExportacao) =>
  `relatorio-${r.tipo}-${r.de}-a-${r.ate}.${f}`;

export function exportarRelatorio(r: Relatorio, formato: FormatoExportacao): ArquivoRelatorio {
  const conteudo =
    formato === 'csv'
      ? new TextEncoder().encode(relatorioEmCsv(r))
      : formato === 'xlsx'
        ? relatorioEmXlsx(r, new Date(r.geradoEm))
        : relatorioEmPdf(r);
  return { nome: nomeDoArquivo(r, formato), tipoMime: TIPOS_MIME[formato], conteudo };
}
