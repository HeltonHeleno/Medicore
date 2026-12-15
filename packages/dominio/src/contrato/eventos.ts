/**
 * Fase 42 (BL-06, D45, R-TR1) — Contrato do canal de eventos (`GET /api/v1/eventos`, SSE).
 *
 * O banco avisa cada gravação (gatilho `medicore_avisar`, migração `0015`) com a tabela, o `id` e a
 * `versao` da linha. A API traduz a tabela para o nome da coleção que as telas assinam e repassa
 * só para quem pode ler a coleção. **Nenhum dado do registro vai no evento** (R-TR1): a tela relê
 * pela API, que confere a permissão e registra as leituras sensíveis.
 *
 * Mensagens do fluxo (`event:` do SSE):
 * - `mudanca` — `{ colecao, id?, versao? }`; sem `id` quando muitas linhas mudaram juntas;
 * - `recarregar` — eventos podem ter se perdido (reconexão sem o histórico): recarregue tudo;
 * - `renovar` — a API vai fechar esta conexão (limite de tempo do proxy); reconecte já;
 * - `sessao` — a sessão terminou: pare e deixe a próxima requisição pedir o login (E-19).
 */
import { z } from 'zod';
import type { Acao } from '../permissoes';

/** Tabela do banco → coleção das telas (os mesmos nomes do repositório do navegador). */
export const COLECAO_DA_TABELA = {
  pacientes: 'pacientes',
  medicos: 'medicos',
  consultas: 'consultas',
  atividades: 'atividades',
  bloqueios_agenda: 'bloqueios',
  lista_espera: 'lista_espera',
  operadoras: 'operadoras',
  procedimentos_padrao: 'procedimentos_padrao',
  lembretes: 'lembretes',
  setores: 'setores',
  leitos: 'leitos',
  internacoes: 'internacoes',
  solicitacoes: 'solicitacoes_leito',
  atendimentos: 'atendimentos',
  medicamentos: 'medicamentos',
  lotes: 'lotes',
  movimentacoes: 'movimentacoes',
  dispensacoes: 'dispensacoes',
  resumos: 'resumos_mensais',
  // Fase 48 (BL-21)
  prescricoes: 'prescricoes',
} as const;

export type TabelaComEventos = keyof typeof COLECAO_DA_TABELA;
export type ColecaoComEventos = (typeof COLECAO_DA_TABELA)[TabelaComEventos];

export const TABELAS_COM_EVENTOS = Object.keys(COLECAO_DA_TABELA) as TabelaComEventos[];

/**
 * A ação que a leitura de cada coleção exige (a mesma das rotas `GET` dela). Hoje todas são `ver`;
 * uma coleção com leitura restrita só precisa mudar aqui.
 */
export const LEITURA_DA_COLECAO: Record<ColecaoComEventos, Acao> = {
  pacientes: 'ver',
  medicos: 'ver',
  consultas: 'ver',
  atividades: 'ver',
  bloqueios: 'ver',
  lista_espera: 'ver',
  operadoras: 'ver',
  procedimentos_padrao: 'ver',
  lembretes: 'ver',
  setores: 'ver',
  leitos: 'ver',
  internacoes: 'ver',
  solicitacoes_leito: 'ver',
  atendimentos: 'ver',
  medicamentos: 'ver',
  lotes: 'ver',
  movimentacoes: 'ver',
  dispensacoes: 'ver',
  resumos_mensais: 'ver',
  prescricoes: 'ver',
};

/** O aviso do banco (`pg_notify`), com nomes curtos para caber no limite de 8 kB. */
export const avisoDoBanco = z.object({
  t: z.string(),
  id: z.string().nullable().optional(),
  v: z.number().int().nullable().optional(),
});
export type AvisoDoBanco = z.infer<typeof avisoDoBanco>;

/** O que a tela recebe em `event: mudanca`. */
export const eventoMudanca = z.object({
  colecao: z.string(),
  id: z.string().optional(),
  versao: z.number().int().optional(),
});
export type EventoMudanca = z.infer<typeof eventoMudanca>;

/** O canal do PostgreSQL usado pelo `LISTEN/NOTIFY`. */
export const CANAL_DO_BANCO = 'medicore_eventos';

/** A API fecha cada conexão depois disto (abaixo dos 300 s do Cloud Run e da Vercel). */
export const DURACAO_CONEXAO_MS = 240_000;
/** Comentário de vida (`: ping`) para proxies não derrubarem a conexão parada. */
export const INTERVALO_PING_MS = 20_000;
/** Quanto a tela espera antes de reconectar sozinha (`retry:` do SSE). */
export const RETRY_MS = 1_000;
/** Mais linhas que isto da mesma coleção na mesma janela: um aviso só, sem `id`. */
export const LIMITE_POR_JANELA = 20;
/** Janela em que avisos da mesma gravação são juntados. */
export const JANELA_MS = 100;
