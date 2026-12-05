import { abrir, expect, ler, nomeExibido, pacienteLivre, test, toast } from './fixtures.ts';

interface Leito {
  id: string;
  codigo: string;
  setorId: string;
  status: string;
}

/**
 * 34.T.1 (BL-30, R-ES2) — criar um setor com 4 leitos → internar num deles → a ocupação do mapa
 * conta o setor novo → desativar um leito livre: ele sai do mapa e a ocupação recalcula; o
 * ocupado não pode ser desativado (E-16).
 */
test('estrutura: setor novo com 4 leitos, internar, desativar e a ocupação recalculada', async ({
  page,
}) => {
  // BL-30.1: o setor
  await abrir(page, '/leitos/estrutura');
  await page.getByRole('button', { name: 'Novo setor' }).click();
  const setor = page.getByRole('dialog', { name: 'Novo setor' });
  await setor.getByRole('textbox', { name: /^Nome/ }).fill('Unidade Coronária');
  await setor.getByRole('spinbutton', { name: /^Ordem no mapa/ }).fill('2');
  await setor.getByRole('combobox', { name: /^Departamento/ }).selectOption('cardiologia');
  await setor.getByRole('button', { name: 'Criar setor' }).click();
  await toast(page, 'Setor Unidade Coronária criado.');

  // BL-30.2: um quarto com 4 leitos (códigos sugeridos pelo prefixo e pelo quarto)
  const uco = page.getByRole('region', { name: 'Unidade Coronária' });
  await uco.getByRole('button', { name: 'Novo quarto em Unidade Coronária' }).click();
  const quarto = page.getByRole('dialog', { name: 'Novo quarto em Unidade Coronária' });
  await quarto.getByRole('textbox', { name: /^Quarto/ }).fill('501');
  await quarto.getByRole('spinbutton', { name: /^Quantidade/ }).fill('4');
  await quarto.getByRole('textbox', { name: /^Prefixo/ }).fill('UCO');
  await expect(quarto.getByRole('textbox', { name: 'Código do leito 4' })).toHaveValue('UCO-501D');
  await quarto.getByRole('button', { name: 'Criar 4 leitos' }).click();
  await toast(page, '4 leitos criados em Unidade Coronária.');
  await expect(uco.getByText(/4 leitos ativos · 2º no mapa · Cardiologia/)).toBeVisible();

  const leitos = (await ler<Leito>(page, 'leitos')).filter((l) => l.codigo.startsWith('UCO-501'));
  expect(leitos.map((l) => l.status)).toEqual(['livre', 'livre', 'livre', 'livre']);
  const [a, b] = [...leitos].sort((x, y) => x.codigo.localeCompare(y.codigo));

  // Internar no leito novo
  const paciente = await pacienteLivre(page);
  await abrir(page, `/leitos/internar?pacienteId=${paciente.id}&leitoId=${a!.id}`);
  await expect(page.getByRole('radio', { name: /^UCO-501A,/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page
    .getByRole('combobox', { name: /Médico responsável/ })
    .selectOption('med-helena-duarte');
  await page.getByRole('textbox', { name: /Motivo da internação/ }).fill('Infarto agudo');
  await page.getByRole('button', { name: 'Internar', exact: true }).click();
  await toast(page, new RegExp(`${nomeExibido(paciente)} internado\\(a\\) no leito UCO-501A`));

  // O mapa conta o setor novo
  await abrir(page, '/leitos');
  const resumo = page.getByRole('list', { name: /Resumo dos leitos/ });
  await expect(resumo.getByRole('link', { name: /Unidade Coronária/ })).toContainText('/4 (25%)');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Unidade Coronária — 1 de 4 ocupados' }),
  ).toBeVisible();

  // BL-30.3 (R-ES2): o ocupado não desativa; o livre sai do mapa e da ocupação
  await abrir(page, '/leitos/estrutura');
  await uco.getByRole('button', { name: 'Desativar leito UCO-501A' }).first().click();
  let d = page.getByRole('dialog', { name: 'Desativar o leito UCO-501A?' });
  await d.getByRole('textbox', { name: /^Motivo/ }).fill('Reforma do box');
  await d.getByRole('button', { name: 'Desativar' }).click();
  await toast(page, /Só é possível desativar um leito livre ou bloqueado/);
  await d.getByRole('button', { name: 'Cancelar' }).click();

  await uco.getByRole('button', { name: 'Desativar leito UCO-501B' }).first().click();
  d = page.getByRole('dialog', { name: 'Desativar o leito UCO-501B?' });
  await d.getByRole('textbox', { name: /^Motivo/ }).fill('Monitor com defeito');
  await d.getByRole('button', { name: 'Desativar' }).click();
  await toast(page, 'Leito UCO-501B desativado.');
  await expect(uco.getByText(/3 leitos ativos/)).toBeVisible();

  await abrir(page, '/leitos');
  await expect(resumo.getByRole('link', { name: /Unidade Coronária/ })).toContainText('/3 (33%)');
  await expect(page.locator(`[data-leito="UCO-501B"]`)).toHaveCount(0);
  expect((await ler<Leito>(page, 'leitos')).find((l) => l.id === b!.id)!.status).toBe('desativado');
});
