/**
 * Fase 46 (BL-15.3, BL-15.4) — Rotas dos lembretes:
 * - `GET /consultas/:id/lembretes` (quem vê a agenda);
 * - `GET /lembrete/:token` e `POST /lembrete/:token/resposta`: o link da mensagem, **públicos**
 *   (o token de 32 bytes é a credencial; só o hash fica no banco);
 * - `POST /lembretes/retorno`: o provedor informa a entrega e a resposta do paciente, **assinado**
 *   com HMAC-SHA256 do corpo (`X-Medicore-Assinatura: sha256=<hex>`). Sem o segredo configurado,
 *   a rota não existe.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  lembrete,
  lembretePublico,
  respostaLembretePublico,
  retornoProvedor,
} from '@medicore/dominio/contrato/cadastros';
import { ErroPermissao } from '@medicore/dominio/erros';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import {
  listarLembretesDaConsulta,
  obterLembretePublico,
  registrarRetorno,
  responderLembretePublico,
} from '../lembretes/servico';

const tags = ['lembretes'];
const comToken = z.object({ token: z.string().min(20).max(100) });

export const CABECALHO_ASSINATURA = 'x-medicore-assinatura';

/** `sha256=<hex>` do corpo, com o segredo (o provedor calcula o mesmo). */
export const assinar = (segredo: string, corpo: string) =>
  `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`;

function assinaturaConfere(segredo: string, corpo: string, enviada: unknown): boolean {
  if (typeof enviada !== 'string') return false;
  const esperada = Buffer.from(assinar(segredo, corpo));
  const recebida = Buffer.from(enviada);
  return esperada.length === recebida.length && timingSafeEqual(esperada, recebida);
}

export function rotasLembretes(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/consultas/:id/lembretes',
      {
        schema: {
          tags,
          summary: 'BL-15.4: os lembretes da consulta (situação de cada envio e a resposta)',
          params: z.object({ id: z.string() }),
          response: { 200: z.array(lembrete) },
        },
      },
      async (req) => listarLembretesDaConsulta(banco, req.params.id),
    );

    app.get(
      '/lembrete/:token',
      {
        schema: {
          tags,
          summary: 'BL-15.3: a página do link (público; o token é a credencial)',
          params: comToken,
          response: { 200: lembretePublico },
        },
      },
      async (req, res) => {
        res.header('Cache-Control', 'no-store');
        return obterLembretePublico(banco, req.params.token);
      },
    );

    app.post(
      '/lembrete/:token/resposta',
      {
        schema: {
          tags,
          summary: 'BL-15.3: confirmar, cancelar ou não receber mais (público, pelo token)',
          params: comToken,
          body: respostaLembretePublico,
          response: { 200: lembretePublico },
        },
      },
      async (req, res) => {
        res.header('Cache-Control', 'no-store');
        return responderLembretePublico(banco, req.params.token, req.body.acao);
      },
    );
  };
}

/** O retorno do provedor, num plugin à parte (o corpo cru é preciso para a assinatura). */
export function rotasRetornoLembretes(banco: Banco, segredo: string): FastifyPluginAsyncZod {
  return async (app) => {
    app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, corpo, feito) => {
      (req as unknown as { corpoBruto: string }).corpoBruto = String(corpo);
      try {
        feito(null, JSON.parse(String(corpo)));
      } catch (erro) {
        (erro as { statusCode?: number }).statusCode = 400;
        feito(erro as Error, undefined);
      }
    });
    app.post(
      '/lembretes/retorno',
      {
        schema: {
          tags,
          summary:
            'BL-15.3/15.4: retorno do provedor (entrega, leitura, resposta), assinado com HMAC-SHA256',
          body: retornoProvedor,
          response: { 200: z.object({ aplicado: z.boolean() }) },
        },
        preValidation: async (req) => {
          const corpo = (req as unknown as { corpoBruto?: string }).corpoBruto ?? '';
          if (!assinaturaConfere(segredo, corpo, req.headers[CABECALHO_ASSINATURA])) {
            throw new ErroPermissao('assinatura do provedor');
          }
        },
      },
      async (req) => registrarRetorno(banco, req.body),
    );
  };
}
