/**
 * Fase 45 (BL-14.3) — Importa a tabela TUSS oficial da ANS no banco.
 * Uso: `npm run tuss:importar -w @medicore/api -- <arquivo.csv> "<versão>" [latin1]`
 *   (com `DATABASE_URL_MIGRACAO` ou `DATABASE_URL`, o usuário dono das tabelas)
 * O arquivo tem `codigo;descricao` (com ou sem cabeçalho; vírgula também vale). Rodar de novo não
 * muda nada; os códigos que saírem ficam fora de uso. Reinicie a API para ela carregar a versão.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { lerCsvTuss } from '@medicore/dominio/utils/tuss';
import { conectar, desconectar } from './conexao';
import { importarTuss } from './tuss';

/* v8 ignore start */
const [arquivo, versao, codificacao] = process.argv.slice(2);
const url = process.env.DATABASE_URL_MIGRACAO || process.env.DATABASE_URL;
if (!arquivo || !versao || !url) {
  console.error(
    'Uso: tuss:importar <arquivo.csv> "<versão>" [latin1] (com DATABASE_URL_MIGRACAO ou DATABASE_URL)',
  );
  process.exit(2);
}
const texto = new TextDecoder(codificacao === 'latin1' ? 'latin1' : 'utf-8').decode(
  readFileSync(arquivo),
);
const { codigos, ignoradas } = lerCsvTuss(texto);
if (codigos.length === 0) {
  console.error('Nenhum código TUSS válido no arquivo (esperado: codigo;descricao).');
  process.exit(1);
}
const banco = conectar(url, 1);
try {
  const r = await importarTuss(banco, versao, codigos, `ans:${basename(arquivo)}`);
  console.log(
    `TUSS ${r.versao}: ${r.codigos} códigos importados; ${r.fora} fora de uso; ${ignoradas} linhas ignoradas.`,
  );
} finally {
  await desconectar(banco);
}
/* v8 ignore stop */
