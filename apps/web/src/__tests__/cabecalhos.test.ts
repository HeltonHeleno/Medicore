/**
 * Fase 30 (BL-04.1) — Os cabeçalhos de segurança da Vercel (`vercel.json`): o CSP precisa liberar o
 * script do tema do `index.html` pelo hash. Mudou o script, mudou o hash: este teste avisa.
 */
import html from '../../index.html?raw';
import vercelJson from '../../../../vercel.json?raw';

const vercel = JSON.parse(vercelJson) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const todas = vercel.headers.find((h) => h.source === '/(.*)')!.headers;
const valor = (k: string) => todas.find((h) => h.key === k)?.value;

describe('cabeçalhos de segurança da Vercel', () => {
  it('o CSP libera o script do tema pelo hash, e nada mais inline', async () => {
    const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
    expect(inline).toHaveLength(1);
    const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inline[0]!));
    const hash = btoa(String.fromCharCode(...new Uint8Array(resumo)));
    const csp = valor('Content-Security-Policy')!;
    expect(csp).toContain(`script-src 'self' 'sha256-${hash}'`);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it('HSTS de 2 anos, nosniff, sem moldura e referrer restrito', () => {
    expect(valor('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains; preload');
    expect(valor('X-Content-Type-Options')).toBe('nosniff');
    expect(valor('X-Frame-Options')).toBe('DENY');
    expect(valor('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });
});

describe('zod sem eval (CSP)', () => {
  it('liga o modo jitless pela configuração global, mantendo a que já existir', async () => {
    const g = globalThis as { __zod_globalConfig?: Record<string, unknown> };
    g.__zod_globalConfig = { ...g.__zod_globalConfig, outra: 1 };
    await import('../zod-sem-eval');
    expect(g.__zod_globalConfig).toMatchObject({ jitless: true, outra: 1 });
  });
});
