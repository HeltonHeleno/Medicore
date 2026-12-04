import {
  abrir,
  expect,
  ler,
  nomeExibido,
  pacienteLivre,
  registrarChegadaSemIdentificacao,
  test,
  toast,
} from './fixtures.ts';

interface Paciente {
  id: string;
  nome: string;
  nomeSocial?: string;
  cpf?: string;
  ativo: boolean;
  semDocumento?: { motivo: string; atendimentoId?: string };
  unidoA?: { pacienteId: string };
}

/**
 * 32.T.2 (BL-13.3, BL-13.4) — chegada sem identificação → cadastrar como não identificado →
 * identificar pelo CPF de quem já tem cadastro → unir os dois: o atendimento passa para o
 * cadastro antigo e o provisório fica inativo, apontando para ele.
 */
test('não identificado → identificar → unir com o cadastro existente', async ({ page }) => {
  await abrir(page, '/');
  const antigo = await pacienteLivre(page);
  const nome = nomeExibido(antigo);

  // E1 e BL-13.3: o atendimento ganha um cadastro "Não identificado"
  const { id, numero } = await registrarChegadaSemIdentificacao(page, 'Homem, boné vermelho');
  await abrir(page, `/emergencia/${id}`);
  await page.getByRole('button', { name: 'Identificar paciente' }).first().click();
  const dialogo = page.getByRole('dialog', { name: `Identificar paciente — ${numero}` });
  await dialogo.getByRole('button', { name: 'Cadastrar como não identificado' }).click();
  await toast(page, new RegExp(`${numero} vinculado`));
  const ni = (await ler<Paciente>(page, 'pacientes')).find(
    (p) => p.semDocumento?.atendimentoId === id,
  )!;
  expect(ni.nome).toMatch(/^Não identificado \d{4}$/);

  // Identificar: o CPF digitado já é de outro cadastro, e o formulário oferece unir
  await abrir(page, `/pacientes/${ni.id}`);
  await expect(page.getByText('Não identificado', { exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Identificar' }).click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${ni.id}/editar`));
  await page.getByRole('combobox', { name: /^Documento principal/ }).selectOption('cpf');
  const cpf = page.getByRole('textbox', { name: /^CPF/ });
  const cpfAntigo = (await ler<Paciente>(page, 'pacientes')).find((p) => p.id === antigo.id)!.cpf!;
  await cpf.fill(cpfAntigo);
  await cpf.blur();
  await expect(page.getByText('Já existe um paciente com este CPF')).toBeVisible();
  await page.getByRole('link', { name: 'Unir com o cadastro existente' }).click();
  // O que foi digitado no formulário é descartado: a identificação vem da união.
  await page
    .getByRole('alertdialog', { name: 'Descartar alterações?' })
    .getByRole('button', { name: 'Descartar' })
    .click();

  // BL-13.4: comparar e unir (o cadastro antigo fica)
  await expect(page).toHaveURL(new RegExp(`/pacientes/${antigo.id}/unir\\?outro=${ni.id}`));
  await expect(page.getByRole('group', { name: /^Documento/ })).toBeVisible();
  await expect(page.getByText('1 atendimento de emergência')).toBeVisible();
  await page.getByRole('button', { name: 'Unir cadastros' }).click();
  const confirmar = page.getByRole('alertdialog', { name: 'Unir os cadastros?' });
  await confirmar.getByRole('button', { name: 'Unir cadastros' }).click();
  await toast(page, /Cadastros unidos/);
  await expect(page).toHaveURL(new RegExp(`/pacientes/${antigo.id}$`));
  await expect(page.getByRole('heading', { level: 1 })).toContainText(nome);

  const atendimento = (await ler<{ id: string; pacienteId?: string }>(page, 'atendimentos')).find(
    (a) => a.id === id,
  )!;
  expect(atendimento.pacienteId).toBe(antigo.id);
  const saiu = (await ler<Paciente>(page, 'pacientes')).find((p) => p.id === ni.id)!;
  expect(saiu).toMatchObject({ ativo: false, unidoA: { pacienteId: antigo.id } });

  // O cadastro unido avisa e aponta para o que ficou
  await abrir(page, `/pacientes/${ni.id}`);
  await page.getByRole('link', { name: 'Abrir o cadastro que ficou' }).click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${antigo.id}$`));
});
