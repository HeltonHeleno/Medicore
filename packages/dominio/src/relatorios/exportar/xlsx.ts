/**
 * BL-40.6 — Pasta de trabalho do Excel (.xlsx, Office Open XML): a aba "Resumo" com o cabeçalho e os
 * indicadores, e uma aba por tabela. Números ficam como número; datas como data do Excel.
 */
import { trl } from '../../i18n/pt-BR/relatorios';
import type { Relatorio, TipoValor, ValorCelula } from '../../types';
import { formatarGeradoEm } from '../formatar';
import { criarZip } from './zip';

/** Estilos: 0 normal, 1 negrito, 2 data (dd/mm/aaaa), 3 negrito grande (título), 4 porcentagem. */
const NORMAL = 0;
const NEGRITO = 1;
const DATA = 2;
const TITULO = 3;
const PORCENTO = 4;

/** Escapa para XML e tira os caracteres de controle que o XML não aceita. */
export const xml = (texto: string) =>
  texto
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Nome de aba: até 31 caracteres, sem `[]:*?/\`, sem repetir. */
export function nomeDeAba(titulo: string, usados: Set<string>): string {
  const base =
    titulo
      .replace(/[[\]:*?/\\]/g, ' ')
      .trim()
      .slice(0, 31) || 'Tabela';
  let nome = base;
  for (let n = 2; usados.has(nome.toLowerCase()); n++) {
    const sufixo = ` (${n})`;
    nome = `${base.slice(0, 31 - sufixo.length)}${sufixo}`;
  }
  usados.add(nome.toLowerCase());
  return nome;
}

/** Coluna 0 → A, 26 → AA. */
export function letraDaColuna(n: number): string {
  let s = '';
  let k = n + 1;
  while (k > 0) {
    const r = (k - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    k = Math.floor((k - 1) / 26);
  }
  return s;
}

/** `AAAA-MM-DD` → número de série do Excel (dias desde 30/12/1899). */
export function serieExcel(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

interface Celula {
  v: ValorCelula;
  tipo?: TipoValor;
  estilo?: number;
}

function celulaXml(c: Celula, ref: string): string {
  if (c.v === null || c.v === undefined || c.v === '') {
    return c.estilo ? `<c r="${ref}" s="${c.estilo}"/>` : '';
  }
  if (typeof c.v === 'number') {
    const estilo = c.estilo || (c.tipo === 'percentual' ? PORCENTO : 0);
    return `<c r="${ref}"${estilo ? ` s="${estilo}"` : ''}><v>${c.v}</v></c>`;
  }
  if (c.tipo === 'data' && /^\d{4}-\d{2}-\d{2}$/.test(c.v)) {
    return `<c r="${ref}" s="${DATA}"><v>${serieExcel(c.v)}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr"${c.estilo ? ` s="${c.estilo}"` : ''}><is><t xml:space="preserve">${xml(c.v)}</t></is></c>`;
}

function abaXml(linhas: Celula[][]): string {
  const larguras: number[] = [];
  for (const l of linhas) {
    l.forEach((c, k) => {
      const n = c.v === null ? 0 : c.tipo === 'data' ? 10 : String(c.v).length;
      larguras[k] = Math.min(60, Math.max(larguras[k] ?? 8, n + 2));
    });
  }
  const cols = larguras
    .map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`)
    .join('');
  const corpo = linhas
    .map((l, i) => {
      const celulas = l.map((c, k) => celulaXml(c, `${letraDaColuna(k)}${i + 1}`)).join('');
      return `<row r="${i + 1}">${celulas}</row>`;
    })
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    (cols ? `<cols>${cols}</cols>` : '') +
    `<sheetData>${corpo}</sheetData></worksheet>`
  );
}

const ESTILOS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>' +
  '<numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/></numFmts>' +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="14"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

export function relatorioEmXlsx(r: Relatorio, quando = new Date()): Uint8Array {
  const a = trl.arquivo;
  const texto = (v: string, estilo = NORMAL): Celula => ({ v, tipo: 'texto', estilo });
  const abas: { nome: string; linhas: Celula[][] }[] = [];
  const usados = new Set<string>();

  abas.push({
    nome: nomeDeAba(a.resumo, usados),
    linhas: [
      [texto(r.titulo, TITULO)],
      [texto(a.cabecalho)],
      ...r.filtros.map((f) => [texto(f.rotulo, NEGRITO), texto(f.valor)]),
      [texto(a.geradoEm, NEGRITO), texto(formatarGeradoEm(r.geradoEm))],
      [],
      ...r.resumo.map((i) => [texto(i.rotulo, NEGRITO), { v: i.valor, tipo: i.tipo }]),
    ],
  });
  for (const s of r.secoes) {
    const linhas: Celula[][] = [
      [texto(s.titulo, TITULO)],
      s.colunas.map((c) => texto(c.rotulo, NEGRITO)),
      ...s.linhas.map((l) => l.map((v, k) => ({ v, tipo: s.colunas[k].tipo }))),
    ];
    if (s.total) {
      linhas.push(
        s.total.map((v, k) => ({ v, tipo: s.colunas[k].tipo, estilo: k === 0 ? NEGRITO : NORMAL })),
      );
    }
    if (s.nota) linhas.push([], [texto(s.nota)]);
    abas.push({ nome: nomeDeAba(s.titulo, usados), linhas });
  }

  const utf8 = new TextEncoder();
  const sheets = abas
    .map((x, k) => `<sheet name="${xml(x.nome)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`)
    .join('');
  const relsAbas = abas
    .map(
      (_, k) =>
        `<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${k + 1}.xml"/>`,
    )
    .join('');
  const tiposAbas = abas
    .map(
      (_, k) =>
        `<Override PartName="/xl/worksheets/sheet${k + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');
  const arquivos: [string, string][] = [
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        tiposAbas +
        '</Types>',
    ],
    [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    ],
    [
      'xl/workbook.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets>${sheets}</sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        relsAbas +
        `<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        '</Relationships>',
    ],
    ['xl/styles.xml', ESTILOS],
    ...abas.map((x, k): [string, string] => [`xl/worksheets/sheet${k + 1}.xml`, abaXml(x.linhas)]),
  ];
  return criarZip(
    arquivos.map(([nome, conteudo]) => ({ nome, conteudo: utf8.encode(conteudo) })),
    quando,
  );
}
