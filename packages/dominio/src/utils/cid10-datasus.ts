/**
 * Fase 35 (BL-23.1) — Lê os 4 arquivos CSV da CID-10 do DATASUS (capítulos, grupos, categorias
 * e subcategorias; `;`, já decodificados de Latin-1) e monta o formato compacto da tabela.
 * Usado pelo gerador de `dados/cid10.json` e pela importação de uma versão nova na API.
 *
 * Marcas de cada código: `c` categoria com subcategorias (não se usa sozinha), `F`/`M` restrição
 * de sexo (RESTRSEXO), `*` asterisco (manifestação), `+` cruz (etiologia).
 */
import type { TabelaCidCompacta } from './cid10';

export interface ArquivosDatasus {
  capitulos: string;
  grupos: string;
  categorias: string;
  subcategorias: string;
}

const linhas = (csv: string): string[][] =>
  csv
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => l.split(';').map((c) => c.trim()));

const comPonto = (c: string) => (c.length === 4 ? `${c.slice(0, 3)}.${c.slice(3)}` : c);

export function compactarDatasus(versao: string, a: ArquivosDatasus): TabelaCidCompacta {
  const capitulos = linhas(a.capitulos).map(
    ([n, inicio, fim, descricao]) =>
      [Number(n), inicio!, fim!, descricao!.replace(/^Capítulo [IVXL]+ - /, '')] as [
        number,
        string,
        string,
        string,
      ],
  );
  const grupos = linhas(a.grupos).map(
    ([inicio, fim, descricao]) => [inicio!, fim!, descricao!] as [string, string, string],
  );
  const subcategorias = new Map(
    linhas(a.subcategorias).map(([cod, classif, sexo, , descricao]) => [
      cod!,
      { descricao: descricao!, marcas: `${sexo ?? ''}${classif ?? ''}` },
    ]),
  );
  const porCategoria = new Map<string, string[]>();
  for (const cod of subcategorias.keys())
    if (cod.length === 4)
      porCategoria.set(cod.slice(0, 3), [...(porCategoria.get(cod.slice(0, 3)) ?? []), cod]);

  const codigos: TabelaCidCompacta['codigos'] = [];
  const item = (codigo: string, descricao: string, marcas: string) =>
    codigos.push(marcas ? [codigo, descricao, marcas] : [codigo, descricao]);
  for (const [cat, classif, descricao] of linhas(a.categorias)) {
    const propria = subcategorias.get(cat!);
    if (propria) item(cat!, propria.descricao, propria.marcas);
    else item(cat!, descricao!, `c${classif ?? ''}`);
    for (const sub of porCategoria.get(cat!) ?? []) {
      const s = subcategorias.get(sub)!;
      item(comPonto(sub), s.descricao, s.marcas);
    }
  }
  const escolhiveis = codigos.filter((c) => !c[2]?.includes('c')).length;
  if (escolhiveis !== subcategorias.size)
    throw new Error(`CID-10: ${subcategorias.size - escolhiveis} subcategorias sem categoria`);
  return { versao, capitulos, grupos, codigos };
}
