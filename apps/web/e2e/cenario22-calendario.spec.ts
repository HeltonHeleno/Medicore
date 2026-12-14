/**
 * Fase 43 (43.T, BL-11, D46) — Agenda em semana e mês: arrastar uma consulta para outro horário,
 * a mesma mudança pelo teclado ("Mover para…"), a contagem do mês com o link para o dia, axe nas
 * duas visões e, no celular, a lista do dia no lugar da grade.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  abrir,
  expect,
  pacienteLivre,
  nomeExibido,
  semTransicoes,
  test,
  toast,
} from './fixtures.ts';

const DIA = '2026-11-24'; // terça, fora da janela dos dados de exemplo (±7 dias)
const SEMANA = `/consultas?visao=semana&data=${DIA}&medicoId=med-paulo-mendes`;

/** Agenda pela tela, como a recepção faria. */
async function agendar(page: Page, pacienteId: string, hora: string) {
  await abrir(
    page,
    `/consultas/nova?pacienteId=${pacienteId}&medicoId=med-paulo-mendes&data=${DIA}`,
  );
  await page.getByRole('radio', { name: new RegExp(`^${hora}`) }).click();
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);
}

const celula = (page: Page, dia: string, linha: string) =>
  page.locator(`td[data-dia="${dia}"][data-linha="${linha}"]`);

test('arrastar a consulta para outro dia e horário da semana', async ({ page }) => {
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page);
  await agendar(page, p.id, '09:00');
  await page.setViewportSize({ width: 1280, height: 1200 }); // origem e destino na tela
  await abrir(page, SEMANA);
  const tabela = page.getByRole('table', { name: /Consultas da semana de 22\/11\/2026/ });
  await expect(tabela).toBeVisible();
  const bloco = celula(page, DIA, '09:00').locator('[data-consulta]');
  await expect(bloco).toHaveAttribute('draggable', 'true');

  // Arraste em passos: a grade marca os horários livres do médico antes de soltar.
  const alvo = celula(page, '2026-11-25', '10:00');
  const caixa = (await bloco.boundingBox())!;
  const destino = (await alvo.boundingBox())!;
  await page.mouse.move(caixa.x + 8, caixa.y + caixa.height - 6);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 30, caixa.y + caixa.height + 10, { steps: 5 });
  await page.mouse.move(destino.x + destino.width / 2, destino.y + 6, { steps: 10 });
  await expect(alvo).toHaveAttribute('data-soltavel', 'true');
  await page.mouse.move(destino.x + destino.width / 2 + 2, destino.y + 8, { steps: 2 });
  await page.mouse.up();

  await toast(page, 'Consulta movida para quarta, 25/11 às 10:00.');
  await expect(alvo.getByRole('link', { name: new RegExp(nomeExibido(p)) })).toBeVisible();
  await expect(celula(page, DIA, '09:00').locator('[data-consulta]')).toHaveCount(0);

  // O detalhe registra o reagendamento.
  await alvo.getByRole('link', { name: new RegExp(nomeExibido(p)) }).click();
  await expect(page.getByText(/Reagendada/).first()).toBeVisible();
});

test('"Mover para…" pelo teclado faz a mesma mudança', async ({ page }) => {
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page, { pular: 1 });
  await agendar(page, p.id, '09:30');
  await abrir(page, SEMANA);
  const menu = page.getByRole('button', { name: `Mais ações para ${nomeExibido(p)}, 09:30` });
  const mover = page.getByRole('menuitem', { name: 'Mover para…' });
  // Fase 46: no modo API a semana pode recarregar (tempo real) logo depois de abrir e fechar o
  // menu; abre de novo pelo teclado enquanto ele não estiver aberto.
  await expect(async () => {
    if ((await menu.getAttribute('aria-expanded')) !== 'true') {
      await menu.focus();
      await page.keyboard.press('Enter');
    }
    await expect(mover).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await mover.press('Enter');
  const dialogo = page.getByRole('dialog', { name: `Mover a consulta de ${nomeExibido(p)}` });
  await expect(dialogo).toBeVisible();
  const onze = dialogo.getByRole('radio', { name: /^11:00/ });
  await onze.focus();
  await page.keyboard.press('Space');
  await expect(onze).toHaveAttribute('aria-checked', 'true');
  await dialogo.getByRole('button', { name: 'Mover consulta' }).press('Enter');
  await toast(page, 'Consulta movida para terça, 24/11 às 11:00.');
  await expect(dialogo).toBeHidden();
  await expect(
    celula(page, DIA, '11:00').getByRole('link', { name: new RegExp(nomeExibido(p)) }),
  ).toBeVisible();
});

test('mês: contagem por dia e o link abre o dia com o filtro', async ({ page }) => {
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page, { pular: 2 });
  await agendar(page, p.id, '10:00');
  await abrir(page, `/consultas?visao=mes&data=${DIA}&medicoId=med-paulo-mendes`);
  await expect(page.getByText('Novembro de 2026', { exact: true })).toBeVisible();
  const dia = page.getByRole('link', {
    name: /^Terça-feira, 24 de novembro: 1 consulta, 1 agendada\. Abrir o dia$/i,
  });
  await expect(dia).toBeVisible();
  await expect(page.locator('a[aria-current="date"]')).toHaveAccessibleName(/9 de novembro/);
  await dia.click();
  await expect(page).toHaveURL(/\/consultas\?data=2026-11-24&medicoId=med-paulo-mendes$/);
  await expect(page.getByText('Terça-feira, 24 de novembro')).toBeVisible();
  await expect(page.getByRole('link', { name: nomeExibido(p) })).toBeVisible();
});

test('axe: semana e mês sem violações', async ({ page }) => {
  for (const url of [
    '/consultas?visao=semana',
    `/consultas?visao=mes&data=${DIA}`,
    '/consultas?visao=semana&medicoId=med-paulo-mendes',
  ]) {
    await abrir(page, url);
    await expect(page.getByRole('table')).toBeVisible();
    await semTransicoes(page);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations, `${url}: ${r.violations.map((v) => v.id).join(', ')}`).toEqual([]);
  }
});

test('375 px: a semana vira a lista do dia', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await abrir(page, '/consultas?visao=semana');
  const dias = page.getByRole('group', { name: 'Dia da semana' });
  await expect(dias).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(dias.getByRole('button', { name: 'segunda 09/11/2026' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dias.getByRole('button', { name: 'terça 10/11/2026' }).click();
  await expect(dias.getByRole('button', { name: 'terça 10/11/2026' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Sem rolagem horizontal da página.
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(375);
  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
