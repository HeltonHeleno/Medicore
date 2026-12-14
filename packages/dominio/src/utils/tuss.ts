/**
 * Fase 45 (BL-14.3) — A tabela TUSS na memória: busca por código ou descrição (sem acento), a
 * conferência de um código e a leitura do CSV oficial (`codigo;descricao`). As mesmas funções no
 * navegador (amostra embutida) e na API (a versão importada no banco).
 */
import type { ProcedimentoTuss } from '../types/convenio';
import { normalizar } from './busca';

export interface TabelaTuss {
  versao: string;
  origem: string;
  codigos: readonly ProcedimentoTuss[];
  /** Descrições normalizadas, na mesma ordem. */
  indice: readonly string[];
  porCodigo: ReadonlyMap<string, ProcedimentoTuss>;
}

export const LIMITE_BUSCA_TUSS = 20;

/** Código TUSS de procedimento: 8 dígitos. */
export const codigoTussValido = (codigo: string): boolean => /^\d{8}$/.test(codigo);

export function montarTabelaTuss(
  versao: string,
  origem: string,
  codigos: readonly ProcedimentoTuss[],
): TabelaTuss {
  const ordenados = [...codigos].sort((a, b) => a.codigo.localeCompare(b.codigo));
  return {
    versao,
    origem,
    codigos: ordenados,
    indice: ordenados.map((c) => normalizar(c.descricao)),
    porCodigo: new Map(ordenados.map((c) => [c.codigo, c])),
  };
}

/** Código (começo) ou palavras da descrição; o código exato vem primeiro. */
export function buscarTuss(
  tabela: TabelaTuss,
  termo: string,
  limite = LIMITE_BUSCA_TUSS,
): ProcedimentoTuss[] {
  const t = normalizar(termo);
  if (!t) return [];
  const digitos = t.replace(/\D/g, '');
  const pareceCodigo = digitos.length >= 2 && digitos.length === t.replace(/[\s.-]/g, '').length;
  const palavras = t.split(' ');
  const achados: { c: ProcedimentoTuss; nota: number }[] = [];
  tabela.codigos.forEach((c, i) => {
    let nota: number | undefined;
    if (pareceCodigo) {
      if (c.codigo.startsWith(digitos)) nota = c.codigo === digitos ? 0 : 1;
    } else if (palavras.every((p) => tabela.indice[i]!.includes(p))) {
      nota = tabela.indice[i]!.startsWith(t) ? 2 : 3;
    }
    if (nota !== undefined) achados.push({ c, nota });
  });
  return achados
    .sort((a, b) => a.nota - b.nota || a.c.codigo.localeCompare(b.c.codigo))
    .slice(0, limite)
    .map((a) => a.c);
}

export interface LeituraCsvTuss {
  codigos: ProcedimentoTuss[];
  /** Linhas que não viraram código (cabeçalho, código inválido, sem descrição). */
  ignoradas: number;
}

/**
 * O CSV da tabela: `codigo;descricao` (vírgula também vale), com ou sem cabeçalho e aspas. Código
 * repetido: vale a última linha. O código pode vir com pontos e hífen (`1.01.01.01-2`).
 */
export function lerCsvTuss(texto: string): LeituraCsvTuss {
  const porCodigo = new Map<string, ProcedimentoTuss>();
  let ignoradas = 0;
  for (const bruta of texto.replace(/^﻿/, '').split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const separador = linha.includes(';') ? ';' : ',';
    const i = linha.indexOf(separador);
    const limpar = (s: string) =>
      s
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .replace(/""/g, '"')
        .trim();
    const codigo = i < 0 ? '' : limpar(linha.slice(0, i)).replace(/[.\-\s]/g, '');
    const descricao = i < 0 ? '' : limpar(linha.slice(i + 1));
    if (!codigoTussValido(codigo) || !descricao) {
      ignoradas++;
      continue;
    }
    porCodigo.set(codigo, { codigo, descricao });
  }
  return { codigos: [...porCodigo.values()], ignoradas };
}
