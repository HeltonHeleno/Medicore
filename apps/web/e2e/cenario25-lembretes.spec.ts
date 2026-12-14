/**
 * Fase 46 (46.T.1, BL-15, D49) — Lembretes de consulta.
 * - Nos dois modos: o consentimento por canal no cadastro (com quando e quem), o card da consulta
 *   e axe no formulário.
 * - No modo API (provedor simulado): agendar → a rotina envia o SMS → a consulta mostra o envio →
 *   o paciente abre o link (sem o nome dele na página) e confirma → selo "Confirmada pelo
 *   paciente" e a resposta no card. Axe na página do link.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  abrir,
  API_TESTE,
  expect,
  modoApi,
  nomeExibido,
  pacienteLivre,
  semTransicoes,
  test,
} from './fixtures.ts';

const PAULO = 'med-paulo-mendes';
const AMANHA = '2026-11-10'; // AGORA é 09/11 09:40: amanhã cai num dos dois (24 h ou 48 h)

async function aceitarSms(page: Page, id: string) {
  await abrir(page, `/pacientes/${id}/editar`);
  const grupo = page.getByRole('group', { name: 'Lembretes de consulta' });
  await grupo.getByRole('checkbox', { name: 'Aceita receber por SMS' }).check();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${id}$`));
  await expect(
    page
      .getByRole('region', { name: 'Contato e endereço' })
      .getByText(/^Aceita por SMS — registrado em 09\/11\/2026 por /),
  ).toBeVisible();
}

async function agendarAmanha(page: Page, pacienteId: string): Promise<string> {
  await abrir(page, `/consultas/nova?pacienteId=${pacienteId}&medicoId=${PAULO}&data=${AMANHA}`);
  await page.getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page).toHaveURL(/\/consultas\/[\w-]{8,}$/);
  return page.url().split('/').at(-1)!;
}

test('consentimento no cadastro; a consulta mostra o card dos lembretes; axe', async ({ page }) => {
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page);
  await abrir(page, `/pacientes/${p.id}/editar`);
  const grupo = page.getByRole('group', { name: 'Lembretes de consulta' });
  await grupo.getByRole('checkbox', { name: 'Aceita receber por E-mail' }).check();
  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'formulário',
  ).toEqual([]);
  await grupo.getByRole('checkbox', { name: 'Aceita receber por E-mail' }).uncheck();
  await aceitarSms(page, p.id);

  const id = await agendarAmanha(page, p.id);
  const card = page.getByRole('region', { name: 'Lembretes' });
  await expect(card).toBeVisible();
  if (!modoApi)
    await expect(card.getByText('Os lembretes são enviados pelo servidor.')).toBeVisible();
  else await expect(card.getByText(/Nenhum lembrete ainda/).first()).toBeVisible();
  expect(id).toBeTruthy();
});

test('modo navegador: a página do link avisa que depende do servidor', async ({ page }) => {
  test.skip(modoApi, 'só no modo navegador');
  await page.goto('/lembrete/qualquer-token-de-teste-123');
  await expect(
    page.getByText('Os lembretes só funcionam com o servidor do hospital.'),
  ).toBeVisible();
});

test('modo API: a rotina envia o SMS; o paciente confirma pelo link; selo e resposta na consulta', async ({
  page,
}) => {
  test.skip(!modoApi, 'os lembretes são enviados pelo servidor');
  await abrir(page, '/consultas');
  const p = await pacienteLivre(page, { pular: 1 });
  await aceitarSms(page, p.id);
  const id = await agendarAmanha(page, p.id);

  const execucao = await page.request.post(`${API_TESTE}/lembretes/executar`);
  expect(await execucao.json()).toMatchObject({ gerados: 1, enviados: 1 });
  await page.reload();
  const card = page.getByRole('region', { name: 'Lembretes' });
  const linha = card.getByRole('table').getByRole('row', { name: /^(24|48) h antes/ });
  await expect(linha).toContainText('SMS');
  await expect(linha).toContainText('Enviado');

  const caixa = (await (await page.request.get(`${API_TESTE}/lembretes/caixa`)).json()) as {
    texto: string;
  }[];
  const texto = caixa.at(-1)!.texto;
  expect(texto).not.toContain(nomeExibido(p));
  const token = /\/lembrete\/(\S+)$/.exec(texto)![1]!;

  await page.goto(`/lembrete/${token}`);
  await expect(
    page.getByText(/^Consulta com Dr\. Paulo Mendes em 10\/11\/2026 às \d\d:\d\d\.$/),
  ).toBeVisible();
  await expect(page.getByText(nomeExibido(p))).toHaveCount(0);
  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'página do link',
  ).toEqual([]);
  await page.getByRole('button', { name: 'Confirmar presença' }).click();
  await expect(page.getByText('Presença confirmada. Obrigado!')).toBeVisible();

  await abrir(page, `/consultas/${id}`);
  await expect(page.getByText('Confirmada pelo paciente').first()).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Lembretes' })
      .getByRole('table')
      .getByText('Confirmou pelo link'),
  ).toBeVisible();
});

test('375 px: a página do link sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/lembrete/qualquer-token-de-teste-123');
  await expect(page.getByRole('heading', { name: 'Sua consulta' })).toBeVisible();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(375);
});
