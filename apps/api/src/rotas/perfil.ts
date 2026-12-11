/**
 * Fase 39 (BL-51) — "Meu perfil": rotas da própria conta (qualquer sessão ativa; a guarda confere a
 * sessão e o código de segurança das gravações). Nada aqui mexe na conta de outra pessoa.
 */
import {
  codigoMfa,
  codigosRecuperacao,
  configuracaoMfaPerfil,
  confirmacaoSenha,
  edicaoPerfil,
  entradaFoto,
  idSessao,
  perfilUsuario,
  preferencias,
  resultadoEncerramento,
  sessoesAbertas,
  trocaSenha,
} from '@medicore/dominio/contrato/perfil';
import { ErroNaoEncontrado } from '@medicore/dominio/erros';
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Banco } from '../banco/conexao';
import * as p from '../acesso/perfil';

const tags = ['perfil'];
const semCache = (r: FastifyReply) => r.header('Cache-Control', 'no-store');

export function rotasPerfil(banco: Banco): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/perfil',
      {
        schema: {
          tags,
          summary: 'BL-51.1: o perfil da própria conta',
          response: { 200: perfilUsuario },
        },
      },
      async (req, res) => {
        semCache(res);
        return p.obterPerfil(banco, req.sessao!);
      },
    );

    app.put(
      '/perfil',
      {
        schema: {
          tags,
          summary:
            'BL-51.1: nome de exibição e telefone (nome do cadastro e e-mail, só o Administrador)',
          body: edicaoPerfil,
          response: { 200: perfilUsuario },
        },
      },
      async (req) => p.editarPerfil(banco, req.sessao!, req.body),
    );

    app.get(
      '/perfil/foto',
      {
        schema: {
          tags,
          summary: 'A foto da própria conta (imagem); 404 sem foto',
          querystring: z.object({ v: z.string().max(40).optional() }),
        },
      },
      async (req, res) => {
        const foto = await p.lerFoto(banco, req.sessao!.usuario.id);
        if (!foto) throw new ErroNaoEncontrado(tpf.foto.semFoto);
        // O endereço leva a versão (`?v=`): pode ficar no cache do navegador, só dele.
        res.header('Cache-Control', 'private, max-age=86400');
        res.header('Content-Type', foto.tipo);
        res.header('X-Content-Type-Options', 'nosniff');
        return res.send(foto.bytes);
      },
    );

    app.put(
      '/perfil/foto',
      {
        schema: {
          tags,
          summary: 'BL-51.1: troca a foto (imagem já reduzida pelo navegador)',
          body: entradaFoto,
          response: { 200: perfilUsuario },
        },
      },
      async (req) => p.trocarFoto(banco, req.sessao!, req.body.foto),
    );

    app.delete(
      '/perfil/foto',
      { schema: { tags, summary: 'BL-51.1: remove a foto', response: { 200: perfilUsuario } } },
      async (req) => p.removerFoto(banco, req.sessao!),
    );

    app.post(
      '/perfil/senha',
      {
        schema: {
          tags,
          summary:
            'BL-51.2: troca a senha (confere a atual; R-AU1) e encerra as outras sessões da conta',
          body: trocaSenha,
          response: { 200: resultadoEncerramento },
        },
      },
      async (req) => p.trocarSenha(banco, req.sessao!, req.body.senhaAtual, req.body.senhaNova),
    );

    app.post(
      '/perfil/mfa/iniciar',
      {
        schema: {
          tags,
          summary: 'BL-51.3: segredo novo do MFA (pendente até o primeiro código); pede a senha',
          body: confirmacaoSenha,
          response: { 200: configuracaoMfaPerfil },
        },
      },
      async (req, res) => {
        semCache(res);
        return p.iniciarMfa(banco, req.sessao!, req.body.senhaAtual);
      },
    );

    app.post(
      '/perfil/mfa/concluir',
      {
        schema: {
          tags,
          summary:
            'BL-51.3: o primeiro código liga o segredo novo e devolve os códigos de recuperação',
          body: codigoMfa,
          response: { 200: codigosRecuperacao },
        },
      },
      async (req, res) => {
        semCache(res);
        return p.concluirMfa(banco, req.sessao!, req.body.codigo);
      },
    );

    app.post(
      '/perfil/mfa/codigos',
      {
        schema: {
          tags,
          summary: 'BL-51.3: códigos de recuperação novos (os anteriores deixam de valer)',
          body: confirmacaoSenha,
          response: { 200: codigosRecuperacao },
        },
      },
      async (req, res) => {
        semCache(res);
        return p.novosCodigos(banco, req.sessao!, req.body.senhaAtual);
      },
    );

    app.post(
      '/perfil/mfa/desligar',
      {
        schema: {
          tags,
          summary: 'BL-51.3: desliga o MFA (só se o perfil não exigir, R-AU2)',
          body: confirmacaoSenha,
          response: { 200: perfilUsuario },
        },
      },
      async (req) => p.desligarMfa(banco, req.sessao!, req.body.senhaAtual),
    );

    app.get(
      '/perfil/sessoes',
      {
        schema: {
          tags,
          summary: 'BL-51.3: as sessões abertas da conta, com o dispositivo e o último uso',
          response: { 200: sessoesAbertas },
        },
      },
      async (req, res) => {
        semCache(res);
        return p.listarSessoes(banco, req.sessao!);
      },
    );

    app.delete(
      '/perfil/sessoes/:id',
      {
        schema: {
          tags,
          summary: 'BL-51.3: encerra uma sessão da conta (a atual sai por "Sair")',
          params: idSessao,
          response: { 204: z.null() },
        },
      },
      async (req, res) => {
        await p.encerrarSessaoDaConta(banco, req.sessao!, req.params.id);
        return res.status(204).send(null);
      },
    );

    app.post(
      '/perfil/sessoes/encerrar-outras',
      {
        schema: {
          tags,
          summary: 'BL-51.3: encerra todas as outras sessões da conta',
          response: { 200: resultadoEncerramento },
        },
      },
      async (req) => p.encerrarOutrasSessoes(banco, req.sessao!),
    );

    app.put(
      '/perfil/preferencias',
      {
        schema: {
          tags,
          summary: 'BL-51.4: tema, página inicial, densidade e idioma (valem em outro navegador)',
          body: preferencias,
          response: { 200: preferencias },
        },
      },
      async (req) => p.salvarPreferencias(banco, req.sessao!, req.body),
    );
  };
}
