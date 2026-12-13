/**
 * Fase 39 (BL-51) — Preferências (padrões e valores estranhos), o resumo do dispositivo, o
 * contrato de "Meu perfil" e o cliente HTTP.
 */
import { describe, expect, it, vi } from 'vitest';
import type { RequisicaoApi } from '../cliente/cadastros';
import { criarClientePerfil } from '../cliente/perfil';
import { normalizarPreferencias, PREFERENCIAS_PADRAO } from '../config/preferencias';
import { respostaSessao } from '../contrato/acesso';
import {
  codigoMfa,
  edicaoPerfil,
  entradaFoto,
  FOTO_MAX_CARACTERES,
  idSessao,
  preferencias,
} from '../contrato/perfil';
import { tpf } from '../i18n/pt-BR/perfil';
import { descreverDispositivo } from '../utils/dispositivo';

describe('preferências (BL-51.4)', () => {
  it('completa com os padrões e ignora o que não conhece', () => {
    expect(normalizarPreferencias(undefined)).toEqual(PREFERENCIAS_PADRAO);
    expect(normalizarPreferencias('x')).toEqual(PREFERENCIAS_PADRAO);
    expect(
      normalizarPreferencias({
        tema: 'escuro',
        paginaInicial: '/farmacia',
        densidade: 'roxa',
        x: 1,
      }),
    ).toEqual({ ...PREFERENCIAS_PADRAO, tema: 'escuro', paginaInicial: '/farmacia' });
  });

  it('Fase 42: aviso sonoro desligado por padrão; só booleano vale', () => {
    expect(PREFERENCIAS_PADRAO.somAlertas).toBe(false);
    expect(normalizarPreferencias({ somAlertas: true }).somAlertas).toBe(true);
    expect(normalizarPreferencias({ somAlertas: 'sim' }).somAlertas).toBe(false);
    const { somAlertas: _, ...semSom } = PREFERENCIAS_PADRAO;
    expect(preferencias.safeParse(semSom).success).toBe(true);
    expect(preferencias.safeParse({ ...PREFERENCIAS_PADRAO, somAlertas: 1 }).success).toBe(false);
  });

  it('o contrato só aceita os valores da lista', () => {
    expect(preferencias.safeParse(PREFERENCIAS_PADRAO).success).toBe(true);
    expect(preferencias.safeParse({ ...PREFERENCIAS_PADRAO, idioma: 'en' }).success).toBe(false);
    expect(preferencias.safeParse({ ...PREFERENCIAS_PADRAO, extra: 1 }).success).toBe(false);
    // A sessão pode vir sem preferências (servidor antigo) ou com elas.
    const s = {
      etapa: 'ativa',
      csrf: 'x',
      expiraEm: '2026-11-09T12:00:00.000Z',
      usuario: { id: 'u', nome: 'Ana', email: 'a@b.c', perfis: [], demonstracao: false },
    };
    expect(respostaSessao.safeParse(s).success).toBe(true);
    expect(
      respostaSessao.safeParse({
        ...s,
        usuario: { ...s.usuario, nomeExibicao: 'Aninha', preferencias: PREFERENCIAS_PADRAO },
      }).success,
    ).toBe(true);
  });
});

describe('dispositivo da sessão (BL-51.3)', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36',
      'Chrome no Windows',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/141.0 Safari/537.36 Edg/141.0',
      'Edge no Windows',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox no Linux'],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
      'Safari no macOS',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1',
      'Safari no iPhone',
    ],
    [
      'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 SamsungBrowser/27.0 Chrome/125 Mobile',
      'Samsung Internet no Android',
    ],
    [
      'Mozilla/5.0 (X11; CrOS x86_64) AppleWebKit/537.36 Chrome/141 Safari/537.36 OPR/110',
      'Opera no ChromeOS',
    ],
    ['Mozilla/5.0 (iPad; CPU OS 18_0) CriOS/141 Mobile', 'Chrome no iPad'],
    [
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/141.0 Safari/537.36',
      'Chrome no Linux',
    ],
  ])('%s', (ua, esperado) => expect(descreverDispositivo(ua)).toBe(esperado));

  it('sem User-Agent', () => {
    expect(descreverDispositivo(undefined)).toBe('Navegador no sistema desconhecido');
    expect(descreverDispositivo('curl/8')).toBe('Navegador no sistema desconhecido');
  });
});

describe('contrato de "Meu perfil"', () => {
  it('dados: em branco apaga; telefone só com dígitos e válido', () => {
    expect(edicaoPerfil.parse({ nomeExibicao: '  ', telefone: '' })).toEqual({
      nomeExibicao: null,
      telefone: null,
    });
    expect(edicaoPerfil.parse({ nomeExibicao: ' Rita ', telefone: '(11) 3456-7890' })).toEqual({
      nomeExibicao: 'Rita',
      telefone: '1134567890',
    });
    expect(edicaoPerfil.safeParse({ nomeExibicao: 'R', telefone: '' }).success).toBe(false);
    expect(edicaoPerfil.safeParse({ nomeExibicao: 'x'.repeat(81), telefone: '' }).success).toBe(
      false,
    );
    expect(edicaoPerfil.safeParse({ nomeExibicao: 'Rita', telefone: '12' }).success).toBe(false);
  });

  it('foto: só JPG, PNG ou WebP em base64, até o limite', () => {
    expect(entradaFoto.safeParse({ foto: 'data:image/png;base64,iVBORw0KGgo=' }).success).toBe(
      true,
    );
    expect(entradaFoto.safeParse({ foto: 'data:image/svg+xml;base64,PHN2Zz4=' }).success).toBe(
      false,
    );
    expect(entradaFoto.safeParse({ foto: 'data:image/jpeg;base64,<script>' }).success).toBe(false);
    const grande = 'data:image/jpeg;base64,' + 'A'.repeat(FOTO_MAX_CARACTERES);
    const r = entradaFoto.safeParse({ foto: grande });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe(tpf.foto.invalida);
  });

  it('código do MFA e id da sessão', () => {
    expect(codigoMfa.safeParse({ codigo: ' 123456 ' }).success).toBe(true);
    expect(codigoMfa.safeParse({ codigo: '123' }).success).toBe(false);
    expect(idSessao.safeParse({ id: 'a'.repeat(64) }).success).toBe(true);
    expect(idSessao.safeParse({ id: '../x' }).success).toBe(false);
  });

  it('textos com número e plural', () => {
    expect(tpf.senha.salva(0)).toBe('Senha trocada.');
    expect(tpf.senha.salva(1)).toBe('Senha trocada. 1 outra sessão foi encerrada.');
    expect(tpf.senha.salva(3)).toBe('Senha trocada. 3 outras sessões foram encerradas.');
    expect(tpf.mfa.codigosRestantes(1)).toBe('1 código de recuperação ainda não usado.');
    expect(tpf.mfa.codigosRestantes(9)).toContain('9 códigos');
    expect(tpf.sessoes.encerradas(1)).toBe('1 sessão encerrada.');
    expect(tpf.sessoes.encerradas(2)).toBe('2 sessões encerradas.');
    expect(tpf.foto.alt('Ana')).toBe('Foto de Ana');
    expect(tpf.sessoes.encerrarDe('Chrome no Windows')).toBe(
      'Encerrar a sessão de Chrome no Windows',
    );
  });
});

describe('cliente', () => {
  it('chama cada rota com o método e o corpo certos', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: {} }));
    const c = criarClientePerfil(transporte);
    await c.obter();
    await c.editar({ nomeExibicao: 'Rita', telefone: '' });
    await c.trocarFoto('data:image/png;base64,AA==');
    await c.removerFoto();
    await c.trocarSenha('a', 'b');
    await c.iniciarMfa('a');
    await c.concluirMfa('123456');
    await c.novosCodigos('a');
    await c.desligarMfa('a');
    await c.sessoes();
    await c.encerrarSessao('ab');
    await c.encerrarOutras();
    await c.salvarPreferencias(PREFERENCIAS_PADRAO);
    expect(transporte.mock.calls.map(([r]) => `${r.metodo} ${r.caminho}`)).toEqual([
      'GET /perfil',
      'PUT /perfil',
      'PUT /perfil/foto',
      'DELETE /perfil/foto',
      'POST /perfil/senha',
      'POST /perfil/mfa/iniciar',
      'POST /perfil/mfa/concluir',
      'POST /perfil/mfa/codigos',
      'POST /perfil/mfa/desligar',
      'GET /perfil/sessoes',
      'DELETE /perfil/sessoes/ab',
      'POST /perfil/sessoes/encerrar-outras',
      'PUT /perfil/preferencias',
    ]);
    expect(transporte.mock.calls[4]![0].corpo).toEqual({ senhaAtual: 'a', senhaNova: 'b' });
  });
});
