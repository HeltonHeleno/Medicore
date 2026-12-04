/**
 * Fase 30 (BL-04.3, D33) — Cópia diária do banco para fora da instância: um bucket do Cloud
 * Storage **em outro projeto**, em São Paulo, com bloqueio de retenção de 35 dias
 * (`docs/OPERACAO.md`). O PITR de 7 dias é do próprio Cloud SQL.
 *
 * A rotina `copia` (uma vez por dia, pela tabela `rotinas`):
 * 1. confere a exportação do dia anterior: se falhou ou não aconteceu, vira um evento no
 *    monitoramento (o alerta de falha do D33);
 * 2. pede ao Cloud SQL a exportação de hoje (`gs://bucket/<ambiente>/<dia>.sql.gz`). O nome tem a
 *    data: com o bloqueio de retenção, um arquivo não pode ser sobrescrito.
 *
 * Usa a conta de serviço do Cloud Run (servidor de metadados), com um papel que só exporta.
 */
const METADADOS_TOKEN =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const SQLADMIN = 'https://sqladmin.googleapis.com/v1';

export interface ConfigCopia {
  /** `gs://medicore-copias-hml` (bucket do outro projeto). */
  bucket: string;
  /** `projeto:regiao:instancia` (o mesmo do `--add-cloudsql-instances`). */
  instancia: string;
  /** O banco deste ambiente (`medicore_homologacao`). */
  banco: string;
  ambiente: string;
}

export class ErroCopia extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroCopia';
  }
}

interface Operacao {
  name: string;
  operationType: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | string;
  insertTime?: string;
  error?: { errors?: { message?: string }[] };
  exportContext?: { uri?: string };
}

async function token(buscar: typeof fetch): Promise<string> {
  const r = await buscar(METADADOS_TOKEN, { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new ErroCopia(`token da conta de serviço (HTTP ${r.status})`);
  return ((await r.json()) as { access_token: string }).access_token;
}

const caminhoDaInstancia = (instancia: string) => {
  const [projeto, , nome] = instancia.split(':');
  if (!projeto || !nome)
    throw new ErroCopia('CLOUDSQL_INSTANCIA no formato projeto:regiao:instancia');
  return { projeto, nome };
};

export const arquivoDoDia = (c: ConfigCopia, dia: string) =>
  `${c.bucket.replace(/\/$/, '')}/${c.ambiente}/${dia}.sql.gz`;

export interface ResultadoCopia {
  /** A cópia de ontem: `ok`, `falhou` (com a mensagem) ou `ausente`. */
  anterior: 'ok' | 'falhou' | 'ausente' | 'primeira';
  iniciada: string;
  mensagem?: string;
}

/** Confere a cópia de `ontem` e inicia a de `hoje`. */
export async function executarCopia(
  c: ConfigCopia,
  dias: { hoje: string; ontem?: string },
  buscar: typeof fetch = fetch,
): Promise<ResultadoCopia> {
  const { projeto, nome } = caminhoDaInstancia(c.instancia);
  const autorizacao = { Authorization: `Bearer ${await token(buscar)}` };

  let anterior: ResultadoCopia['anterior'] = 'primeira';
  let mensagem: string | undefined;
  if (dias.ontem) {
    const r = await buscar(
      `${SQLADMIN}/projects/${projeto}/operations?instance=${nome}&maxResults=50`,
      { headers: autorizacao },
    );
    if (!r.ok) throw new ErroCopia(`lista de operações do Cloud SQL (HTTP ${r.status})`);
    const { items = [] } = (await r.json()) as { items?: Operacao[] };
    const arquivo = arquivoDoDia(c, dias.ontem);
    const op = items.find((o) => o.operationType === 'EXPORT' && o.exportContext?.uri === arquivo);
    if (!op) {
      anterior = 'ausente';
      mensagem = `A cópia de ${dias.ontem} não foi encontrada (${arquivo}).`;
    } else if (op.status === 'DONE' && !op.error) {
      anterior = 'ok';
    } else if (op.status === 'DONE') {
      anterior = 'falhou';
      mensagem = op.error?.errors?.map((x) => x.message).join('; ') || 'erro sem mensagem';
    } else {
      // Ainda rodando de ontem: anormal (uma exportação leva minutos).
      anterior = 'falhou';
      mensagem = `A cópia de ${dias.ontem} ainda está em ${op.status}.`;
    }
  }

  const iniciada = arquivoDoDia(c, dias.hoje);
  const r = await buscar(`${SQLADMIN}/projects/${projeto}/instances/${nome}/export`, {
    method: 'POST',
    headers: { ...autorizacao, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      exportContext: { fileType: 'SQL', uri: iniciada, databases: [c.banco], offload: false },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new ErroCopia(`exportação do Cloud SQL recusada (HTTP ${r.status})`);
  return { anterior, iniciada, ...(mensagem ? { mensagem } : {}) };
}
