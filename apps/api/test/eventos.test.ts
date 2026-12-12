/**
 * Fase 42 (BL-06.1, BL-06.4, R-TR1) — O canal de eventos: o aviso do banco depois do commit, o
 * filtro por perfil, a reconexão com `Last-Event-ID`, a renovação, o fim da sessão e duas
 * instâncias da API no mesmo banco (`LISTEN/NOTIFY`).
 */
import { EventEmitter } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CanalEventos, entregar, type ConexaoDeEscuta } from '../src/eventos/canal';
import { criarServidor } from '../src/servidor';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo } from './apoio/sessao';

// ─────────── o canal, sem banco ───────────

class ConexaoFalsa extends EventEmitter implements ConexaoDeEscuta {
  consultas: string[] = [];
  falharAoConectar = false;
  async connect() {
    if (this.falharAoConectar) throw new Error('sem banco');
  }
  async query(texto: string) {
    this.consultas.push(texto);
  }
  async end() {}
  avisar(payload: unknown) {
    this.emit('notification', { channel: 'medicore_eventos', payload: JSON.stringify(payload) });
  }
}

function canalFalso(opcoes: { limite?: number; historico?: number } = {}) {
  const conexoes: ConexaoFalsa[] = [];
  const canal = new CanalEventos({
    novaConexao: () => {
      const c = new ConexaoFalsa();
      conexoes.push(c);
      return c;
    },
    janelaMs: 5,
    esperaInicialMs: 5,
    limitePorJanela: opcoes.limite,
    historico: opcoes.historico,
  });
  const recebidos: { id: string; tipo: string; dados?: unknown }[] = [];
  canal.assinar({ pode: () => true, enviar: (e) => recebidos.push(e) });
  return { canal, conexoes, recebidos };
}

describe('canal de eventos (sem banco)', () => {
  it('escuta o canal e junta os avisos de uma janela por coleção', async () => {
    const { canal, conexoes, recebidos } = canalFalso();
    await canal.iniciar();
    expect(conexoes[0]!.consultas).toEqual(['LISTEN medicore_eventos']);
    expect(canal.escutando).toBe(true);
    conexoes[0]!.avisar({ t: 'leitos', id: 'L1', v: 2 });
    conexoes[0]!.avisar({ t: 'leitos', id: 'L1', v: 3 });
    conexoes[0]!.avisar({ t: 'internacoes', id: 'I1', v: 1 });
    conexoes[0]!.avisar({ t: 'bloqueios_agenda', id: 'B1' });
    conexoes[0]!.avisar({ t: 'usuarios', id: 'U1', v: 1 }); // tabela sem coleção: ignorada
    conexoes[0]!.avisar('texto estranho');
    canal.descarregar();
    expect(recebidos.map((e) => e.dados)).toEqual([
      { colecao: 'leitos', id: 'L1', versao: 3 },
      { colecao: 'internacoes', id: 'I1', versao: 1 },
      { colecao: 'bloqueios', id: 'B1' },
    ]);
    // Números em ordem, com a instância.
    expect(recebidos.map((e) => e.id)).toEqual([1, 2, 3].map((n) => `${canal.instancia}-${n}`));
    await canal.encerrar();
  });

  it('muitas linhas da mesma coleção (ou TRUNCATE) viram um evento só, sem id', async () => {
    const { canal, conexoes, recebidos } = canalFalso({ limite: 3 });
    await canal.iniciar();
    for (let i = 0; i < 10; i++) conexoes[0]!.avisar({ t: 'lotes', id: `l${i}`, v: 1 });
    conexoes[0]!.avisar({ t: 'pacientes' }); // TRUNCATE
    conexoes[0]!.avisar({ t: 'pacientes', id: 'p1', v: 1 });
    canal.descarregar();
    expect(recebidos.map((e) => e.dados)).toEqual([{ colecao: 'lotes' }, { colecao: 'pacientes' }]);
    await canal.encerrar();
  });

  it('a janela fecha sozinha', async () => {
    const { canal, conexoes, recebidos } = canalFalso();
    await canal.iniciar();
    conexoes[0]!.avisar({ t: 'atendimentos', id: 'A1', v: 1 });
    await vi.waitFor(() => expect(recebidos).toHaveLength(1));
    await canal.encerrar();
  });

  it('quem reconecta recebe o que perdeu; sem histórico, recarrega', async () => {
    const { canal, conexoes, recebidos } = canalFalso({ historico: 3 });
    await canal.iniciar();
    for (let i = 1; i <= 5; i++) {
      conexoes[0]!.avisar({ t: 'leitos', id: `L${i}`, v: 1 });
      canal.descarregar();
    }
    const id = (n: number) => `${canal.instancia}-${n}`;
    expect(canal.desde(id(5))).toEqual([]);
    expect(canal.desde(id(3))!.map((e) => e.id)).toEqual([id(4), id(5)]);
    expect(canal.desde(id(2))!.map((e) => e.id)).toEqual([id(3), id(4), id(5)]);
    expect(canal.desde(id(1))).toBeNull(); // o 2 já saiu do histórico
    expect(canal.desde(id(9))).toBeNull(); // do futuro
    expect(canal.desde('outra-3')).toBeNull(); // outra instância
    expect(canal.desde('lixo')).toBeNull();
    expect(recebidos).toHaveLength(5);
    await canal.encerrar();
  });

  it('a conexão com o banco cai: reconecta e avisa recarregar', async () => {
    const { canal, conexoes, recebidos } = canalFalso();
    await canal.iniciar();
    conexoes[0]!.emit('error', new Error('caiu'));
    expect(canal.escutando).toBe(false);
    await vi.waitFor(() => expect(canal.escutando).toBe(true));
    expect(conexoes).toHaveLength(2);
    expect(recebidos.map((e) => e.tipo)).toEqual(['recarregar']);
    // O aviso da conexão velha não conta mais.
    conexoes[0]!.avisar({ t: 'leitos', id: 'L1', v: 1 });
    canal.descarregar();
    expect(recebidos).toHaveLength(1);
    await canal.encerrar();
  });

  it('sem banco na subida, tenta de novo com espera crescente', async () => {
    let tentativas = 0;
    const canal = new CanalEventos({
      novaConexao: () => {
        const c = new ConexaoFalsa();
        c.falharAoConectar = ++tentativas < 3;
        return c;
      },
      esperaInicialMs: 2,
    });
    await canal.iniciar();
    expect(canal.escutando).toBe(false);
    await vi.waitFor(() => expect(canal.escutando).toBe(true));
    expect(tentativas).toBe(3);
    await canal.encerrar();
    // Encerrado: não volta a escutar.
    await canal.iniciar();
    expect(canal.escutando).toBe(false);
  });

  it('cada assinante recebe só as coleções que pode ler; recarregar vai para todos', () => {
    const recebidos: string[] = [];
    const a = { pode: (c: string) => c === 'leitos', enviar: () => recebidos.push('x') };
    entregar(a, { id: '1', tipo: 'mudanca', dados: { colecao: 'lotes' } });
    entregar(a, { id: '2', tipo: 'mudanca', dados: { colecao: 'leitos' } });
    entregar(a, { id: '3', tipo: 'recarregar' });
    expect(recebidos).toHaveLength(2);
    // Assinante que já fechou não derruba a entrega dos outros.
    entregar(
      {
        pode: () => true,
        enviar: () => {
          throw new Error('fechou');
        },
      },
      {
        id: '4',
        tipo: 'recarregar',
      },
    );
  });
});

// ─────────── a rota, com o banco ───────────

interface Mensagem {
  id?: string;
  evento: string;
  dados: Record<string, unknown>;
}

/** Abre o fluxo SSE e junta as mensagens (comentários `: ping` contam à parte). */
function abrirFluxo(porta: number, cookie: string, cabecalhos: Record<string, string> = {}) {
  const mensagens: Mensagem[] = [];
  let pings = 0;
  let status = 0;
  let tipo = '';
  let fim = false;
  let resto = '';
  const req = http.get(
    { host: '127.0.0.1', port: porta, path: '/api/v1/eventos', headers: { cookie, ...cabecalhos } },
    (res) => {
      status = res.statusCode ?? 0;
      tipo = String(res.headers['content-type'] ?? '');
      res.setEncoding('utf8');
      res.on('data', (parte: string) => {
        resto += parte;
        let i;
        while ((i = resto.indexOf('\n\n')) >= 0) {
          const bloco = resto.slice(0, i);
          resto = resto.slice(i + 2);
          if (bloco.startsWith(':')) {
            pings++;
            continue;
          }
          const campos = Object.fromEntries(
            bloco.split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]),
          );
          if (!campos.event) continue; // `retry:`
          mensagens.push({ id: campos.id, evento: campos.event, dados: JSON.parse(campos.data) });
        }
      });
      res.on('end', () => {
        fim = true;
      });
    },
  );
  req.on('error', () => {
    fim = true;
  });
  return {
    mensagens,
    get pings() {
      return pings;
    },
    get status() {
      return status;
    },
    get tipo() {
      return tipo;
    },
    get fim() {
      return fim;
    },
    fechar: () => req.destroy(),
  };
}

async function gravarAtividade(api: ApiDeTeste, id: string) {
  await api.banco.app.execute(
    sql`insert into atividades (id, tipo, descricao, em) values (${id}, 'teste', 'evento', now())`,
  );
}

describe('GET /eventos (SSE)', () => {
  let api: ApiDeTeste;
  let porta: number;
  let cookie: string;

  beforeAll(async () => {
    api = await criarApiDeTeste(undefined, {
      eventos: { duracaoMs: 1_500, pingMs: 200, sessaoMs: 150, janelaMs: 20 },
    });
    await api.app.listen({ port: 0, host: '127.0.0.1' });
    porta = (api.app.server.address() as AddressInfo).port;
    await vi.waitFor(() => expect(api.app.canalEventos.escutando).toBe(true));
    cookie = (await entrarComo(api.app.inject.bind(api.app), 'enfermagem')).cookie;
  });
  afterAll(() => api.encerrar());

  it('sem sessão: 401', async () => {
    const f = abrirFluxo(porta, '');
    await vi.waitFor(() => expect(f.status).toBe(401));
    f.fechar();
  });

  it('a gravação chega depois do commit, só com coleção, id e versão (R-TR1)', async () => {
    const f = abrirFluxo(porta, cookie);
    await vi.waitFor(() => expect(f.tipo).toContain('text/event-stream'));
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBe(1));
    const antes = Date.now();
    await gravarAtividade(api, 'atv-evento-1');
    await vi.waitFor(() => expect(f.mensagens).toHaveLength(1));
    expect(Date.now() - antes).toBeLessThan(3_000);
    expect(f.mensagens[0]).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{8}-\d+$/),
      evento: 'mudanca',
      dados: { colecao: 'atividades', id: 'atv-evento-1' }, // atividades não têm versão
    });

    // Transação desfeita: nenhum aviso.
    await api.banco.app
      .transaction(async (tx) => {
        await tx.execute(
          sql`insert into atividades (id, tipo, descricao, em) values ('atv-desfeita', 't', 'd', now())`,
        );
        throw new Error('desfazer');
      })
      .catch(() => undefined);
    // Uma gravação com versão (setor), pela API, depois.
    await api.banco.app.execute(sql`update setores set ordem = ordem where id = 'uti'`);
    await vi.waitFor(() => expect(f.mensagens).toHaveLength(2));
    expect(f.mensagens[1]!.dados).toEqual({ colecao: 'setores', id: 'uti', versao: 1 });
    f.fechar();
  });

  it('reconexão com Last-Event-ID (ou ?desde=) traz o que se perdeu; id desconhecido, recarregar', async () => {
    const f = abrirFluxo(porta, cookie);
    await vi.waitFor(() => expect(f.status).toBe(200));
    await gravarAtividade(api, 'atv-evento-2');
    await vi.waitFor(() => expect(f.mensagens).toHaveLength(1));
    const visto = f.mensagens[0]!.id!;
    f.fechar();
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBe(0));
    await gravarAtividade(api, 'atv-perdida');
    await new Promise((r) => setTimeout(r, 100));

    const g = abrirFluxo(porta, cookie, { 'last-event-id': visto });
    await vi.waitFor(() => expect(g.mensagens).toHaveLength(1));
    expect(g.mensagens[0]!.dados).toEqual({ colecao: 'atividades', id: 'atv-perdida' });
    g.fechar();

    const h = abrirFluxo(porta, cookie, { 'last-event-id': 'outra-instancia-1' });
    await vi.waitFor(() => expect(h.mensagens).toHaveLength(1));
    expect(h.mensagens[0]!.evento).toBe('recarregar');
    h.fechar();
  });

  it('manda ping e fecha sozinha com "renovar" antes do limite dos proxies', async () => {
    const f = abrirFluxo(porta, cookie);
    await vi.waitFor(() => expect(f.fim).toBe(true), { timeout: 4_000 });
    expect(f.pings).toBeGreaterThanOrEqual(3);
    expect(f.mensagens.at(-1)?.evento).toBe('renovar');
    expect(api.app.canalEventos.conexoes).toBe(0);
  });

  it('sessão encerrada (sair) fecha o fluxo com "sessao"', async () => {
    const outra = await entrarComo(api.app.inject.bind(api.app), 'nir');
    const f = abrirFluxo(porta, outra.cookie);
    await vi.waitFor(() => expect(f.status).toBe(200));
    const r = await api.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sair',
      headers: { cookie: outra.cookie, 'x-csrf-token': outra.csrf },
    });
    expect(r.statusCode).toBeLessThan(300);
    await vi.waitFor(() => expect(f.fim).toBe(true));
    expect(f.mensagens.at(-1)?.evento).toBe('sessao');
  });

  it('acima do limite de conexões: 503', async () => {
    const api2 = await criarApiDeTeste(undefined, { eventos: { maximo: 1 } });
    await api2.app.listen({ port: 0, host: '127.0.0.1' });
    const p = (api2.app.server.address() as AddressInfo).port;
    const c = (await entrarComo(api2.app.inject.bind(api2.app), 'farmacia')).cookie;
    const a = abrirFluxo(p, c);
    await vi.waitFor(() => expect(api2.app.canalEventos.conexoes).toBe(1));
    const b = abrirFluxo(p, c);
    await vi.waitFor(() => expect(b.status).toBe(503));
    a.fechar();
    await api2.encerrar();
  });
});

describe('entre instâncias e sob carga (42.1.2, 42.T.2)', () => {
  let api: ApiDeTeste;
  let porta: number;
  let cookie: string;

  beforeAll(async () => {
    api = await criarApiDeTeste(undefined, { eventos: { janelaMs: 20 } });
    await api.app.listen({ port: 0, host: '127.0.0.1' });
    porta = (api.app.server.address() as AddressInfo).port;
    await vi.waitFor(() => expect(api.app.canalEventos.escutando).toBe(true));
    cookie = (await entrarComo(api.app.inject.bind(api.app), 'recepcao')).cookie;
  });
  afterAll(() => api.encerrar());

  it('a gravação feita por outra instância da API chega aqui (LISTEN/NOTIFY)', async () => {
    const outra = await criarServidor({
      config: { AMBIENTE: 'teste', LOG_NIVEL: 'silent', DOCS: false },
      banco: api.banco.app,
      registrarErro: () => 'x',
      eventos: { janelaMs: 20 },
    });
    await outra.ready();
    await vi.waitFor(() => expect(outra.canalEventos.escutando).toBe(true));
    expect(outra.canalEventos.instancia).not.toBe(api.app.canalEventos.instancia);
    const f = abrirFluxo(porta, cookie);
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBe(1));
    // A "outra instância" grava pelo próprio pool; quem está ligado nesta recebe.
    await outra.inject({ method: 'GET', url: '/api/v1/saude' });
    await gravarAtividade(api, 'atv-outra-instancia');
    await vi.waitFor(() => expect(f.mensagens).toHaveLength(1));
    f.fechar();
    await outra.close();
  });

  it('200 conexões abertas: o evento chega a todas em menos de 1 s, sem estourar a memória', async () => {
    globalThis.gc?.();
    const antes = process.memoryUsage().heapUsed;
    const fluxos = Array.from({ length: 200 }, () => abrirFluxo(porta, cookie));
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBe(200), { timeout: 15_000 });
    const inicio = Date.now();
    await gravarAtividade(api, 'atv-carga');
    await vi.waitFor(() => expect(fluxos.every((f) => f.mensagens.length === 1)).toBe(true), {
      timeout: 3_000,
    });
    const demora = Date.now() - inicio;
    globalThis.gc?.();
    const porConexao = (process.memoryUsage().heapUsed - antes) / 200;
    // Orçamento: 200 conexões cabem com folga nos 512 MiB do Cloud Run (o servidor e os 200
    // clientes de teste estão no mesmo processo, então a medida é o teto).
    expect(demora).toBeLessThan(1_000);
    expect(porConexao).toBeLessThan(150 * 1024);
    console.info(
      `200 conexões: evento em ${demora} ms; ${(porConexao / 1024).toFixed(1)} kB por conexão`,
    );
    for (const f of fluxos) f.fechar();
    await vi.waitFor(() => expect(api.app.canalEventos.conexoes).toBe(0));
  }, 30_000);
});
