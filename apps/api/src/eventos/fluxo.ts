/**
 * Fase 42 (BL-06) — O fluxo SSE de um assinante: cabeçalhos, `retry:`, o que perdeu desde o último
 * evento (ou `recarregar`), ping, conferência periódica de quem está do outro lado e a renovação aos
 * 4 min. Fase 50: usado também pelo painel de chamada (a TV, com o token do dispositivo).
 */
import {
  DURACAO_CONEXAO_MS,
  INTERVALO_PING_MS,
  RETRY_MS,
} from '@medicore/dominio/contrato/eventos';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { CanalEventos, EventoNumerado } from './canal';

export interface OpcoesFluxo {
  duracaoMs?: number;
  pingMs?: number;
  /** De quanto em quanto tempo `conferir` roda. */
  conferirMs?: number;
}

export interface Fluxo {
  canal: CanalEventos;
  /** O assinante recebe esta coleção? */
  pode: (colecao: string) => boolean;
  /** `false`: fecha com `event: sessao` (sessão ou dispositivo que não vale mais). */
  conferir: () => Promise<boolean>;
  /** O último evento recebido (`Last-Event-ID` ou `?desde=`). */
  ultimo?: string;
  /** Conexões abertas (o `preClose` fecha todas). */
  abertas: Set<() => void>;
  opcoes?: OpcoesFluxo;
}

const texto = (e: EventoNumerado) =>
  `id: ${e.id}\nevent: ${e.tipo}\ndata: ${JSON.stringify(e.dados ?? {})}\n\n`;

/** Abre o fluxo; devolve a função que o fecha (com um último evento, se quiser). */
export function abrirFluxo(
  requisicao: FastifyRequest,
  resposta: FastifyReply,
  f: Fluxo,
): (ultimoEvento?: string) => void {
  const { canal, opcoes = {} } = f;
  resposta.hijack();
  const saida = resposta.raw;
  saida.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    Connection: 'keep-alive',
    // Sem buffer em proxies (nginx e afins) e sem compressão: o evento sai na hora.
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff',
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  });
  let aberto = true;
  const escrever = (s: string) => {
    if (aberto) saida.write(s);
  };
  escrever(`retry: ${RETRY_MS}\n\n`);

  const assinante = {
    pode: f.pode,
    enviar: (e: EventoNumerado) => escrever(texto(e)),
  };
  if (f.ultimo) {
    const perdidos = canal.desde(f.ultimo);
    if (perdidos === null) {
      escrever(`id: ${canal.instancia}-0\nevent: recarregar\ndata: {}\n\n`);
    } else {
      for (const e of perdidos) {
        if (e.tipo !== 'mudanca' || assinante.pode(e.dados!.colecao)) assinante.enviar(e);
      }
    }
  }
  const sair = canal.assinar(assinante);

  const fechar = (ultimoEvento?: string) => {
    if (!aberto) return;
    if (ultimoEvento) saida.write(`event: ${ultimoEvento}\ndata: {}\n\n`);
    aberto = false;
    limpar();
    saida.end();
  };
  const ping = setInterval(() => escrever(': ping\n\n'), opcoes.pingMs ?? INTERVALO_PING_MS);
  const conferir = setInterval(() => {
    f.conferir().then(
      (vale) => {
        if (!vale) fechar('sessao');
      },
      () => undefined, // banco fora do ar: confere de novo na próxima vez
    );
  }, opcoes.conferirMs ?? 60_000);
  const fim = setTimeout(() => fechar('renovar'), opcoes.duracaoMs ?? DURACAO_CONEXAO_MS);
  function limpar() {
    f.abertas.delete(fechar);
    sair();
    clearInterval(ping);
    clearInterval(conferir);
    clearTimeout(fim);
  }
  requisicao.raw.on('close', () => {
    aberto = false;
    limpar();
  });
  f.abertas.add(fechar);
  return fechar;
}
