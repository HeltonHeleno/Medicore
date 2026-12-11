import AxeBuilder from '@axe-core/playwright';
import { abrir, expect, semTransicoes, test } from './fixtures.ts';

/**
 * 40.F (BL-17, D44) — Com o navegador em inglês, as datas continuam `dd/mm/aaaa`: nenhum campo
 * nativo de data ou hora; o calendário funciona pelo teclado e passa no axe.
 */
test.use({ locale: 'en-US' });

test('campo de data: dd/mm/aaaa em navegador em inglês, calendário pelo teclado', async ({
  page,
}) => {
  for (const rota of [
    '/pacientes/novo',
    '/consultas/nova',
    '/leitos/internar',
    '/emergencia/chegada',
    '/farmacia/entrada',
  ]) {
    await abrir(page, rota);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page.locator('input[type="date"], input[type="datetime-local"], input[type="time"]'),
    ).toHaveCount(0);
  }

  // Digitar só os números: a máscara põe as barras.
  await abrir(page, '/pacientes/novo');
  const nascimento = page.getByRole('textbox', { name: /Data de nascimento/ });
  await nascimento.pressSequentially('15031990');
  await expect(nascimento).toHaveValue('15/03/1990');

  // A agenda: escolher o dia pelo calendário, só com o teclado.
  await abrir(page, '/consultas');
  const data = page.getByRole('textbox', { name: /^Data/ });
  await expect(data).toHaveValue('09/11/2026');
  const botao = page.getByRole('button', { name: 'Escolher a data no calendário' });
  await botao.focus();
  await page.keyboard.press('Enter');
  const calendario = page.getByRole('dialog', { name: 'novembro de 2026' });
  await expect(calendario).toBeVisible();
  await expect(page.locator(':focus')).toHaveAccessibleName('segunda-feira, 9 de novembro de 2026');

  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(calendario).toBeHidden();
  await expect(page).toHaveURL(/data=2026-11-11/);
  await expect(data).toHaveValue('11/11/2026');

  await botao.click();
  await page.keyboard.press('PageDown');
  await expect(page.getByRole('dialog', { name: 'dezembro de 2026' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /de 2026$/ })).toBeHidden();
  await expect(botao).toBeFocused();
});
