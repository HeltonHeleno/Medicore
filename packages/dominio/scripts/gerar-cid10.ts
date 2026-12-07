/**
 * Fase 35 (BL-23.1, D40) — Gera `src/dados/cid10.json` a partir dos 4 arquivos CSV da CID-10 do
 * DATASUS (Latin-1), no formato compacto que o navegador carrega sob demanda e que a API importa
 * no banco quando ele ainda não tem nenhuma versão.
 *
 * Uso: node scripts/gerar-cid10.ts <pasta com os CSV> "<versão>"
 *   ex.: node scripts/gerar-cid10.ts ~/Downloads/CID10CSV "DATASUS CID-10 2008"
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compactarDatasus } from '../src/utils/cid10-datasus.ts';

const [pasta, versao] = process.argv.slice(2);
if (!pasta || !versao) {
  console.error('Uso: node scripts/gerar-cid10.ts <pasta com os CSV> "<versão>"');
  process.exit(1);
}
const ler = (nome: string) => new TextDecoder('latin1').decode(readFileSync(join(pasta, nome)));
const tabela = compactarDatasus(versao, {
  capitulos: ler('CID-10-CAPITULOS.CSV'),
  grupos: ler('CID-10-GRUPOS.CSV'),
  categorias: ler('CID-10-CATEGORIAS.CSV'),
  subcategorias: ler('CID-10-SUBCATEGORIAS.CSV'),
});
writeFileSync(
  join(import.meta.dirname, '..', 'src', 'dados', 'cid10.json'),
  JSON.stringify(tabela),
);
console.log(`${versao}: ${tabela.capitulos.length} capítulos, ${tabela.codigos.length} códigos.`);
