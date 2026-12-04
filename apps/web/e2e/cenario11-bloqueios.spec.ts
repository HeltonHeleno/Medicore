import { abrir, expect, ler, test, toast } from './fixtures.ts';

interface Consulta {
  id: string;
  medicoId: string;
  status: string;
  inicio: string;
}

// Pediatria, seg a sex: tem 4 consultas de exemplo de terça a quinta (relógio em 09/11, segunda).
const MEDICO = 'med-gustavo-martins';
const DE = '2026-11-10';
const ATE = '2026-11-12';
const noFuso = (iso: string) =>
  new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);

/**
 * 31.T.2 (BL-10.2–10.4, R-AG2) — férias do médico: bloquear → ver as consultas atingidas (nenhuma
 * cancelada) → reagendar uma → desfazer o bloqueio, e a agenda volta ao normal.
 */
test('bloqueio de férias: atingidas sem cancelar, reagendar uma e desfazer', async ({ page }) => {
  await abrir(page, `/medicos/${MEDICO}`);
  const atingidas = (await ler<Consulta>(page, 'consultas')).filter(
    (c) =>
      c.medicoId === MEDICO &&
      c.status === 'agendada' &&
      noFuso(c.inicio) >= DE &&
      noFuso(c.inicio) <= ATE,
  );
  expect(atingidas.length).toBeGreaterThan(1);

  // BL-10.2: bloquear pelo detalhe do médico, com a prévia das atingidas
  const card = page.getByRole('region', { name: 'Bloqueios da agenda' });
  await card.getByRole('button', { name: 'Bloquear agenda' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Bloquear agenda' });
  await dialogo.getByLabel(/^De/).fill(DE);
  await dialogo.getByLabel(/^Até(?! as)/).fill(ATE);
  await expect(
    dialogo.getByText(`${atingidas.length} consultas agendadas caem neste período.`, {
      exact: false,
    }),
  ).toBeVisible();
  await dialogo.getByRole('button', { name: 'Bloquear' }).click();
  await toast(page, `Agenda bloqueada. ${atingidas.length} consultas a reagendar.`);

  // R-AG2: nenhuma consulta mudou de situação
  const depois = await ler<Consulta>(page, 'consultas');
  for (const c of atingidas) {
    expect(depois.find((x) => x.id === c.id)?.status).toBe('agendada');
  }

  // A agenda do dia avisa e marca as consultas
  await abrir(page, `/consultas?data=${DE}&medicoId=${MEDICO}`);
  await expect(page.getByText(`${atingidas.length} consultas em período bloqueado`)).toBeVisible();
  await expect(page.getByText('Em bloqueio: reagendar').first()).toBeVisible();

  // BL-10.3: reagendar a primeira para a segunda-feira seguinte
  await page.getByRole('link', { name: 'Ver e reagendar' }).click();
  const lista = page.getByRole('table', { name: 'Consultas a reagendar' });
  await expect(lista.getByRole('row')).toHaveCount(atingidas.length + 1);
  await lista
    .getByRole('button', { name: /^Mais ações para/ })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Reagendar' }).click();
  await page.getByLabel(/^Data/).fill('2026-11-16');
  await page.getByRole('radio').and(page.locator(':not([aria-disabled="true"])')).first().click();
  await page.getByRole('button', { name: 'Salvar novo horário' }).click();
  await toast(page, /Consulta reagendada/);

  await abrir(page, '/consultas/bloqueios');
  await expect(
    page.getByRole('table', { name: 'Consultas a reagendar' }).getByRole('row'),
  ).toHaveCount(atingidas.length);

  // BL-10.4: desfazer; as que sobraram voltam ao normal
  const vigentes = page.getByRole('table', { name: 'Bloqueios vigentes' });
  // O botão fica no fim da página: o Playwright rola até ele, e rolar fecha o menu (MenuAcoes).
  // Abre o menu e escolhe "Desfazer" pelo teclado (sem rolar), de novo se o menu fechar.
  const confirmar = page.getByRole('alertdialog', { name: 'Desfazer o bloqueio?' });
  await expect(async () => {
    await vigentes.getByRole('button', { name: /^Mais ações para Dr\. Gustavo Martins/ }).click();
    await page.getByRole('menuitem', { name: 'Desfazer' }).focus({ timeout: 1000 });
    await page.keyboard.press('Enter');
    await expect(confirmar).toBeVisible({ timeout: 1000 });
  }).toPass();
  await confirmar.getByRole('textbox').fill('Férias adiadas');
  await confirmar.getByRole('button', { name: 'Desfazer bloqueio' }).click();
  await toast(page, 'Bloqueio desfeito.');
  await expect(page.getByText('Nenhuma consulta a reagendar.')).toBeVisible();
  await expect(page.getByText('Nenhum bloqueio vigente.')).toBeVisible();
  expect(await ler<{ id: string }>(page, 'bloqueios')).toEqual([]);
});
