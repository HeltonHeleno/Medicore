import { abrir, expect, test } from './fixtures.ts';

/**
 * 37.T.1 (BL-44) — O sino: o número de não lidas no botão; abrir uma notificação leva ao registro e
 * a marca como lida; "Ver todas"; "Marcar todas como lidas" zera o número.
 */
test('notificações: do sino ao registro; ver todas; marcar todas', async ({ page }) => {
  await abrir(page, '/');
  const sino = page.getByRole('button', { name: /^Notificações, \d+ não lidas?$/ });
  await expect(sino).toBeVisible();
  const n = Number(/(\d+) não lida/.exec((await sino.getAttribute('aria-label'))!)![1]);

  await sino.click();
  const painel = page.getByRole('region', { name: 'Notificações recentes' });
  const item = painel.getByRole('link', { name: /\(não lida\)/ }).first();
  const destino = await item.getAttribute('href');
  await item.click();
  await expect(page).toHaveURL(new RegExp(`${destino!.replace(/[?]/g, '\\?')}$`));
  await expect(painel).toBeHidden();
  await expect(page.getByRole('button', { name: /^Notificações, / })).toHaveAttribute(
    'aria-label',
    n - 1 === 1 ? 'Notificações, 1 não lida' : `Notificações, ${n - 1} não lidas`,
  );

  await page.getByRole('button', { name: /^Notificações, / }).click();
  await painel.getByRole('link', { name: 'Ver todas' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Notificações' })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar todas como lidas' }).click();
  await expect(page.getByRole('button', { name: 'Notificações, nenhuma não lida' })).toBeVisible();
  await page.getByRole('button', { name: /^Não lidas \(0\)/ }).click();
  await expect(page.getByText('Nenhuma notificação não lida.')).toBeVisible();
});
