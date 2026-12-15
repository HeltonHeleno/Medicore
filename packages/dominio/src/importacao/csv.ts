/**
 * Fase 47 (BL-16) — Ler e escrever CSV.
 *
 * - Leitura: aceita `;` (Excel em português) ou `,` (detectado no cabeçalho), aspas com `""`,
 *   quebra de linha dentro de aspas, `\r\n` ou `\n` e o BOM do UTF-8.
 * - Escrita: como os relatórios (R-RL2 da D41): UTF-8 com BOM, `;`, `\r\n`, e o apóstrofo que
 *   impede o Excel de ler `=…` como fórmula.
 */
import { celulaCsv } from '../relatorios/exportar/csv';
import type { ArquivoCsv } from '../types/importacao';

export const MIME_CSV = 'text/csv;charset=utf-8';

/** `;` ou `,`: o que aparece mais vezes fora de aspas na primeira linha. */
export function separadorDe(texto: string): ';' | ',' {
  let pv = 0;
  let vg = 0;
  let aspas = false;
  for (const c of texto) {
    if (c === '"') aspas = !aspas;
    else if (!aspas && (c === '\n' || c === '\r')) break;
    else if (!aspas && c === ';') pv++;
    else if (!aspas && c === ',') vg++;
  }
  return vg > pv ? ',' : ';';
}

/** As linhas do arquivo, cada uma com as células (sem as aspas). Linhas vazias saem como `[]`. */
export function lerCsv(texto: string): string[][] {
  const t = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  const sep = separadorDe(t);
  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = '';
  let aspas = false;
  let i = 0;
  const fecharLinha = () => {
    linha.push(celula);
    linhas.push(linha.length === 1 && linha[0] === '' ? [] : linha);
    linha = [];
    celula = '';
  };
  while (i < t.length) {
    const c = t[i];
    if (aspas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          celula += '"';
          i += 2;
          continue;
        }
        aspas = false;
      } else {
        celula += c;
      }
      i++;
      continue;
    }
    if (c === '"' && celula === '') aspas = true;
    else if (c === sep) {
      linha.push(celula);
      celula = '';
    } else if (c === '\r' && t[i + 1] === '\n') {
      fecharLinha();
      i++;
    } else if (c === '\n' || c === '\r') fecharLinha();
    else celula += c;
    i++;
  }
  if (celula !== '' || linha.length > 0) fecharLinha();
  return linhas;
}

/** Para comparar cabeçalhos: sem acento, minúsculo, só letras e números. */
export const normalizarCabecalho = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/** As linhas em CSV para o Excel (com BOM). `texto` diz, por coluna, se o valor é texto. */
export function escreverCsv(linhas: readonly (readonly string[])[]): string {
  return `﻿${linhas.map((l) => l.map((c) => celulaCsv(c)).join(';')).join('\r\n')}\r\n`;
}

export const arquivoCsv = (nome: string, linhas: readonly (readonly string[])[]): ArquivoCsv => ({
  nome,
  tipoMime: MIME_CSV,
  conteudo: new TextEncoder().encode(escreverCsv(linhas)),
});

/**
 * O texto de um arquivo enviado: UTF-8 (com ou sem BOM) e, se não for, Windows-1252 (o "CSV" do
 * Excel em português salva assim).
 */
export function decodificarArquivo(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
