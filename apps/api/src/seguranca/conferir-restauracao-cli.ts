/**
 * Fase 30 (BL-04.4) — Linha de comando da conferência de restauração (`docs/OPERACAO.md`):
 *
 *   # na origem, no momento da cópia (ou logo depois da exportação):
 *   DATABASE_URL=… node dist/conferir-restauracao.js --salvar contagens.json
 *   # no banco restaurado, no ambiente isolado (com a mesma chave do KMS):
 *   DATABASE_URL=… KMS_CHAVE=… CHAVE_DADOS_CIFRADA=… node dist/conferir-restauracao.js --esperado contagens.json
 *
 * Sai com código 1 se algo não conferir.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { conectar, desconectar } from '../banco/conexao';
import { carregarChaves } from './chaves';
import { conferirRestauracao, contarTabelas } from './conferir-restauracao';

// Linha de comando: exercitada no ensaio de restauração (teste próprio), não pelo Vitest.
/* v8 ignore start */
{
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Defina DATABASE_URL (o banco a conferir).');
    process.exit(2);
  }
  const argumento = (nome: string) => {
    const i = process.argv.indexOf(nome);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const banco = conectar(url, 2);
  try {
    const salvar = argumento('--salvar');
    if (salvar) {
      writeFileSync(salvar, `${JSON.stringify(await contarTabelas(banco), null, 2)}\n`);
      console.log(`Contagens gravadas em ${salvar}.`);
    } else {
      const origem = await carregarChaves({
        KMS_CHAVE: process.env.KMS_CHAVE || undefined,
        CHAVE_DADOS_CIFRADA: process.env.CHAVE_DADOS_CIFRADA || undefined,
        CHAVE_DADOS: process.env.CHAVE_DADOS || undefined,
      });
      const esperado = argumento('--esperado');
      const r = await conferirRestauracao(
        banco,
        esperado ? JSON.parse(readFileSync(esperado, 'utf8')) : undefined,
      );
      console.log(JSON.stringify({ chave: origem, ...r }, null, 2));
      process.exitCode = r.ok ? 0 : 1;
    }
  } finally {
    await desconectar(banco);
  }
}
/* v8 ignore stop */
