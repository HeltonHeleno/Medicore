/**
 * Fase 30 (BL-04.2, D33, D23) — De onde vem a chave dos campos cifrados.
 *
 * - **Produção:** cifragem de envelope. A chave de dados (32 bytes) fica guardada cifrada pela
 *   chave do Cloud KMS (`CHAVE_DADOS_CIFRADA`); na subida, a API pede ao KMS para abri-la, com a
 *   conta de serviço do Cloud Run (servidor de metadados). A chave do KMS nunca sai do KMS, e
 *   revogar o acesso da conta de serviço basta para nenhuma instância nova conseguir ler os campos.
 * - **Homologação e demonstração:** o mesmo, ou `CHAVE_DADOS` (base64) do Secret Manager.
 * - **Desenvolvimento e testes:** sem nada, a chave de desenvolvimento (`cifra.ts`).
 */
import type { Config } from '../config';
import { definirChaveMestra, usarChaveDeDesenvolvimento } from './cifra';

const METADADOS_TOKEN =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';

export class ErroChave extends Error {
  constructor(etapa: string, status?: number) {
    super(`Não foi possível abrir a chave de dados (${etapa}${status ? `, HTTP ${status}` : ''}).`);
    this.name = 'ErroChave';
  }
}

/** Abre a chave de dados com o Cloud KMS (`projects/…/cryptoKeys/…:decrypt`). */
export async function abrirComKms(
  kmsChave: string,
  cifrada: string,
  buscar: typeof fetch = fetch,
): Promise<Buffer> {
  const token = await buscar(METADADOS_TOKEN, { headers: { 'Metadata-Flavor': 'Google' } });
  if (!token.ok) throw new ErroChave('token da conta de serviço', token.status);
  const { access_token } = (await token.json()) as { access_token: string };
  const r = await buscar(`https://cloudkms.googleapis.com/v1/${kmsChave}:decrypt`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ciphertext: cifrada }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new ErroChave('Cloud KMS', r.status);
  const { plaintext } = (await r.json()) as { plaintext: string };
  return Buffer.from(plaintext, 'base64');
}

export type OrigemDaChave = 'kms' | 'variavel' | 'desenvolvimento';

/** Define a chave mestra conforme a configuração (a validação já garantiu o que cada ambiente pede). */
export async function carregarChaves(
  c: Pick<Config, 'KMS_CHAVE' | 'CHAVE_DADOS_CIFRADA' | 'CHAVE_DADOS'>,
  buscar: typeof fetch = fetch,
): Promise<OrigemDaChave> {
  if (c.KMS_CHAVE && c.CHAVE_DADOS_CIFRADA) {
    definirChaveMestra(await abrirComKms(c.KMS_CHAVE, c.CHAVE_DADOS_CIFRADA, buscar));
    return 'kms';
  }
  if (c.CHAVE_DADOS) {
    definirChaveMestra(Buffer.from(c.CHAVE_DADOS, 'base64'));
    return 'variavel';
  }
  usarChaveDeDesenvolvimento();
  return 'desenvolvimento';
}
