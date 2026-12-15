/**
 * Fase 46 (BL-15.0, BL-15.2, D49) — Quem leva o lembrete ao paciente.
 *
 * - `simulado`: guarda as mensagens numa caixa (desenvolvimento, testes e demonstração; nunca na
 *   produção);
 * - `http`: contrato neutro com o provedor contratado (ou um adaptador dele): `POST` com
 *   `{ canal, para, texto, referencia }` e `Authorization: Bearer …`, resposta `{ id }`. O retorno
 *   (entrega, leitura e resposta do paciente) chega pela rota `POST /lembretes/retorno`, assinada;
 * - `email`: o canal e-mail pelo mesmo envio dos convites (Fase 28, Resend).
 *
 * Nenhum texto de mensagem, telefone ou e-mail vai para o log ou para o erro (R-AU5, D34).
 */
import type { CanalLembrete } from '@medicore/dominio/types';
import type { Enviador } from '../acesso/email';

export interface EnvioLembrete {
  canal: CanalLembrete;
  para: string;
  assunto: string;
  texto: string;
  /** O id do lembrete (o provedor devolve no retorno, se quiser). */
  referencia: string;
}

export interface ProvedorLembretes {
  readonly nome: string;
  enviar(e: EnvioLembrete): Promise<{ idProvedor: string }>;
}

/** Falha do envio, só com um código (nada do destino nem do texto). */
export class ErroProvedorLembretes extends Error {
  readonly codigo: string;
  constructor(codigo: string) {
    super(`O provedor de mensagens não aceitou o lembrete (${codigo}).`);
    this.name = 'ErroProvedorLembretes';
    this.codigo = codigo;
  }
}

export interface MensagemSimulada extends EnvioLembrete {
  idProvedor: string;
  em: string;
}

/** Simulado: guarda numa caixa; os destinos em `falhar` dão erro (para os testes). */
export function provedorSimulado(): ProvedorLembretes & {
  caixa: MensagemSimulada[];
  falhar: Set<string>;
} {
  const caixa: MensagemSimulada[] = [];
  const falhar = new Set<string>();
  let n = 0;
  return {
    nome: 'simulado',
    caixa,
    falhar,
    async enviar(e) {
      if (falhar.has(e.para)) throw new ErroProvedorLembretes('simulado_recusou');
      const idProvedor = `sim-${++n}`;
      caixa.push({ ...e, idProvedor, em: new Date().toISOString() });
      return { idProvedor };
    },
  };
}

/** HTTP: o contrato neutro com o provedor contratado (D49). */
export function provedorHttp(
  url: string,
  token: string,
  buscar: typeof fetch = fetch,
): ProvedorLembretes {
  return {
    nome: 'http',
    async enviar(e) {
      let resposta: Response;
      try {
        resposta = await buscar(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            canal: e.canal,
            para: e.para,
            texto: e.texto,
            referencia: e.referencia,
          }),
          signal: AbortSignal.timeout(10_000),
        });
      } catch {
        throw new ErroProvedorLembretes('sem_resposta');
      }
      if (!resposta.ok) throw new ErroProvedorLembretes(`http_${resposta.status}`);
      const corpo = (await resposta.json().catch(() => ({}))) as { id?: unknown };
      if (typeof corpo.id !== 'string' || !corpo.id) {
        throw new ErroProvedorLembretes('resposta_sem_id');
      }
      return { idProvedor: corpo.id };
    },
  };
}

/** E-mail pelo envio dos convites (Fase 28). Sem retorno de entrega: fica "enviado". */
export function provedorEmail(enviador: Enviador): ProvedorLembretes {
  let n = 0;
  return {
    nome: 'email',
    async enviar(e) {
      try {
        await enviador.enviar({ para: e.para, assunto: e.assunto, texto: e.texto });
      } catch {
        throw new ErroProvedorLembretes('email_recusado');
      }
      return { idProvedor: `email-${e.referencia}-${++n}` };
    },
  };
}

/** Um provedor por canal; canal sem provedor: erro `canal_indisponivel`. */
export function provedorPorCanal(
  mapa: Partial<Record<CanalLembrete, ProvedorLembretes>>,
): ProvedorLembretes {
  return {
    nome: 'por-canal',
    async enviar(e) {
      const p = mapa[e.canal];
      if (!p) throw new ErroProvedorLembretes('canal_indisponivel');
      return p.enviar(e);
    },
  };
}
