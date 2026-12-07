import { abrir, escolherCid, expect, ler, test, toast } from './fixtures.ts';

interface Internacao {
  id: string;
  status: string;
  diagnostico?: {
    principal: { codigo: string; descricao: string };
    secundarios: { codigo: string }[];
  };
}

/**
 * 35.T.1 (BL-23, R-CID1) — alta sem CID é recusada no campo; a busca "pneumo" acha J18.9; com o
 * principal e um secundário, a alta grava a descrição da tabela e o detalhe mostra os dois.
 */
test('CID-10: alta exige o CID principal; busca, secundário e o detalhe', async ({ page }) => {
  await abrir(page, '/');
  const internacao = (await ler<Internacao>(page, 'internacoes')).find(
    (i) => i.status === 'ativa' && !i.diagnostico,
  )!;
  await abrir(page, `/leitos/internacoes/${internacao.id}`);
  await page.getByRole('button', { name: 'Dar alta' }).click();
  const alta = page.getByRole('dialog', { name: /^Dar alta a/ });
  await alta.getByRole('button', { name: 'Registrar alta' }).click();
  await expect(alta.getByText('Informe o CID principal.')).toBeVisible();

  // BL-23.2: busca pela descrição, sem acento
  await alta.getByRole('combobox', { name: /^CID principal/ }).fill('pneumo');
  await alta.getByRole('option', { name: /^J18\.9 — Pneumonia não especificada/ }).click();
  await alta.getByRole('button', { name: 'Adicionar CID secundário' }).click();
  await escolherCid(alta, 'E11.9', /^CID secundário 1/);
  await alta.getByRole('button', { name: 'Registrar alta' }).click();
  await toast(page, /Alta registrada/);

  // BL-23.3: o detalhe mostra o código e a descrição
  await expect(page.getByText('J18.9 — Pneumonia não especificada').first()).toBeVisible();
  await expect(page.getByText(/^E11\.9 — Diabetes mellitus/)).toBeVisible();
  const gravada = (await ler<Internacao>(page, 'internacoes')).find((i) => i.id === internacao.id)!;
  expect(gravada.diagnostico).toMatchObject({
    principal: { codigo: 'J18.9', descricao: 'Pneumonia não especificada' },
    secundarios: [{ codigo: 'E11.9' }],
  });
});
