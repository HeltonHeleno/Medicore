/**
 * Fase 24 (24.2.6) — Aplica as migrações de `drizzle/`. Idempotente: rodar de novo não muda nada.
 * Uso: `npm run db:migrar` (com `DATABASE_URL_MIGRACAO` ou `DATABASE_URL`).
 */
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { carregarChaves } from '../seguranca/chaves';
import { cifrarDadosExistentes } from '../seguranca/cifrar-existentes';
import { garantirCid10 } from './cid10';
import { garantirTuss } from './tuss';
import { conectar, desconectar } from './conexao';

/** `apps/api/drizzle`, tanto rodando de `src/banco/` (tsx) quanto de `dist/` (build). */
export const PASTA_MIGRACOES = fileURLToPath(
  new URL(import.meta.url.includes('/dist/') ? '../drizzle' : '../../drizzle', import.meta.url),
);

export async function migrar(url: string, pasta = PASTA_MIGRACOES): Promise<void> {
  const banco = conectar(url, 1);
  try {
    await migrate(banco, { migrationsFolder: pasta });
    // Fase 35 (BL-23.1): num banco sem CID-10, a versão que vem com o sistema (idempotente).
    await garantirCid10(banco);
    // Fase 45: a amostra da TUSS num banco sem nenhuma versão.
    await garantirTuss(banco);
  } finally {
    await desconectar(banco);
  }
}

// Linha de comando (`npm run db:…`): exercitada pela CI e pelo Docker Compose, não pelo Vitest.
/* v8 ignore start */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const url = process.env.DATABASE_URL_MIGRACAO || process.env.DATABASE_URL;
  if (!url) {
    console.error('Defina DATABASE_URL_MIGRACAO (ou DATABASE_URL).');
    process.exit(2);
  }
  await migrar(url);
  console.log('Migrações aplicadas.');
  // Fase 30 (30.2.2): cifra o que ainda estiver em texto aberto (idempotente).
  const origem = await carregarChaves({
    KMS_CHAVE: process.env.KMS_CHAVE || undefined,
    CHAVE_DADOS_CIFRADA: process.env.CHAVE_DADOS_CIFRADA || undefined,
    CHAVE_DADOS: process.env.CHAVE_DADOS || undefined,
  });
  const banco = conectar(url, 1);
  try {
    const cifrados = await cifrarDadosExistentes(banco);
    console.log(`Campos cifrados (chave: ${origem}):`, cifrados);
  } finally {
    await desconectar(banco);
  }
}
/* v8 ignore stop */
