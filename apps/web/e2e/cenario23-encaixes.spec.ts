/**
 * Fase 44 (44.T.1, BL-12, D47) — Encaixe fora da grade (com o selo na agenda) e o ciclo da lista de
 * espera: incluir → cancelar uma consulta → o aviso leva ao horário liberado → agendar a sugestão
 * → o pedido sai da lista como "agendado". Axe na lista e no formulário com encaixe; 375 px.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  abrir,
  escolherPaciente,
  expect,
  nomeExibido,
  pacienteLivre,
  semTransicoes,
  test,
  toast,
} from './fixtures.ts';

const DIA = '2026-11-24'; // terça, fora da janela dos dados de exemplo (±7 dias)
const PAULO = 'med-paulo-mendes';

async function agendarPelaTela(page: Page, pacienteId: string, hora: string) {
  await abrir(page, `/consultas/nova?pacienteId=${pacienteId}&medicoId=${PAULO}&data=${DIA}`);
  await page.getByRole('radio', { name: new RegExp(`^${hora}`) }).click();
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);
  return page.url().split('/').at(-1)!;
}

test('encaixe fora do expediente, com justificativa, e o selo na agenda do dia', async ({
  page,
}) => {
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page);
  await abrir(page, `/consultas/nova?pacienteId=${p.id}&medicoId=${PAULO}&data=${DIA}`);
  await page.getByRole('checkbox', { name: 'Agendar como encaixe (fora da grade)' }).check();
  await page.getByRole('textbox', { name: /Horário do encaixe/ }).fill('1900');
  await expect(page.getByText('Fora do expediente do médico neste dia.')).toBeVisible();
  await expect(page.getByText('0 de 2 encaixes deste médico já usados neste dia.')).toBeVisible();
  await page.getByRole('textbox', { name: /Justificativa do encaixe/ }).fill('Retorno com exame');
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);
  await expect(page.getByText('Retorno com exame', { exact: true })).toBeVisible();
  await expect(page.getByText('Encaixe: Retorno com exame')).toBeVisible(); // linha do tempo

  await abrir(page, `/consultas?data=${DIA}&medicoId=${PAULO}`);
  const item = page.getByRole('link', { name: nomeExibido(p) }).locator('xpath=ancestor::li[1]');
  await expect(item.getByText('Encaixe', { exact: true })).toBeVisible();
  await expect(item).toContainText('19:00');
});

test('lista de espera: cancelar avisa, a sugestão é agendada no horário liberado e sai da lista', async ({
  page,
}) => {
  await abrir(page, '/consultas');
  const quemCancela = await pacienteLivre(page, { pular: 1 });
  const quemEspera = await pacienteLivre(page, { pular: 2 });
  const consultaId = await agendarPelaTela(page, quemCancela.id, '10:00');

  // Recepção inclui quem espera, pelo médico.
  await abrir(page, '/consultas/espera');
  await page.getByRole('button', { name: 'Incluir na lista' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Incluir na lista de espera' });
  await escolherPaciente(dialogo, nomeExibido(quemEspera));
  await dialogo.getByRole('combobox', { name: 'Médico' }).selectOption(PAULO);
  await dialogo.getByRole('combobox', { name: /Prioridade/ }).selectOption('alta');
  await dialogo.getByRole('button', { name: 'Incluir na lista' }).click();
  await toast(page, `${nomeExibido(quemEspera)} entrou na lista de espera.`);
  await expect(page.getByRole('table', { name: 'Lista de espera: 1 pedido.' })).toBeVisible();

  // A consulta é cancelada: o aviso aponta a lista.
  await abrir(page, `/consultas/${consultaId}`);
  await page.getByRole('button', { name: 'Cancelar consulta' }).click();
  const cancelar = page.getByRole('alertdialog', { name: 'Cancelar consulta' });
  await cancelar.getByRole('button', { name: 'Paciente desmarcou' }).click();
  await cancelar.getByRole('button', { name: 'Cancelar consulta' }).click();
  await toast(page, '1 paciente na lista de espera para este horário.');
  await page.getByRole('button', { name: 'Ver a lista de espera' }).click();
  await expect(page).toHaveURL(new RegExp(`/consultas/espera\\?vaga=${consultaId}$`));
  const titulo = page.getByRole('heading', { name: /24\/11 às 10:00 com Dr\. Paulo Mendes/ });
  await expect(titulo).toBeFocused();

  // Agendar a sugestão: o formulário chega com o dia e a hora.
  await page
    .getByRole('link', { name: new RegExp(`^Agendar ${nomeExibido(quemEspera)} em`) })
    .click();
  await expect(page.getByRole('radio', { name: /^10:00/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);

  await abrir(page, '/consultas/espera');
  await expect(page.getByText('Ninguém na lista de espera.')).toBeVisible();
  await expect(
    page.getByText('Nenhum horário liberado com pacientes compatíveis na lista.'),
  ).toBeVisible();
  await page.getByRole('combobox', { name: 'Situação' }).selectOption('encerradas');
  await expect(page.getByText(/Saiu em .*: Agendado/).first()).toBeVisible();
});

test('axe: lista de espera com horário liberado e formulário com encaixe', async ({ page }) => {
  await abrir(page, '/consultas');
  const a = await pacienteLivre(page, { pular: 3 });
  const b = await pacienteLivre(page, { pular: 4 });
  const id = await agendarPelaTela(page, a.id, '11:00');
  await abrir(page, '/consultas/espera');
  await page.getByRole('button', { name: 'Incluir na lista' }).click();
  const dialogo = page.getByRole('dialog');
  await escolherPaciente(dialogo, nomeExibido(b));
  await dialogo.getByRole('combobox', { name: /Departamento/ }).selectOption('cardiologia');
  await semTransicoes(page);
  let r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'diálogo',
  ).toEqual([]);
  await dialogo.getByRole('button', { name: 'Incluir na lista' }).click();
  await toast(page, `${nomeExibido(b)} entrou na lista de espera.`);

  await abrir(page, `/consultas/${id}`);
  await page.getByRole('button', { name: 'Cancelar consulta' }).click();
  const cancelar = page.getByRole('alertdialog');
  await cancelar.getByRole('button', { name: 'Paciente desmarcou' }).click();
  await cancelar.getByRole('button', { name: 'Cancelar consulta' }).click();
  await toast(page, '1 paciente na lista de espera para este horário.');

  await abrir(page, '/consultas/espera');
  await expect(page.getByRole('heading', { name: /11:00 com Dr\. Paulo Mendes/ })).toBeVisible();
  await semTransicoes(page);
  r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'lista',
  ).toEqual([]);

  await abrir(page, `/consultas/nova?pacienteId=${b.id}&medicoId=${PAULO}&data=${DIA}`);
  await page.getByRole('checkbox', { name: /encaixe/ }).check();
  await page.getByRole('textbox', { name: /Horário do encaixe/ }).fill('0905');
  await semTransicoes(page);
  r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'encaixe',
  ).toEqual([]);
});

test('375 px: a lista de espera sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await abrir(page, '/consultas/espera');
  await expect(page.getByRole('button', { name: 'Incluir na lista' })).toBeVisible();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(375);
});
