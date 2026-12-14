/** Fase 46 (BL-15.0, D49) — Provedores de mensagens e a configuração dos lembretes. */
import { enviadorEmMemoria } from '../src/acesso/email';
import { lerConfig } from '../src/config';
import {
  ErroProvedorLembretes,
  provedorEmail,
  provedorHttp,
  provedorPorCanal,
  provedorSimulado,
} from '../src/lembretes/provedor';

const envio = {
  canal: 'sms' as const,
  para: '11987654321',
  assunto: 'A',
  texto: 'T',
  referencia: 'l1',
};
const codigo = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ErroProvedorLembretes);
    expect((e as Error).message).not.toContain('11987654321');
    return (e as ErroProvedorLembretes).codigo;
  }
  throw new Error('deveria ter falhado');
};

describe('provedores', () => {
  it('http: contrato neutro (POST com o token; resposta com o id); falhas viram códigos', async () => {
    const chamadas: { url: string; init: RequestInit }[] = [];
    const ok = provedorHttp('https://gw.teste/enviar', 'token-1234567890abcd', (async (
      url: string,
      init: RequestInit,
    ) => {
      chamadas.push({ url, init });
      return new Response(JSON.stringify({ id: 'abc' }), { status: 200 });
    }) as typeof fetch);
    expect(await ok.enviar(envio)).toEqual({ idProvedor: 'abc' });
    expect(chamadas[0]!.url).toBe('https://gw.teste/enviar');
    expect(chamadas[0]!.init.headers).toMatchObject({
      Authorization: 'Bearer token-1234567890abcd',
    });
    expect(JSON.parse(String(chamadas[0]!.init.body))).toEqual({
      canal: 'sms',
      para: '11987654321',
      texto: 'T',
      referencia: 'l1',
    });
    const com = (r: () => Promise<Response>) =>
      provedorHttp('https://gw', 't'.repeat(20), r as unknown as typeof fetch);
    expect(await codigo(com(async () => new Response('x', { status: 502 })).enviar(envio))).toBe(
      'http_502',
    );
    expect(await codigo(com(async () => new Response('{}', { status: 200 })).enviar(envio))).toBe(
      'resposta_sem_id',
    );
    expect(
      await codigo(
        com(async () => {
          throw new Error('rede');
        }).enviar(envio),
      ),
    ).toBe('sem_resposta');
  });

  it('e-mail pelo envio dos convites; por canal; simulado', async () => {
    const caixa = enviadorEmMemoria();
    const email = provedorEmail(caixa);
    expect((await email.enviar({ ...envio, canal: 'email', para: 'a@b.com' })).idProvedor).toMatch(
      /^email-l1-/,
    );
    expect(caixa.caixa).toEqual([{ para: 'a@b.com', assunto: 'A', texto: 'T' }]);
    const recusa = provedorEmail({
      configurado: true,
      async enviar() {
        throw new Error('x');
      },
    });
    expect(await codigo(recusa.enviar(envio))).toBe('email_recusado');

    const sim = provedorSimulado();
    const porCanal = provedorPorCanal({ sms: sim });
    expect(await porCanal.enviar(envio)).toEqual({ idProvedor: 'sim-1' });
    expect(await codigo(porCanal.enviar({ ...envio, canal: 'whatsapp' }))).toBe(
      'canal_indisponivel',
    );
    sim.falhar.add('11987654321');
    expect(await codigo(sim.enviar(envio))).toBe('simulado_recusou');
  });
});

describe('configuração (D49)', () => {
  const base = { DATABASE_URL: 'postgres://u@h:5432/b' };
  it('simulado nunca na produção; http pede URL, token e endereço', () => {
    expect(lerConfig(base).LEMBRETES_PROVEDOR).toBe('nenhum');
    expect(lerConfig({ ...base, LEMBRETES_PROVEDOR: 'simulado' }).LEMBRETES_PROVEDOR).toBe(
      'simulado',
    );
    expect(() =>
      lerConfig({ ...base, AMBIENTE: 'producao', LEMBRETES_PROVEDOR: 'simulado' }),
    ).toThrow(/LEMBRETES_PROVEDOR=simulado/);
    expect(() => lerConfig({ ...base, LEMBRETES_PROVEDOR: 'http' })).toThrow(/LEMBRETES_URL/);
    expect(
      lerConfig({
        ...base,
        LEMBRETES_PROVEDOR: 'http',
        LEMBRETES_URL: 'https://gw.teste',
        LEMBRETES_TOKEN: 'token-1234567890abcd',
        LEMBRETES_ENDERECO: 'Rua do Hospital, 100',
      }).LEMBRETES_URL,
    ).toBe('https://gw.teste');
    expect(() => lerConfig({ ...base, LEMBRETES_RETORNO_SEGREDO: 'curto' })).toThrow();
  });
});
