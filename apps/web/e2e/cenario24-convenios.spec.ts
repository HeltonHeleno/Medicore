/**
 * Fase 45 (45.T.1, BL-14, D48) — Convênios estruturados: cadastrar a operadora e um plano que exige
 * autorização para a consulta em domicílio → vincular o paciente → agendar com o procedimento →
 * "Aguardando autorização" na agenda e no detalhe → informar o número. Axe nas telas novas; 375 px.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  abrir,
  expect,
  nomeExibido,
  pacienteLivre,
  semTransicoes,
  test,
  toast,
} from './fixtures.ts';

const DIA = '2026-11-24'; // terça, fora da janela dos dados de exemplo (±7 dias)
const PAULO = 'med-paulo-mendes';
const OPERADORA = 'Saúde E2E (demonstração)';

async function cadastrarOperadora(page: Page) {
  await abrir(page, '/configuracoes?aba=convenios');
  await page.getByRole('button', { name: 'Nova operadora' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nova operadora' });
  await dialogo.getByRole('textbox', { name: /Nome/ }).fill(OPERADORA);
  await dialogo.getByRole('textbox', { name: /Registro na ANS/ }).fill('99.995-0');
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await toast(page, `Operadora ${OPERADORA} salva.`);

  const tabela = page.getByRole('table', { name: 'Operadoras: 3 cadastradas.' });
  await tabela.getByRole('button', { name: `Mais ações para ${OPERADORA}` }).click();
  await page.getByRole('menuitem', { name: 'Novo plano' }).click();
  const plano = page.getByRole('dialog', { name: 'Novo plano' });
  await plano.getByRole('textbox', { name: /Plano/ }).fill('Ouro');
  await plano
    .getByRole('textbox', { name: /Procedimentos que exigem autorização/ })
    .fill('10101020');
  await plano.getByRole('button', { name: 'Salvar' }).click();
  await toast(page, 'Plano Ouro salvo.');
  await expect(tabela.getByRole('row', { name: /Saúde E2E/ })).toContainText(
    '1 exige autorização: 10101020',
  );
}

async function vincularPaciente(page: Page, id: string) {
  await abrir(page, `/pacientes/${id}/editar`);
  await page.getByRole('radio', { name: 'Convênio', exact: true }).check();
  await page.getByRole('combobox', { name: 'Operadora' }).selectOption({ label: OPERADORA });
  await page.getByRole('combobox', { name: 'Plano' }).selectOption({ label: 'Ouro' });
  await page.getByRole('textbox', { name: /Número da carteirinha/ }).fill('778899001');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${id}$`));
  const card = page.getByRole('region', { name: 'Convênio' });
  await expect(card.getByText(OPERADORA)).toBeVisible();
  await expect(card.getByText('Ouro', { exact: true })).toBeVisible();
}

test('operadora e plano → paciente vinculado → consulta aguarda autorização → número informado', async ({
  page,
}) => {
  await cadastrarOperadora(page);
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page);
  await vincularPaciente(page, p.id);

  await abrir(page, `/consultas/nova?pacienteId=${p.id}&medicoId=${PAULO}&data=${DIA}`);
  await expect(page.getByText(/Se ficar vazio: 10101012/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Procedimento (TUSS)' }).fill('10101020');
  await expect(page.getByText('Consulta em domicílio')).toBeVisible();
  await expect(
    page.getByText(`Requer autorização do convênio (${OPERADORA}, Ouro).`),
  ).toBeVisible();
  await page.getByRole('radio', { name: /^10:00/ }).click();
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);
  const consultaId = page.url().split('/').at(-1)!;
  await expect(page.getByText('10101020 — Consulta em domicílio')).toBeVisible();
  await expect(page.getByText('Aguardando autorização').first()).toBeVisible();

  await abrir(page, `/consultas?data=${DIA}&medicoId=${PAULO}`);
  const item = page.getByRole('link', { name: nomeExibido(p) }).locator('xpath=ancestor::li[1]');
  await expect(item.getByText('Aguardando autorização')).toBeVisible();

  await abrir(page, `/consultas/${consultaId}`);
  await page.getByRole('button', { name: 'Informar autorização' }).click();
  const dialogo = page.getByRole('dialog', {
    name: `Autorização do convênio de ${nomeExibido(p)}`,
  });
  await dialogo.getByRole('textbox', { name: /Número da autorização/ }).fill('AUT-2026-001');
  await dialogo.getByRole('button', { name: 'Informar autorização' }).click();
  await toast(page, 'Autorização informada.');
  await expect(page.getByText('Autorização AUT-2026-001')).toBeVisible();
  await expect(page.getByText('Aguardando autorização')).toHaveCount(0);
});

test('procedimentos: amostra, busca e padrão da teleconsulta', async ({ page }) => {
  await abrir(page, '/configuracoes?aba=procedimentos');
  await expect(page.getByText('Tabela em vigor: amostra (4 códigos).')).toBeVisible();
  await page.getByRole('searchbox', { name: /Buscar procedimento/ }).fill('pronto socorro');
  await expect(page.getByText('10101039', { exact: true }).filter({ visible: true })).toBeVisible();
  const tele = page.getByRole('textbox', { name: 'Padrão para teleconsulta' });
  await tele.fill('10101020');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await toast(page, 'Procedimentos padrão salvos.');
  await abrir(page, '/configuracoes?aba=procedimentos');
  await expect(page.getByRole('textbox', { name: 'Padrão para teleconsulta' })).toHaveValue(
    '10101020',
  );
});

test('axe: convênios (com diálogo), procedimentos e formulário com autorização', async ({
  page,
}) => {
  await abrir(page, '/configuracoes?aba=convenios');
  await expect(page.getByRole('table', { name: 'Operadoras: 2 cadastradas.' })).toBeVisible();
  await semTransicoes(page);
  let r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'convênios',
  ).toEqual([]);

  await page
    .getByRole('table')
    .getByRole('button', { name: 'Mais ações para Vida Plena Saúde (demonstração)' })
    .click();
  await page.getByRole('menuitem', { name: 'Editar plano Essencial' }).click();
  await expect(page.getByRole('dialog', { name: 'Editar plano' })).toBeVisible();
  await semTransicoes(page);
  r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'diálogo do plano',
  ).toEqual([]);

  await abrir(page, '/configuracoes?aba=procedimentos');
  await page.getByRole('searchbox', { name: /Buscar procedimento/ }).fill('consulta');
  await expect(page.getByText('3 procedimentos encontrados')).toBeVisible();
  await semTransicoes(page);
  r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'procedimentos',
  ).toEqual([]);

  await abrir(page, '/consultas');
  const p = await pacienteLivre(page, { pular: 1 });
  await abrir(page, `/pacientes/${p.id}/editar`);
  await page.getByRole('radio', { name: 'Convênio', exact: true }).check();
  await page.getByRole('combobox', { name: 'Operadora' }).selectOption('op-cuidar-mais');
  await page.getByRole('combobox', { name: 'Plano' }).selectOption('pl-cm-ambulatorial');
  await page.getByRole('textbox', { name: /Número da carteirinha/ }).fill('123456');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${p.id}$`));
  await abrir(page, `/consultas/nova?pacienteId=${p.id}&medicoId=${PAULO}&data=${DIA}`);
  await page.getByRole('textbox', { name: 'Procedimento (TUSS)' }).fill('10102019');
  await expect(page.getByRole('textbox', { name: /Número da autorização/ })).toBeVisible();
  await semTransicoes(page);
  r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'formulário',
  ).toEqual([]);
});

test('375 px: convênios sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await abrir(page, '/configuracoes?aba=convenios');
  await expect(page.getByRole('button', { name: 'Nova operadora' })).toBeVisible();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(375);
});
