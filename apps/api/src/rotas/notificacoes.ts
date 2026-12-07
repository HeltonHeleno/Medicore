/**
 * Fase 37 (BL-44, D42) — O sino: a lista do usuário (consultada a cada 30 s até o BL-06), marcar
 * como lidas e as preferências. Qualquer perfil com sessão; cada um vê só os grupos do perfil.
 */
import {
  entradaLidas,
  listaNotificacoes,
  preferenciasNotificacao,
  respostaPreferencias,
} from '@medicore/dominio/contrato/notificacoes';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import type { Banco } from '../banco/conexao';
import * as s from '../servicos/notificacoes';

const tags = ['notificações'];

/** O usuário da sessão (a guarda garante a sessão: as rotas pedem `ver`). */
const quem = (req: FastifyRequest): s.UsuarioNotificado => ({
  id: req.sessao!.usuario.id,
  perfis: req.sessao!.usuario.perfis,
});

export function rotasNotificacoes(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/notificacoes',
      {
        schema: {
          tags,
          summary: 'BL-44.2: as notificações de agora dos grupos do perfil, com as não lidas',
          response: { 200: listaNotificacoes },
        },
      },
      async (req, res) => {
        res.header('Cache-Control', 'no-store');
        return s.listarNotificacoes(banco, quem(req));
      },
    );

    app.post(
      '/notificacoes/lidas',
      {
        schema: {
          tags,
          summary: 'BL-44.3: marca como lidas as chaves abertas, ou todas ("Marcar todas")',
          body: entradaLidas,
          response: { 200: listaNotificacoes },
        },
      },
      async (req) => s.marcarLidas(banco, quem(req), req.body),
    );

    app.get(
      '/notificacoes/preferencias',
      {
        schema: {
          tags,
          summary: 'BL-44.4: os grupos desligados pelo usuário',
          response: { 200: respostaPreferencias },
        },
      },
      async (req) => s.obterPreferencias(banco, quem(req)),
    );

    app.put(
      '/notificacoes/preferencias',
      {
        schema: {
          tags,
          summary:
            'BL-44.4: desliga grupos de aviso (os de alta prioridade continuam chegando; grupos fora do perfil são ignorados)',
          body: preferenciasNotificacao,
          response: { 200: respostaPreferencias },
        },
      },
      async (req) => s.salvarPreferencias(banco, quem(req), req.body),
    );
  };
}
