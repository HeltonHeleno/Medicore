/**
 * Fase 24 (24.2.1) — Configuração da API, lida das variáveis de ambiente e validada com zod.
 * Uma variável errada impede a API de subir, com a lista do que está errado (sem os valores).
 */
import { z } from 'zod';

export const AMBIENTES = [
  'desenvolvimento',
  'teste',
  'homologacao',
  'demonstracao',
  'producao',
] as const;
export type Ambiente = (typeof AMBIENTES)[number];

/**
 * Fase 27 — Rotas de teste (`/api/v1/_teste`: reiniciar os dados, acertar o relógio) para os testes
 * de ponta a ponta contra a API. Só com `AMBIENTE=teste`; em qualquer outro ambiente, a API não sobe.
 */
const esquemaRotasTeste = z
  .enum(['sim', 'nao'])
  .default('nao')
  .transform((v) => v === 'sim');

const esquema = z.object({
  PORTA: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  AMBIENTE: z.enum(AMBIENTES).default('desenvolvimento'),
  /** Conexão da aplicação: usuário do papel `medicore_app` (sem UPDATE/DELETE em movimentações). */
  DATABASE_URL: z.string().url(),
  /** Conexão de quem roda as migrações (dono das tabelas). Sem ela, usa a `DATABASE_URL`. */
  DATABASE_URL_MIGRACAO: z.string().url().optional(),
  /** Tamanho do pool de conexões. */
  BANCO_CONEXOES: z.coerce.number().int().min(1).max(100).default(10),
  LOG_NIVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Monitoramento (BL-05.2). Sem a chave, nenhum erro sai do servidor. */
  SENTRY_DSN: z.string().url().optional(),
  /**
   * Rotinas do dia (retenção A15, lote vencido, invariantes A17). Pode ficar ligado em todas as
   * instâncias: a tabela `rotinas` garante uma execução por dia.
   */
  ROTINAS: z
    .enum(['sim', 'nao'])
    .default('sim')
    .transform((v) => v === 'sim'),
  /**
   * Fase 27 — Endereços do app que podem chamar a API pelo navegador (CORS), separados por
   * vírgula. `*` vale qualquer trecho: `https://medicore-*-heltonhelenos-projects.vercel.app` cobre as
   * prévias da Vercel. Sem a variável, só chamadas do mesmo endereço.
   */
  CORS_ORIGENS: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  ROTAS_TESTE: esquemaRotasTeste,
  /**
   * Fase 30 (BL-04.2, D33) — Chave dos campos cifrados (CPF, telefone, e-mail…). Na produção, a
   * chave de dados fica guardada **cifrada pelo Cloud KMS** (`CHAVE_DADOS_CIFRADA`, base64) e a API
   * pede ao KMS (`KMS_CHAVE`, o nome completo da chave) para abri-la na subida. Fora da produção,
   * pode vir direto em `CHAVE_DADOS` (base64 de 32 bytes, do Secret Manager). Em desenvolvimento e
   * nos testes, sem nada, vale a chave de desenvolvimento.
   */
  KMS_CHAVE: z
    .string()
    .regex(
      /^projects\/[^/]+\/locations\/[^/]+\/keyRings\/[^/]+\/cryptoKeys\/[^/]+$/,
      'nome completo da chave do KMS',
    )
    .optional(),
  CHAVE_DADOS_CIFRADA: z.string().min(20).optional(),
  /**
   * Fase 30 (BL-04.3) — Cópia diária do banco para o bucket de outro projeto (`gs://…`), feita pela
   * rotina `copia` com o Cloud SQL `CLOUDSQL_INSTANCIA` (`projeto:regiao:instancia`). Sem as duas,
   * a rotina não roda (só o PITR do Cloud SQL).
   */
  COPIA_BUCKET: z
    .string()
    .regex(/^gs:\/\/[a-z0-9._-]+$/, 'gs://nome-do-bucket')
    .optional(),
  CLOUDSQL_INSTANCIA: z
    .string()
    .regex(/^[^:]+:[^:]+:[^:]+$/, 'projeto:regiao:instancia')
    .optional(),
  CHAVE_DADOS: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'base64 de 32 bytes')
    .optional(),
  /**
   * Fase 27 (27.2.4) — Chave da rota `POST /api/v1/rotinas/executar` (Cloud Scheduler). Sem ela, a
   * rota não existe. No mínimo 32 caracteres; guardada no Secret Manager.
   */
  ROTINAS_CHAVE: z.string().min(32).optional(),
  /**
   * Fase 28 — Envio de e-mails (convites e senha nova). Sem provedor, o administrador recebe o link
   * para enviar e o "esqueci a senha" pede para falar com ele.
   */
  EMAIL_PROVEDOR: z.enum(['nenhum', 'resend']).default('nenhum'),
  RESEND_API_KEY: z.string().min(10).optional(),
  /** Remetente dos e-mails, ex.: `MediCore <nao-responda@hospital.com.br>`. */
  EMAIL_REMETENTE: z.string().min(3).optional(),
  /**
   * Fase 46 (BL-15, D49) — Lembretes de consulta. `nenhum`: nada sai; `simulado`: caixa em memória
   * (nunca na produção); `http`: o provedor contratado (`LEMBRETES_URL`, `LEMBRETES_TOKEN`). O canal
   * e-mail usa o envio dos convites quando `EMAIL_PROVEDOR=resend`.
   */
  LEMBRETES_PROVEDOR: z.enum(['nenhum', 'simulado', 'http']).default('nenhum'),
  LEMBRETES_URL: z.string().url().optional(),
  LEMBRETES_TOKEN: z.string().min(16).optional(),
  /** O endereço do hospital, na mensagem (46.2.2). */
  LEMBRETES_ENDERECO: z.string().min(5).max(200).optional(),
  /** Segredo do HMAC do retorno do provedor (`POST /lembretes/retorno`); sem ele, a rota não existe. */
  LEMBRETES_RETORNO_SEGREDO: z.string().min(32).optional(),
  /** Endereço do app, para os links dos e-mails (`https://medicore.vercel.app`). */
  APP_URL: z.string().url().default('http://localhost:5173'),
  /**
   * Fase 28 — Contas de demonstração (um botão por perfil no login). Nunca na produção. Sem a
   * variável, ligadas fora da produção.
   */
  LOGIN_DEMONSTRACAO: z.enum(['sim', 'nao']).optional(),
  /** Publica a documentação em `/api/v1/docs` (desligar só se a produção exigir). */
  DOCS: z
    .enum(['sim', 'nao'])
    .default('sim')
    .transform((v) => v === 'sim'),
});

export type Config = z.infer<typeof esquema>;

/** Ambientes com dados publicados (exigem chave de verdade e conexão protegida com o banco). */
export const COM_DADOS_PUBLICADOS: readonly Ambiente[] = [
  'homologacao',
  'demonstracao',
  'producao',
];

/** A conexão com o banco é criptografada? (`sslmode` exigente ou soquete do Cloud SQL.) */
export function bancoProtegido(url: string): boolean {
  const u = new URL(url);
  const host = u.searchParams.get('host') ?? '';
  const modo = u.searchParams.get('sslmode') ?? '';
  return host.startsWith('/cloudsql/') || ['require', 'verify-ca', 'verify-full'].includes(modo);
}

/** Contas de demonstração ligadas? (Nunca na produção.) */
export const demonstracaoLigada = (c: Pick<Config, 'AMBIENTE' | 'LOGIN_DEMONSTRACAO'>) =>
  c.AMBIENTE !== 'producao' && c.LOGIN_DEMONSTRACAO !== 'nao';

export class ErroConfiguracao extends Error {
  readonly problemas: string[];
  constructor(problemas: string[]) {
    super(`Configuração inválida:\n- ${problemas.join('\n- ')}`);
    this.name = 'ErroConfiguracao';
    this.problemas = problemas;
  }
}

/** Lê e valida a configuração. As mensagens citam o nome da variável, nunca o valor. */
export function lerConfig(ambiente: Record<string, string | undefined> = process.env): Config {
  const vazioComoAusente = Object.fromEntries(
    Object.entries(ambiente).filter(([, v]) => v !== undefined && v !== ''),
  );
  const resultado = esquema
    .refine((c) => !c.ROTAS_TESTE || c.AMBIENTE === 'teste', {
      message: 'ROTAS_TESTE=sim só vale com AMBIENTE=teste',
      path: ['ROTAS_TESTE'],
    })
    .refine((c) => c.EMAIL_PROVEDOR !== 'resend' || (c.RESEND_API_KEY && c.EMAIL_REMETENTE), {
      message: 'EMAIL_PROVEDOR=resend pede RESEND_API_KEY e EMAIL_REMETENTE',
      path: ['EMAIL_PROVEDOR'],
    })
    .refine((c) => !(c.AMBIENTE === 'producao' && c.LEMBRETES_PROVEDOR === 'simulado'), {
      message: 'LEMBRETES_PROVEDOR=simulado não vale com AMBIENTE=producao',
      path: ['LEMBRETES_PROVEDOR'],
    })
    .refine(
      (c) =>
        c.LEMBRETES_PROVEDOR !== 'http' ||
        (c.LEMBRETES_URL && c.LEMBRETES_TOKEN && c.LEMBRETES_ENDERECO),
      {
        message: 'LEMBRETES_PROVEDOR=http pede LEMBRETES_URL, LEMBRETES_TOKEN e LEMBRETES_ENDERECO',
        path: ['LEMBRETES_PROVEDOR'],
      },
    )
    .refine((c) => !(c.AMBIENTE === 'producao' && c.LOGIN_DEMONSTRACAO === 'sim'), {
      message: 'LOGIN_DEMONSTRACAO=sim não vale com AMBIENTE=producao',
      path: ['LOGIN_DEMONSTRACAO'],
    })
    // Fase 30 (BL-04.2): ambientes publicados não sobem com a chave de desenvolvimento.
    .refine(
      (c) =>
        !COM_DADOS_PUBLICADOS.includes(c.AMBIENTE) ||
        c.CHAVE_DADOS ||
        (c.KMS_CHAVE && c.CHAVE_DADOS_CIFRADA),
      {
        message:
          'homologação, demonstração e produção pedem KMS_CHAVE + CHAVE_DADOS_CIFRADA (ou CHAVE_DADOS fora da produção)',
        path: ['KMS_CHAVE'],
      },
    )
    .refine(
      (c) => c.AMBIENTE !== 'producao' || (c.KMS_CHAVE && c.CHAVE_DADOS_CIFRADA && !c.CHAVE_DADOS),
      {
        message: 'na produção a chave vem só do Cloud KMS (sem CHAVE_DADOS)',
        path: ['CHAVE_DADOS'],
      },
    )
    .refine((c) => !c.COPIA_BUCKET || c.CLOUDSQL_INSTANCIA, {
      message: 'COPIA_BUCKET pede CLOUDSQL_INSTANCIA',
      path: ['COPIA_BUCKET'],
    })
    .refine((c) => !c.KMS_CHAVE === !c.CHAVE_DADOS_CIFRADA, {
      message: 'KMS_CHAVE e CHAVE_DADOS_CIFRADA andam juntas',
      path: ['CHAVE_DADOS_CIFRADA'],
    })
    // Fase 30 (BL-04.1): conexão com o banco criptografada (TLS, ou o soquete do Cloud SQL, que já
    // passa pelo túnel criptografado do conector).
    .refine((c) => !COM_DADOS_PUBLICADOS.includes(c.AMBIENTE) || bancoProtegido(c.DATABASE_URL), {
      message:
        'nos ambientes publicados, a conexão pede sslmode=require (ou verify-full) ou o soquete /cloudsql',
      path: ['DATABASE_URL'],
    })
    .safeParse(vazioComoAusente);
  if (!resultado.success) {
    throw new ErroConfiguracao(
      resultado.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    );
  }
  return resultado.data;
}
