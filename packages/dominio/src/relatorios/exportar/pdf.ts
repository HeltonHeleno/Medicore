/**
 * BL-40.6 — PDF do relatório (A4 deitado), escrito à mão: Helvetica com a codificação WinAnsi, que
 * tem os acentos do português. Cabeçalho com os filtros e a data de geração; tabelas que continuam
 * na página seguinte com o cabeçalho repetido; "Página n de N" no rodapé.
 */
import { trl } from '../../i18n/pt-BR/relatorios';
import type { Relatorio, SecaoRelatorio, TipoValor } from '../../types';
import { formatarGeradoEm, formatarValor } from '../formatar';

const LARGURA = 842;
const ALTURA = 595;
const MARGEM = 36;
const UTIL = LARGURA - 2 * MARGEM;
const CORPO = 8.5;
const LINHA = 13;

// Larguras (milésimos do corpo) da Helvetica e da Helvetica-Bold, de 32 (espaço) a 126 (~).
const REG =
  '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'
    .split(',')
    .map(Number);
const NEG =
  '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'
    .split(',')
    .map(Number);
const LARGOS: Record<string, number> = { '—': 1000, '…': 1000, '–': 556, '•': 350 };

/** Largura do texto em pontos. Letra acentuada conta como a letra sem acento. */
export function larguraTexto(texto: string, tamanho: number, negrito = false): number {
  const t = negrito ? NEG : REG;
  let soma = 0;
  for (const ch of texto) {
    const base = ch.normalize('NFD')[0];
    const cod = base.charCodeAt(0);
    soma += LARGOS[ch] ?? (cod >= 32 && cod <= 126 ? t[cod - 32] : 556);
  }
  return (soma * tamanho) / 1000;
}

// Unicode → WinAnsi (cp1252) nos pontos de 0x80 a 0x9F; o resto do Latin-1 é igual.
const WIN: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  ƒ: 0x83,
  '„': 0x84,
  '…': 0x85,
  '†': 0x86,
  '‡': 0x87,
  ˆ: 0x88,
  '‰': 0x89,
  Š: 0x8a,
  '‹': 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  '˜': 0x98,
  '™': 0x99,
  š: 0x9a,
  '›': 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
  '−': 0x2d,
};

/** Texto → string literal do PDF em WinAnsi (o que não existe lá vira `?`). */
export function literalPdf(texto: string): string {
  let r = '';
  for (const ch of texto) {
    const cod = ch.codePointAt(0)!;
    const b = WIN[ch] ?? ((cod >= 32 && cod <= 126) || (cod >= 0xa0 && cod <= 0xff) ? cod : 0x3f);
    if (b === 0x28 || b === 0x29 || b === 0x5c) r += `\\${String.fromCharCode(b)}`;
    else if (b < 32 || b > 126) r += `\\${b.toString(8).padStart(3, '0')}`;
    else r += String.fromCharCode(b);
  }
  return `(${r})`;
}

/** Corta o texto com reticências para caber na largura. */
export function caber(texto: string, largura: number, tamanho: number, negrito = false): string {
  if (larguraTexto(texto, tamanho, negrito) <= largura) return texto;
  let t = texto;
  while (t.length > 1 && larguraTexto(`${t}…`, tamanho, negrito) > largura) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Quebra em linhas por palavra (para os cabeçalhos das colunas e as notas). */
export function quebrar(
  texto: string,
  largura: number,
  tamanho: number,
  negrito = false,
): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/)) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (atual && larguraTexto(tentativa, tamanho, negrito) > largura) {
      linhas.push(atual);
      atual = palavra;
    } else atual = tentativa;
  }
  if (atual) linhas.push(atual);
  return linhas.map((l) => caber(l, largura, tamanho, negrito));
}

const numerico = (tipo: TipoValor) => tipo !== 'texto' && tipo !== 'data';

class Paginas {
  readonly paginas: string[][] = [];
  y = 0;
  constructor() {
    this.nova();
  }
  get atual() {
    return this.paginas[this.paginas.length - 1];
  }
  nova() {
    this.paginas.push([]);
    this.y = ALTURA - MARGEM;
  }
  /** Quebra a página se não couber `altura`. */
  garantir(altura: number): boolean {
    if (this.y - altura < MARGEM + 18) {
      this.nova();
      return true;
    }
    return false;
  }
  texto(x: number, y: number, t: string, tamanho: number, negrito = false, cinza = false) {
    this.atual.push(
      `BT ${cinza ? '0.35 g ' : ''}/${negrito ? 'F2' : 'F1'} ${tamanho} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${literalPdf(t)} Tj ET${cinza ? ' 0 g' : ''}`,
    );
  }
  retangulo(x: number, y: number, l: number, a: number, cinza: number) {
    this.atual.push(
      `${cinza} g ${x.toFixed(2)} ${y.toFixed(2)} ${l.toFixed(2)} ${a.toFixed(2)} re f 0 g`,
    );
  }
  linha(x1: number, y1: number, x2: number, y2: number) {
    this.atual.push(`0.75 G 0.5 w ${x1} ${y1.toFixed(2)} m ${x2} ${y2.toFixed(2)} l S 0 G`);
  }
}

function larguraColunas(s: SecaoRelatorio): number[] {
  const textos = (k: number) => [
    ...s.linhas.map((l) => formatarValor(l[k], s.colunas[k].tipo)),
    ...(s.total ? [formatarValor(s.total[k], s.colunas[k].tipo)] : []),
  ];
  const desejadas = s.colunas.map((c, k) => {
    const conteudo = Math.max(0, ...textos(k).map((t) => larguraTexto(t, CORPO)));
    // O cabeçalho pode quebrar em linhas: conta a maior palavra e metade do texto.
    const palavra = Math.max(...c.rotulo.split(/\s+/).map((p) => larguraTexto(p, CORPO, true)));
    const cabecalho = Math.max(palavra, larguraTexto(c.rotulo, CORPO, true) / 2);
    return Math.min(c.tipo === 'texto' ? 320 : 120, Math.max(conteudo, cabecalho)) + 10;
  });
  const total = desejadas.reduce((a, b) => a + b, 0);
  if (total <= UTIL) return desejadas;
  // Não cabe: encolhe as colunas de texto (as numéricas ficam).
  const fixas = desejadas.reduce((a, w, k) => a + (s.colunas[k].tipo === 'texto' ? 0 : w), 0);
  const deTexto = total - fixas;
  const fator = Math.max(0.2, (UTIL - fixas) / deTexto);
  return desejadas.map((w, k) => (s.colunas[k].tipo === 'texto' ? w * fator : w));
}

function desenharSecao(pg: Paginas, s: SecaoRelatorio) {
  const larguras = larguraColunas(s);
  const xs = larguras.map((_, k) => MARGEM + larguras.slice(0, k).reduce((a, b) => a + b, 0));
  const cabecalhos = s.colunas.map((c, k) => quebrar(c.rotulo, larguras[k] - 8, CORPO, true));
  const alturaCab = Math.max(...cabecalhos.map((l) => l.length)) * 10 + 6;

  const cabecalho = () => {
    pg.retangulo(
      MARGEM,
      pg.y - alturaCab,
      larguras.reduce((a, b) => a + b, 0),
      alturaCab,
      0.92,
    );
    cabecalhos.forEach((linhas, k) =>
      linhas.forEach((l, i) => {
        const w = larguraTexto(l, CORPO, true);
        const x = numerico(s.colunas[k].tipo) ? xs[k] + larguras[k] - 4 - w : xs[k] + 4;
        pg.texto(x, pg.y - 11 - i * 10, l, CORPO, true);
      }),
    );
    pg.y -= alturaCab;
  };
  const linha = (valores: (string | number | null)[], negrito: boolean) => {
    if (pg.garantir(LINHA)) cabecalho();
    valores.forEach((v, k) => {
      const t = caber(formatarValor(v, s.colunas[k].tipo), larguras[k] - 8, CORPO, negrito);
      const w = larguraTexto(t, CORPO, negrito);
      const x = numerico(s.colunas[k].tipo) ? xs[k] + larguras[k] - 4 - w : xs[k] + 4;
      pg.texto(x, pg.y - 9.5, t, CORPO, negrito);
    });
    pg.y -= LINHA;
    pg.linha(MARGEM, pg.y, MARGEM + larguras.reduce((a, b) => a + b, 0), pg.y);
  };

  pg.garantir(22 + alturaCab + LINHA * 2);
  pg.texto(MARGEM, pg.y - 12, s.titulo, 11, true);
  pg.y -= 20;
  cabecalho();
  if (s.linhas.length === 0) {
    pg.texto(MARGEM + 4, pg.y - 10, trl.tela.semDados, CORPO, false, true);
    pg.y -= LINHA;
  }
  for (const l of s.linhas) linha(l, false);
  if (s.total) linha(s.total, true);
  if (s.nota) {
    for (const l of quebrar(s.nota, UTIL, 8)) {
      pg.garantir(11);
      pg.texto(MARGEM, pg.y - 10, l, 8, false, true);
      pg.y -= 11;
    }
  }
  pg.y -= 12;
}

export function relatorioEmPdf(r: Relatorio): Uint8Array {
  const a = trl.arquivo;
  const pg = new Paginas();
  pg.texto(MARGEM, pg.y - 10, a.cabecalho, 9, false, true);
  pg.texto(MARGEM, pg.y - 30, r.titulo, 16, true);
  pg.y -= 46;
  const info = [
    ...r.filtros.map((f) => `${f.rotulo}: ${f.valor}`),
    `${a.geradoEm}: ${formatarGeradoEm(r.geradoEm)}`,
  ].join('   ·   ');
  for (const l of quebrar(info, UTIL, 9)) {
    pg.texto(MARGEM, pg.y, l, 9);
    pg.y -= 12;
  }
  pg.y -= 8;

  // Resumo: cartões em linha, quatro por fileira.
  const porFileira = 4;
  const lc = UTIL / porFileira;
  r.resumo.forEach((i, k) => {
    if (k % porFileira === 0) {
      if (k > 0) pg.y -= 34;
      pg.garantir(34);
    }
    const x = MARGEM + (k % porFileira) * lc;
    pg.texto(x, pg.y - 10, caber(i.rotulo, lc - 10, 8), 8, false, true);
    pg.texto(x, pg.y - 25, formatarValor(i.valor, i.tipo), 13, true);
  });
  pg.y -= 46;

  for (const s of r.secoes) desenharSecao(pg, s);

  // Rodapé, agora que se sabe o total de páginas.
  const n = pg.paginas.length;
  pg.paginas.forEach((cmds, k) => {
    const rodape = a.pagina(k + 1, n);
    cmds.push(
      `BT 0.35 g /F1 8 Tf ${MARGEM} 20 Td ${literalPdf(r.titulo)} Tj ET 0 g`,
      `BT 0.35 g /F1 8 Tf ${(LARGURA - MARGEM - larguraTexto(rodape, 8)).toFixed(2)} 20 Td ${literalPdf(rodape)} Tj ET 0 g`,
    );
  });

  // Objetos: 1 catálogo, 2 páginas, 3 e 4 fontes, depois página e conteúdo de cada uma.
  const objetos: string[] = [];
  const kids = pg.paginas.map((_, k) => `${5 + 2 * k} 0 R`).join(' ');
  objetos.push('<< /Type /Catalog /Pages 2 0 R >>');
  objetos.push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  objetos.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objetos.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );
  pg.paginas.forEach((cmds, k) => {
    const conteudo = cmds.join('\n');
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * k} 0 R >>`,
    );
    objetos.push(`<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`);
  });
  const titulo = `<< /Title ${literalPdf(r.titulo)} /Producer (MediCore) >>`;
  objetos.push(titulo);

  // O conteúdo já está em bytes de 0 a 255 (WinAnsi escapado), então 1 caractere = 1 byte.
  let saida = '%PDF-1.4\n%âãÏÓ\n';
  const posicoes: number[] = [];
  objetos.forEach((o, k) => {
    posicoes.push(saida.length);
    saida += `${k + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = saida.length;
  saida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const p of posicoes) saida += `${String(p).padStart(10, '0')} 00000 n \n`;
  saida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info ${objetos.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(saida.length);
  for (let i = 0; i < saida.length; i++) bytes[i] = saida.charCodeAt(i) & 0xff;
  return bytes;
}
