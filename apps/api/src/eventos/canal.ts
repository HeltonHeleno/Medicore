/**
 * Fase 42 (BL-06.1, BL-06.2, D45, R-TR1) — O canal de eventos de uma instância da API.
 *
 * - Uma conexão própria com o banco faz `LISTEN medicore_eventos`. O gatilho `medicore_avisar`
 *   (migração `0015`) avisa cada gravação **depois do commit**, para todas as instâncias: é a
 *   entrega entre instâncias do Cloud Run (42.1.2).
 * - Avisos que chegam juntos (uma gravação mexe em várias tabelas; a semeadura em milhares de
 *   linhas) são juntados numa janela curta: por coleção, um evento por registro ou, acima do
 *   limite, um evento só da coleção.
 * - Cada evento ganha um número (`<instância>-<n>`) e fica num histórico curto, para quem reconecta
 *   com `Last-Event-ID` receber o que perdeu. Sem o histórico (outra instância, ou muito antigo):
 *   `recarregar`.
 * - Cada assinante diz que coleções pode ler (perfis da sessão): o resto não sai (42.1.2).
 * - Se a conexão com o banco cai, reconecta com espera crescente e avisa `recarregar` a todos
 *   (os avisos do intervalo se perderam).
 */
import {
  avisoDoBanco,
  CANAL_DO_BANCO,
  COLECAO_DA_TABELA,
  JANELA_MS,
  LIMITE_POR_JANELA,
  type EventoMudanca,
  type TabelaComEventos,
} from '@medicore/dominio/contrato/eventos';
import { randomBytes } from 'node:crypto';

export type TipoEvento = 'mudanca' | 'recarregar';

export interface EventoNumerado {
  id: string;
  tipo: TipoEvento;
  dados?: EventoMudanca;
}

export interface Assinante {
  /** A sessão pode ler esta coleção? */
  pode: (colecao: string) => boolean;
  enviar: (evento: EventoNumerado) => void;
}

/** O mínimo do `pg.Client` que o canal usa (substituível nos testes). */
export interface ConexaoDeEscuta {
  connect(): Promise<unknown>;
  query(texto: string): Promise<unknown>;
  end(): Promise<void>;
  on(evento: 'notification', f: (m: { channel: string; payload?: string }) => void): unknown;
  on(evento: 'error' | 'end', f: (e?: unknown) => void): unknown;
  removeAllListeners(): unknown;
}

export interface OpcoesCanal {
  novaConexao: () => ConexaoDeEscuta;
  avisarErro?: (erro: unknown) => void;
  janelaMs?: number;
  limitePorJanela?: number;
  /** Quantos eventos ficam para a reconexão (`Last-Event-ID`). */
  historico?: number;
  /** Espera antes de reconectar ao banco: começa aqui e dobra até 30 s. */
  esperaInicialMs?: number;
}

const ESPERA_MAXIMA_MS = 30_000;

export class CanalEventos {
  readonly instancia = randomBytes(4).toString('hex');
  private readonly assinantes = new Set<Assinante>();
  private readonly historico: EventoNumerado[] = [];
  private pendentes = new Map<string, Map<string, number | undefined> | 'tudo'>();
  private janela: ReturnType<typeof setTimeout> | undefined;
  private conexao: ConexaoDeEscuta | undefined;
  private religar: ReturnType<typeof setTimeout> | undefined;
  private espera: number;
  private numero = 0;
  private encerrado = false;
  private jaConectou = false;
  /** Escutando o banco agora? (para a saúde e os testes) */
  escutando = false;

  private readonly opcoes: OpcoesCanal;

  constructor(opcoes: OpcoesCanal) {
    this.opcoes = opcoes;
    this.espera = opcoes.esperaInicialMs ?? 1_000;
  }

  get conexoes(): number {
    return this.assinantes.size;
  }

  async iniciar(): Promise<void> {
    if (this.encerrado) return;
    const conexao = this.opcoes.novaConexao();
    this.conexao = conexao;
    const cair = (erro?: unknown) => {
      if (this.conexao !== conexao) return;
      this.escutando = false;
      this.conexao = undefined;
      conexao.removeAllListeners();
      void conexao.end().catch(() => undefined);
      if (erro) this.opcoes.avisarErro?.(erro);
      this.agendarReconexao();
    };
    conexao.on('notification', (m) => {
      if (m.channel === CANAL_DO_BANCO && m.payload) this.receber(m.payload);
    });
    conexao.on('error', cair);
    conexao.on('end', () => cair());
    try {
      await conexao.connect();
      await conexao.query(`LISTEN ${CANAL_DO_BANCO}`);
    } catch (erro) {
      cair(erro);
      return;
    }
    this.escutando = true;
    this.espera = this.opcoes.esperaInicialMs ?? 1_000;
    // Reconectou: o que mudou enquanto estava fora não chegou.
    if (this.jaConectou) this.publicar('recarregar');
    this.jaConectou = true;
  }

  private agendarReconexao() {
    if (this.encerrado || this.religar) return;
    const espera = this.espera;
    this.espera = Math.min(this.espera * 2, ESPERA_MAXIMA_MS);
    this.religar = setTimeout(() => {
      this.religar = undefined;
      void this.iniciar();
    }, espera);
  }

  /** Um aviso do banco (texto JSON do `pg_notify`). Aviso estranho é ignorado. */
  receber(texto: string): void {
    let aviso;
    try {
      aviso = avisoDoBanco.parse(JSON.parse(texto));
    } catch {
      return;
    }
    const colecao = COLECAO_DA_TABELA[aviso.t as TabelaComEventos];
    if (!colecao) return;
    const atual = this.pendentes.get(colecao);
    if (atual !== 'tudo') {
      if (!aviso.id) this.pendentes.set(colecao, 'tudo');
      else {
        const ids = atual ?? new Map<string, number | undefined>();
        ids.set(aviso.id, aviso.v ?? undefined);
        this.pendentes.set(
          colecao,
          ids.size > (this.opcoes.limitePorJanela ?? LIMITE_POR_JANELA) ? 'tudo' : ids,
        );
      }
    }
    this.janela ??= setTimeout(() => this.descarregar(), this.opcoes.janelaMs ?? JANELA_MS);
  }

  /** Fecha a janela: os eventos juntados saem. */
  descarregar(): void {
    if (this.janela) clearTimeout(this.janela);
    this.janela = undefined;
    const pendentes = this.pendentes;
    this.pendentes = new Map();
    for (const [colecao, ids] of pendentes) {
      if (ids === 'tudo') this.publicar('mudanca', { colecao });
      else {
        for (const [id, versao] of ids) {
          this.publicar(
            'mudanca',
            versao === undefined ? { colecao, id } : { colecao, id, versao },
          );
        }
      }
    }
  }

  private publicar(tipo: TipoEvento, dados?: EventoMudanca) {
    const evento: EventoNumerado = { id: `${this.instancia}-${++this.numero}`, tipo, dados };
    this.historico.push(evento);
    if (this.historico.length > (this.opcoes.historico ?? 500)) this.historico.shift();
    for (const a of this.assinantes) entregar(a, evento);
  }

  /**
   * Os eventos depois de `ultimo` (o `Last-Event-ID` da reconexão), já filtrados para o
   * assinante; `null` quando não há como saber o que se perdeu (a tela recarrega tudo).
   */
  desde(ultimo: string): EventoNumerado[] | null {
    const [instancia, texto] = ultimo.split('-');
    const n = Number(texto);
    if (instancia !== this.instancia || !Number.isInteger(n) || n > this.numero) return null;
    const primeiro = this.historico[0];
    // O seguinte ao último visto já saiu do histórico: algo se perdeu.
    if (n < this.numero && (!primeiro || numeroDe(primeiro) > n + 1)) return null;
    return this.historico.filter((e) => numeroDe(e) > n);
  }

  assinar(assinante: Assinante): () => void {
    this.assinantes.add(assinante);
    return () => {
      this.assinantes.delete(assinante);
    };
  }

  async encerrar(): Promise<void> {
    this.encerrado = true;
    if (this.janela) clearTimeout(this.janela);
    if (this.religar) clearTimeout(this.religar);
    this.assinantes.clear();
    const conexao = this.conexao;
    this.conexao = undefined;
    this.escutando = false;
    if (conexao) {
      conexao.removeAllListeners();
      await conexao.end().catch(() => undefined);
    }
  }
}

const numeroDe = (e: EventoNumerado) => Number(e.id.split('-')[1]);

/** O assinante só recebe as mudanças das coleções que pode ler; `recarregar` vai para todos. */
export function entregar(a: Assinante, evento: EventoNumerado): void {
  if (evento.tipo === 'mudanca' && !a.pode(evento.dados!.colecao)) return;
  try {
    a.enviar(evento);
  } catch {
    /* conexão do assinante já fechada: o `close` dela tira a assinatura */
  }
}
