import { readFile } from 'node:fs/promises';
import { abrir, expect, ler, modoApi, test, toast } from './fixtures.ts';

/**
 * 36.T (BL-40, R-RL1, BL-40.6) — Do menu ao relatório de leitos: a ocupação agora é a do mapa;
 * os atalhos mudam o período; o CSV sai com o nome do período, BOM e `;` (no modo API, registrado
 * na auditoria).
 */
test('relatórios: leitos com a ocupação do mapa; baixar CSV e PDF', async ({ page }) => {
  await abrir(page, '/');
  // A ocupação do Painel (A13): ocupados ÷ operacionais dos setores de internação.
  const setores = await ler<{ id: string; tipo: string; desativacao?: unknown }>(page, 'setores');
  const internacao = new Set(
    setores.filter((x) => x.tipo === 'internacao' && !x.desativacao).map((x) => x.id),
  );
  const leitos = (await ler<{ setorId: string; status: string }>(page, 'leitos')).filter(
    (l) => internacao.has(l.setorId) && l.status !== 'desativado',
  );
  const operacionais = leitos.filter((l) => l.status !== 'bloqueado').length;
  const percentual = Math.round(
    (leitos.filter((l) => l.status === 'ocupado').length / operacionais) * 100,
  );

  await page.getByRole('navigation').getByRole('link', { name: 'Relatórios' }).click();
  await page.getByRole('link', { name: /^Leitos/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Relatório de leitos' })).toBeVisible();
  const resumo = page.getByRole('region', { name: 'Resumo do período' });
  await expect(resumo).toContainText('Período: 11/10/2026 a 09/11/2026');
  await expect(resumo).toContainText(`Ocupação agora${percentual}%`);

  await page.getByRole('button', { name: 'Últimos 7 dias' }).click();
  await expect(resumo).toContainText('Período: 03/11/2026 a 09/11/2026');
  await expect(page).toHaveURL(/de=2026-11-03/);

  const [csv] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar em CSV' }).click(),
  ]);
  expect(csv.suggestedFilename()).toBe('relatorio-leitos-2026-11-03-a-2026-11-09.csv');
  const conteudo = await readFile((await csv.path())!, 'utf8');
  expect(conteudo.charCodeAt(0)).toBe(0xfeff);
  expect(conteudo).toContain('Período;03/11/2026 a 09/11/2026');
  expect(conteudo).toContain('Setor;Leitos operacionais;');
  await toast(
    page,
    modoApi
      ? /registrada na auditoria/
      : 'Arquivo relatorio-leitos-2026-11-03-a-2026-11-09.csv gerado.',
  );

  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar em PDF' }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  expect((await readFile((await pdf.path())!)).subarray(0, 5).toString()).toBe('%PDF-');
});
