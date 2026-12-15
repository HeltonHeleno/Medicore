/**
 * Fase 50 (50.F.1, BL-31, D53) — Painel de chamada da emergência.
 * - Nos dois modos: chamar com a sala → a TV mostra número e sala, nunca o nome → outra chamada
 *   aparece sozinha (no navegador, pela outra aba; na API, pelo canal) e a anterior vai para a
 *   lista; axe na TV em 1920 × 1080.
 * - No modo API: o Administrador cria o painel em Configurações e a TV (outro navegador, sem login)
 *   abre o link; revogar desliga a TV na hora.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Browser, Page } from '@playwright/test';
import {
  abrir,
  AGORA,
  expect,
  ler,
  modoApi,
  novaAba,
  semTransicoes,
  test,
  toast,
} from './fixtures.ts';

interface AtendimentoE2e {
  id: string;
  numero: string;
  status: string;
  queixa: string;
  pacienteId?: string;
}

async function chamar(page: Page, a: AtendimentoE2e, sala: string) {
  await abrir(page, `/emergencia/${a.id}`);
  await page.getByRole('button', { name: 'Chamar para atendimento' }).click();
  const d = page.getByRole('dialog', { name: `Chamar ${a.numero}` });
  await d.getByRole('combobox', { name: /Médico/ }).selectOption('med-marcos-ribeiro');
  await d.getByRole('combobox', { name: /Sala ou consultório/ }).selectOption(sala);
  await d.getByRole('button', { name: 'Chamar' }).click();
  await toast(page, new RegExp(`${a.numero} chamado`));
}

/** A TV no modo API: outro navegador, sem sessão de pessoa, com o link do painel. */
async function tvComLink(browser: Browser, baseURL: string | undefined, link: string) {
  const contexto = await browser.newContext({
    baseURL,
    locale: 'pt-BR',
    viewport: { width: 1920, height: 1080 },
  });
  const tv = await contexto.newPage();
  await tv.clock.install({ time: AGORA });
  await tv.goto(new URL(link).pathname + new URL(link).hash);
  return tv;
}

test('chamar com a sala, a TV mostra número e sala (sem nome) e acompanha; axe', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await abrir(page, '/emergencia');
  const atendimentos = await ler<AtendimentoE2e>(page, 'atendimentos');
  const [a, b] = atendimentos
    .filter((x) => x.status === 'aguardando_atendimento')
    .sort((x, y) => x.numero.localeCompare(y.numero));
  const pacientes = await ler<{ id: string; nome: string }>(page, 'pacientes');
  const nomeDe = (x: AtendimentoE2e) => pacientes.find((p) => p.id === x.pacienteId)?.nome;

  let tv: Page;
  if (modoApi) {
    // O Administrador cria o painel; o link aparece uma vez.
    await abrir(page, '/configuracoes?aba=paineis');
    await page.getByLabel(/Nome do painel/).fill('TV da recepção');
    await page.getByRole('button', { name: 'Criar painel' }).click();
    const link = await page
      .getByRole('region', { name: 'Link do painel' })
      .getByText(/\/painel-chamada#/)
      .textContent();
    tv = await tvComLink(browser, baseURL, link!);
  } else {
    tv = await novaAba(context);
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await tv.goto('/painel-chamada');
  }
  await expect(tv.getByText(/Nenhuma chamada ainda/)).toBeVisible();
  // O token saiu da URL.
  expect(tv.url()).not.toContain('#');

  await chamar(page, a!, 'Consultório 2');
  const atual = tv.getByRole('region', { name: 'Chamando agora' });
  await expect(atual).toContainText(a!.numero, { timeout: 12_000 });
  await expect(atual).toContainText('Dirija-se a Consultório 2');

  await chamar(page, b!, 'Sala de medicação');
  await expect(atual).toContainText(b!.numero, { timeout: 12_000 });
  await expect(tv.getByRole('table', { name: 'Chamadas anteriores' })).toContainText(a!.numero);
  await expect(tv.getByRole('region', { name: 'Tempo médio de espera' })).toBeVisible();

  // D53: nada do paciente na tela.
  const texto = (await tv.locator('body').textContent()) ?? '';
  for (const x of [a!, b!]) {
    if (nomeDe(x)) expect(texto).not.toContain(nomeDe(x));
    expect(texto).not.toContain(x.queixa);
  }

  await semTransicoes(tv);
  const r = await new AxeBuilder({ page: tv }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'painel de chamada',
  ).toEqual([]);

  if (modoApi) {
    await abrir(page, '/configuracoes?aba=paineis');
    await page.getByRole('button', { name: 'Revogar' }).click();
    await page
      .getByRole('alertdialog', { name: /Revogar o painel/ })
      .getByRole('button', { name: 'Revogar' })
      .click();
    await toast(page, /revogado/);
    await expect(tv.getByText(/O link deste painel não vale mais/)).toBeVisible({
      timeout: 12_000,
    });
  }
});

test('a TV no celular (375 px) continua legível, com chamadas', async ({ page, context }) => {
  test.skip(modoApi, 'O acesso da TV no modo API é coberto acima.');
  await abrir(page, '/emergencia');
  const [a, b] = (await ler<AtendimentoE2e>(page, 'atendimentos'))
    .filter((x) => x.status === 'aguardando_atendimento')
    .sort((x, y) => x.numero.localeCompare(y.numero));
  await chamar(page, a!, 'Consultório 2');
  await chamar(page, b!, 'Sala de procedimentos');
  const tv = await novaAba(context);
  await tv.setViewportSize({ width: 375, height: 800 });
  await tv.goto('/painel-chamada');
  await expect(tv.getByRole('region', { name: 'Chamando agora' })).toContainText(b!.numero);
  const largura = await tv.evaluate(() => document.documentElement.scrollWidth);
  const largos = await tv.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((e) => e.getBoundingClientRect().right > 375.5)
      .map(
        (e) =>
          `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)} ${e.textContent?.slice(0, 30)}`,
      ),
  );
  expect(largos).toEqual([]);
  expect(largura).toBeLessThanOrEqual(375);
});
