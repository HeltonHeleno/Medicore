/**
 * Fase 47 (BL-16.2, D50) — O relatório da importação para baixar: uma linha por linha do arquivo,
 * com a situação, os erros e os avisos (coluna: mensagem).
 */
import { tim } from '../i18n/pt-BR/importacao';
import type {
  ArquivoCsv,
  PreviaImportacao,
  ProblemaLinha,
  ResultadoImportacao,
} from '../types/importacao';
import { hojeNoFuso } from '../utils/datas';
import { arquivoCsv } from './csv';

const problemas = (ps: readonly ProblemaLinha[]) =>
  ps.map((p) => (p.coluna ? `${p.coluna}: ${p.mensagem}` : p.mensagem)).join(' | ');

export function relatorioImportacao(
  r: PreviaImportacao | ResultadoImportacao,
  hoje = hojeNoFuso(),
): ArquivoCsv {
  const gravado = 'importadas' in r;
  const s = tim.situacoes;
  const c = tim.colunas;
  const situacao = (valida: boolean) =>
    gravado ? (valida ? s.importada : s.recusada) : valida ? s.valida : s.invalida;
  return arquivoCsv(`importacao-${r.tipo}-${hoje}.csv`, [
    [c.linha, c.nome, c.situacao, c.problemas, c.avisos],
    ...(r.problemaArquivo ? [['', '', s.invalida, r.problemaArquivo, '']] : []),
    ...r.linhas.map((l) => [
      String(l.linha),
      l.nome,
      situacao(l.valida),
      problemas(l.erros),
      problemas(l.avisos),
    ]),
  ]);
}
