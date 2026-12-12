import AxeBuilder from '@axe-core/playwright';
import {
  abrir,
  AGORA,
  entrarComo,
  expect,
  modoApi,
  novaAba,
  semTransicoes,
  test,
  toast,
} from './fixtures.ts';

const axe = async (page: import('@playwright/test').Page) => {
  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
};

/**
 * 39.T (BL-51.4) — Preferências: tema escuro, tabelas compactas e Consultas como página inicial
 * valem na hora e na próxima aba (sem login, no navegador; com login, na conta).
 */
test('meu perfil: preferências valem na hora e na próxima abertura', async ({ page, context }) => {
  await abrir(page, '/perfil');
  await expect(page.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Tema' }).selectOption('escuro');
  await page.getByRole('combobox', { name: /Densidade/ }).selectOption('compacta');
  await page.getByRole('combobox', { name: /Página inicial/ }).selectOption('/consultas');
  await page.getByRole('button', { name: 'Salvar preferências de uso' }).click();
  await toast(page, 'Preferências salvas.');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-densidade', 'compacta');
  await axe(page);

  // Outra aba: o Painel dá lugar à página inicial escolhida, já no tema e na densidade.
  const aba = await novaAba(context);
  await aba.goto('/');
  await expect(aba).toHaveURL(/\/consultas$/);
  await expect(aba.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(aba.locator('html')).toHaveAttribute('data-densidade', 'compacta');
  // Depois da primeira abertura, o Painel abre normalmente.
  await aba.getByRole('link', { name: 'Painel' }).first().click();
  await expect(aba).toHaveURL(/\/$/);
});

test.describe('com login', () => {
  test.skip(!modoApi, 'A conta só existe com a API.');
  test.use({ conta: 'recepcao' });

  test('nome de exibição no cabeçalho, sessões e preferências em outro navegador', async ({
    page,
    browser,
  }) => {
    await abrir(page, '/perfil');
    await expect(page.getByText(/Conta de demonstração/)).toBeVisible();
    await page.getByRole('textbox', { name: /Nome de exibição/ }).fill('Recepção Central');
    await page.getByRole('button', { name: 'Salvar dados' }).click();
    await toast(page, 'Dados salvos.');
    await page.getByRole('button', { name: 'Menu do usuário' }).click();
    await expect(page.getByRole('menu').getByText('Recepção Central')).toBeVisible();
    await page.keyboard.press('Escape');

    const sessoes = page.getByRole('table', { name: 'Sessões abertas' });
    await expect(sessoes.getByText('Este navegador')).toBeVisible();
    await expect(sessoes).toContainText('Chrome no Windows');

    await page.getByRole('combobox', { name: /Página inicial/ }).selectOption('/leitos');
    await page.getByRole('combobox', { name: 'Tema' }).selectOption('escuro');
    await page.getByRole('button', { name: 'Salvar preferências de uso' }).click();
    await toast(page, 'Preferências salvas.');
    await axe(page);

    // Outro navegador (contexto novo, sem nada guardado): a conta traz as preferências.
    const outro = await browser.newContext();
    const pagina = await outro.newPage();
    await pagina.clock.install({ time: AGORA });
    await entrarComo(pagina, 'recepcao');
    await pagina.goto('/');
    await expect(pagina).toHaveURL(/\/leitos$/);
    await expect(pagina.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(pagina.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();

    // A primeira sessão vê a segunda na lista e a encerra.
    await page.reload();
    await expect(sessoes.getByRole('row')).toHaveCount(3);
    await page.getByRole('button', { name: 'Encerrar as outras' }).click();
    await toast(page, '1 sessão encerrada.');
    await expect(sessoes.getByRole('row')).toHaveCount(2);
    await outro.close();
  });
});
