import { abrir, expect, ler, test, toast } from './fixtures.ts';

const PACIENTE = 'pac-ana-silva'; // internada; texto antigo "Penicilina; látex"
const AMOXICILINA = 'med-amoxicilina-500'; // classe "Penicilinas"

interface Dispensacao {
  pacienteId: string;
  criadoEm: string;
  alertasConfirmados: { tipo: string; termo?: string; segundoProfissional?: string }[];
}

/**
 * 33.T.2 (BL-18.4, BL-18.5) — revisar o texto antigo (Penicilina → classe Penicilinas,
 * anafilaxia) → dispensar amoxicilina → alerta pelo código, com justificativa e o segundo
 * profissional.
 */
test('alergias: revisar o texto antigo e o alerta por código na dispensação', async ({ page }) => {
  // BL-18.4: a lista leva à revisão no detalhe
  await abrir(page, '/pacientes/alergias-a-revisar');
  await page
    .getByRole('link', { name: /^Revisar: Ana Paula Silva/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/pacientes/${PACIENTE}`));
  await expect(page.getByText('Alergia não revisada')).toBeVisible();
  const cartao = page.getByRole('region', { name: 'Alergias do paciente' });
  await cartao.getByRole('button', { name: 'Revisar' }).click();
  const revisao = page.getByRole('dialog', { name: 'Revisar as alergias do texto antigo' });
  const penicilina = revisao.getByRole('group', { name: 'Do texto: "Penicilina"' });
  await expect(penicilina.getByRole('combobox', { name: /^Substância/ })).toHaveValue(
    'Penicilinas',
  );
  await penicilina.getByRole('combobox', { name: /^Gravidade/ }).selectOption('anafilaxia');
  await revisao
    .getByRole('group', { name: 'Do texto: "látex"' })
    .getByRole('combobox', { name: /^Gravidade/ })
    .selectOption('grave');
  await revisao.getByRole('button', { name: 'Confirmar revisão' }).click();
  await toast(page, 'Alergias revisadas.');
  await expect(page.getByText('Alergia não revisada')).toHaveCount(0);
  await expect(cartao.getByText('Penicilinas', { exact: true })).toBeVisible();
  await expect(cartao.getByText('Látex', { exact: true })).toBeVisible();

  // BL-18.5 / A18: a amoxicilina é da classe; anafilaxia pede o segundo profissional
  await abrir(page, `/farmacia/dispensar?pacienteId=${PACIENTE}`);
  await expect(page.getByText('Alergias: Penicilinas; Látex')).toBeVisible();
  await page.getByRole('combobox', { name: /^Medicamento/ }).selectOption(AMOXICILINA);
  await page.getByRole('spinbutton').fill('2');
  await expect(page.getByText('Alergia registrada a Penicilinas (anafilaxia).')).toBeVisible();
  await page.getByRole('checkbox', { name: /Ciente/ }).check();
  await page.getByRole('textbox', { name: /Justificativa/ }).fill('Dessensibilização prescrita');
  await page.getByRole('button', { name: 'Revisar dispensação' }).click();
  await expect(page.getByText(/informe o segundo profissional/).first()).toBeVisible();
  await page.getByRole('textbox', { name: /Segundo profissional/ }).fill('Enf. Carla Souza');
  await page.getByRole('button', { name: 'Revisar dispensação' }).click();
  const resumo = page.getByRole('dialog', { name: 'Confirmar dispensação' });
  await resumo.getByRole('button', { name: 'Dispensar' }).click();
  await toast(page, 'Dispensação registrada (1 item)');

  const ultima = (await ler<Dispensacao>(page, 'dispensacoes'))
    .filter((d) => d.pacienteId === PACIENTE)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0]!;
  expect(ultima.alertasConfirmados[0]).toMatchObject({
    tipo: 'alergia',
    termo: 'Penicilinas',
    segundoProfissional: 'Enf. Carla Souza',
  });
});
