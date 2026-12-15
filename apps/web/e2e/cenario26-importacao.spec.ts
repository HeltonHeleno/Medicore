/**
 * Fase 47 (47.T.1, BL-16, D50) — Importação e exportação em CSV.
 * - Nos dois modos: Configurações › Importação → baixar o modelo → enviar um CSV do Excel (BOM,
 *   vírgula, acentos) → pré-visualização com a linha inválida → axe → importar só a válida → o
 *   relatório → o paciente na lista → "Exportar" com a busca da tela.
 * - No modo API: a Recepção não vê a importação; o Médico não vê o "Exportar".
 */
import AxeBuilder from '@axe-core/playwright';
import type { Download, Page } from '@playwright/test';
import { abrir, expect, modoApi, semTransicoes, test, toast } from './fixtures.ts';

/** CPF válido a partir de 9 dígitos. */
function cpfDe(n: number): string {
  const base = String(n).padStart(9, '0').slice(0, 9).split('').map(Number);
  const dv = (ds: number[]) => {
    const s = ds.reduce((acc, d, i) => acc + d * (ds.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  return [...base, d1, dv([...base, d1])].join('');
}

async function conteudo(d: Download): Promise<string> {
  const s = await d.createReadStream();
  const partes: Buffer[] = [];
  for await (const p of s) partes.push(p as Buffer);
  return Buffer.concat(partes).toString('utf-8');
}

async function baixar(page: Page, clicar: () => Promise<void>): Promise<Download> {
  const [d] = await Promise.all([page.waitForEvent('download'), clicar()]);
  return d;
}

test('modelo, pré-visualização, importar só as válidas, relatório e exportar; axe', async ({
  page,
}) => {
  await abrir(page, '/configuracoes?aba=importacao');
  await expect(page.getByRole('heading', { name: 'Importar cadastros' })).toBeVisible();

  const modelo = await baixar(page, () =>
    page.getByRole('button', { name: 'Baixar o modelo' }).click(),
  );
  expect(modelo.suggestedFilename()).toBe('modelo-pacientes.csv');
  const cabecalho = (await conteudo(modelo)).split('\r\n')[0]!;
  expect(cabecalho.startsWith('﻿Nome;Nome social;CPF;')).toBe(true);

  // O "CSV" com vírgula, como outras planilhas salvam; acentos em UTF-8 com BOM.
  const colunas = cabecalho.replace('﻿', '').split(';');
  const linha = (v: Record<string, string>) =>
    colunas.map((c) => ((v[c] ?? '').includes(',') ? `"${v[c]}"` : (v[c] ?? ''))).join(',');
  const base = {
    'Data de nascimento': '20/04/1979',
    Sexo: 'Feminino',
    Telefone: '(11) 93456-7890',
    'Consentimento LGPD': 'Sim',
  };
  const csv = [
    colunas.join(','),
    linha({
      ...base,
      Nome: 'Conceição Importada Exemplo',
      CPF: cpfDe(470_001),
      Observações: 'café, sem açúcar',
    }),
    linha({ ...base, Nome: 'Linha Com Erro', CPF: cpfDe(470_002), 'E-mail': 'sem-arroba' }),
  ].join('\r\n');
  await page.getByLabel('Arquivo CSV').setInputFiles({
    name: 'pacientes.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`﻿${csv}`, 'utf-8'),
  });
  await expect(page.getByText('2 linhas: 1 válida e 1 com erro.')).toBeVisible();
  const tabela = page.getByRole('table', { name: 'Pré-visualização' });
  await expect(tabela.getByText('Linha Com Erro')).toBeVisible();
  await expect(tabela.getByText(/E-mail: /)).toBeVisible();

  await semTransicoes(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => v.id),
    'importação',
  ).toEqual([]);

  await page.getByRole('button', { name: 'Importar 1 linha válida' }).click();
  const dialogo = page.getByRole('alertdialog', { name: 'Importar os cadastros?' });
  await dialogo.getByRole('button', { name: 'Importar 1 linha válida' }).click();
  await toast(page, '1 cadastro importado.');

  const relatorio = await baixar(page, () =>
    page.getByRole('button', { name: 'Baixar o relatório' }).click(),
  );
  expect(relatorio.suggestedFilename()).toBe('importacao-pacientes-2026-11-09.csv');
  const linhas = (await conteudo(relatorio)).split('\r\n');
  expect(linhas[1]).toBe('2;Conceição Importada Exemplo;Importada;;');
  expect(linhas[2]).toMatch(/^3;Linha Com Erro;Não importada;E-mail: /);

  await abrir(page, '/pacientes?busca=Concei%C3%A7%C3%A3o%20Importada');
  const lista = page.getByRole('table').filter({ visible: true });
  await expect(lista.getByText('Conceição Importada Exemplo')).toBeVisible();
  const exportada = await baixar(page, () =>
    page.getByRole('button', { name: 'Exportar' }).click(),
  );
  expect(exportada.suggestedFilename()).toBe('pacientes-2026-11-09.csv');
  const corpo = (await conteudo(exportada)).trim().split('\r\n');
  expect(corpo).toHaveLength(2);
  expect(corpo[1]).toMatch(/^Conceição Importada Exemplo;;/);
  await toast(
    page,
    modoApi
      ? 'Lista baixada: pacientes-2026-11-09.csv. A exportação fica na auditoria.'
      : 'Lista baixada: pacientes-2026-11-09.csv',
  );
});

test.describe('permissões (modo API)', () => {
  test.skip(!modoApi, 'Sem login no modo navegador.');

  test.describe('Recepção', () => {
    test.use({ conta: 'recepcao' });
    test('exporta, mas não vê a importação', async ({ page }) => {
      await abrir(page, '/configuracoes');
      await expect(page.getByRole('link', { name: 'Importação' })).toHaveCount(0);
      await abrir(page, '/pacientes');
      await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible();
    });
  });

  test.describe('Médico', () => {
    test.use({ conta: 'medico' });
    test('não vê o "Exportar"', async ({ page }) => {
      await abrir(page, '/consultas');
      await expect(page.getByRole('link', { name: 'Agendar consulta' }).first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Exportar' })).toHaveCount(0);
    });
  });
});
