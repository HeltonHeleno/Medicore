/**
 * Fase 30 (BL-04.1, 30.F.1) — O app funciona com os cabeçalhos de segurança da Vercel: cada página
 * é servida com o CSP do `vercel.json`, e nenhuma tela abre com conteúdo bloqueado (script, estilo,
 * imagem, chamada à API, Sentry).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrir, expect, test } from './fixtures.ts';

const vercel = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../vercel.json'), 'utf8'),
) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const cabecalhos = Object.fromEntries(
  vercel.headers.find((h) => h.source === '/(.*)')!.headers.map((h) => [h.key, h.value]),
);

const TELAS = [
  '/',
  '/pacientes',
  '/pacientes/pac-ana-silva',
  '/leitos',
  '/emergencia',
  '/farmacia',
  '/consultas',
  '/configuracoes',
];

test('as telas principais abrem com o CSP da Vercel, sem nada bloqueado', async ({ page }) => {
  // O `vite preview` não aplica o vercel.json: o teste aplica os cabeçalhos em cada página.
  await page.route('**/*', async (rota) => {
    if (rota.request().resourceType() !== 'document') return rota.fallback();
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, headers: { ...resposta.headers(), ...cabecalhos } });
  });
  await page.addInitScript(() => {
    (window as unknown as { violacoes: string[] }).violacoes = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { violacoes: string[] }).violacoes.push(
        `${e.violatedDirective} ${e.blockedURI}`,
      ),
    );
  });
  for (const tela of TELAS) {
    await abrir(page, tela);
    await expect(page.locator('main h1').first()).toBeVisible();
    const violacoes = await page.evaluate(
      () => (window as unknown as { violacoes: string[] }).violacoes,
    );
    expect(violacoes, tela).toEqual([]);
  }
  // O tema salvo (script inline liberado pelo hash) é aplicado antes de desenhar.
  await page.evaluate(() => localStorage.setItem('medicore-tema', 'dark'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
