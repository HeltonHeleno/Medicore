/**
 * Fase 35 (BL-23.1) — Importa uma versão nova da CID-10 do DATASUS no banco.
 * Uso: `npm run cid10:importar -w @medicore/api -- <pasta com os CSV> "<versão>"`
 *   (com `DATABASE_URL_MIGRACAO` ou `DATABASE_URL`, o usuário dono das tabelas)
 * A pasta tem os 4 arquivos do DATASUS (Latin-1): CID-10-CAPITULOS.CSV, CID-10-GRUPOS.CSV,
 * CID-10-CATEGORIAS.CSV e CID-10-SUBCATEGORIAS.CSV. Rodar de novo não muda nada; os códigos
 * que saírem ficam fora de uso (não são apagados). Reinicie a API para ela carregar a versão.
 */
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { compactarDatasus } from '@medicore/dominio/utils/cid10-datasus';
import { importarCid10 } from './cid10';
import { conectar, desconectar } from './conexao';

/* v8 ignore start */
const [pasta, versao] = process.argv.slice(2);
const url = process.env.DATABASE_URL_MIGRACAO || process.env.DATABASE_URL;
if (!pasta || !versao || !url) {
  console.error(
    'Uso: cid10:importar <pasta com os CSV> "<versão>" (com DATABASE_URL_MIGRACAO ou DATABASE_URL)',
  );
  process.exit(2);
}
const ler = (nome: string) => new TextDecoder('latin1').decode(readFileSync(join(pasta, nome)));
const tabela = compactarDatasus(versao, {
  capitulos: ler('CID-10-CAPITULOS.CSV'),
  grupos: ler('CID-10-GRUPOS.CSV'),
  categorias: ler('CID-10-CATEGORIAS.CSV'),
  subcategorias: ler('CID-10-SUBCATEGORIAS.CSV'),
});
const banco = conectar(url, 1);
try {
  const r = await importarCid10(banco, tabela, `datasus:${basename(pasta)}`);
  console.log(`CID-10 ${r.versao}: ${r.codigos} códigos importados; ${r.fora} fora de uso.`);
} finally {
  await desconectar(banco);
}
/* v8 ignore stop */
