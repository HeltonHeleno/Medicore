/**
 * BL-40.6 — CSV para o Excel em português: UTF-8 com BOM, separador `;`, quebra de linha `\r\n`
 * (R-RL2 da D41). Cabeçalho com o relatório, os filtros e a data de geração.
 */
import { trl } from '../../i18n/pt-BR/relatorios';
import type { Relatorio, TipoValor, ValorCelula } from '../../types';
import { formatarGeradoEm, valorCsv } from '../formatar';

/**
 * Aspas quando precisa (`;`, aspas, quebra de linha). Texto que começa com `=`, `+`, `-` ou `@` ganha
 * um apóstrofo, para o Excel não o ler como fórmula (injeção de CSV).
 */
export function celulaCsv(texto: string, ehTexto = true): string {
  const seguro = ehTexto && /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

const linha = (celulas: { v: ValorCelula; tipo: TipoValor }[]) =>
  celulas.map((c) => celulaCsv(valorCsv(c.v, c.tipo), c.tipo === 'texto')).join(';');

const texto = (...v: string[]) => v.map((x) => celulaCsv(x)).join(';');

export function relatorioEmCsv(r: Relatorio): string {
  const a = trl.arquivo;
  const linhas: string[] = [
    texto(a.cabecalho),
    texto(r.titulo),
    ...r.filtros.map((f) => texto(f.rotulo, f.valor)),
    texto(a.geradoEm, formatarGeradoEm(r.geradoEm)),
    '',
    texto(a.resumo),
    ...r.resumo.map((i) => `${celulaCsv(i.rotulo)};${celulaCsv(valorCsv(i.valor, i.tipo), false)}`),
  ];
  for (const s of r.secoes) {
    linhas.push('', texto(s.titulo), texto(...s.colunas.map((c) => c.rotulo)));
    for (const l of s.linhas) linhas.push(linha(l.map((v, k) => ({ v, tipo: s.colunas[k].tipo }))));
    if (s.total) linhas.push(linha(s.total.map((v, k) => ({ v, tipo: s.colunas[k].tipo }))));
    if (s.nota) linhas.push(texto(s.nota));
  }
  return `﻿${linhas.join('\r\n')}\r\n`;
}
