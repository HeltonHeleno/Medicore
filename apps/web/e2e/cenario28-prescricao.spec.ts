/**
 * Fase 48 (48.F.1, BL-21, D51) — Prescrição eletrônica e aprazamento, nos dois modos:
 * prescrever e assinar pelo detalhe da internação → aprazar (A21) → dispensar pela prescrição →
 * checar no plano de cuidados → suspender o item; axe no diálogo de prescrever e no plano.
 * No modo API a conta de demonstração assina com a confirmação (não tem senha); a senha e o MFA de
 * uma conta real têm testes na API e na tela.
 */
import AxeBuilder from '@axe-core/playwright';
import { abrir, expect, ler, semTransicoes, test, toast } from './fixtures.ts';

interface InternacaoE2e {
  id: string;
  status: string;
  pacienteId: string;
}
interface MedicamentoE2e {
  id: string;
  nome: string;
  concentracao: string;
  ativo: boolean;
  controlado?: unknown;
}
interface LoteE2e {
  medicamentoId: string;
  quantidadeAtual: number;
  validade: string;
}

test('prescrever, aprazar, dispensar, checar e suspender; axe', async ({ page }) => {
  await abrir(page, '/leitos/internacoes');
  const int = (await ler<InternacaoE2e>(page, 'internacoes'))
    .filter((i) => i.status === 'ativa')
    .sort((a, b) => a.id.localeCompare(b.id))[0]!;
  const lotes = await ler<LoteE2e>(page, 'lotes');
  const comSaldo = new Set(
    lotes.filter((l) => l.quantidadeAtual > 20 && l.validade > '2027').map((l) => l.medicamentoId),
  );
  const med = (await ler<MedicamentoE2e>(page, 'medicamentos'))
    .filter((m) => m.ativo && !m.controlado && comSaldo.has(m.id))
    .sort((a, b) => a.id.localeCompare(b.id))[0]!;
  const nomeMed = `${med.nome} ${med.concentracao}`.trim();

  // 1. Prescrever e assinar (D51).
  await abrir(page, `/leitos/internacoes/${int.id}`);
  const cartao = page.getByRole('region', { name: 'Prescrição médica' });
  await expect(cartao.getByText('Nenhuma prescrição ativa para esta internação.')).toBeVisible();
  await cartao.getByRole('button', { name: 'Prescrever' }).click();
  const d = page.getByRole('dialog', { name: 'Prescrever' });
  await d.getByRole('combobox', { name: /Medicamento/ }).selectOption(med.id);
  await d.getByRole('textbox', { name: /^Dose/ }).fill('500');
  await d.getByRole('combobox', { name: /^Unidade/ }).selectOption('mg');
  await d.getByRole('combobox', { name: /^Via/ }).selectOption('oral');
  await d.getByRole('combobox', { name: /^Frequência/ }).selectOption('h8');
  const alergia = d.getByRole('textbox', { name: /Justificativa/ });
  if (await alergia.count()) await alergia.first().fill('Sem alternativa, avaliado com a equipe');
  await semTransicoes(page);
  const axeDialogo = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(axeDialogo.violations).toEqual([]);
  await d.getByRole('checkbox', { name: /Confirmo que sou o médico/ }).check();
  await d.getByRole('button', { name: 'Assinar' }).click();
  await toast(page, 'Prescrição assinada: 1 item, válida por 24 h.');
  await expect(cartao.getByText(nomeMed)).toBeVisible();
  await expect(cartao.getByText('A aprazar')).toBeVisible();

  // 2. Aprazar (A21): 10:00, 18:00 e 02:00.
  await cartao.getByRole('button', { name: 'Aprazar' }).click();
  const ap = page.getByRole('dialog', { name: `Aprazar ${nomeMed}` });
  await expect(ap.getByRole('status')).toHaveText('Horários: 10:00, 18:00, 02:00');
  await ap.getByRole('button', { name: 'Aprazar' }).click();
  await toast(page, 'Aprazado: 3 horários.');
  await expect(cartao.getByText('10:00, 18:00, 02:00')).toBeVisible();

  // 3. Dispensar pela prescrição (BL-21.4): os itens já vêm.
  await cartao.getByRole('link', { name: 'Dispensar pela prescrição' }).click();
  await expect(page.getByText(/Pela prescrição de .*, válida até/)).toBeVisible();
  await expect(page.getByRole('combobox', { name: /Medicamento/ })).toHaveValue(med.id);
  await page.getByRole('button', { name: 'Revisar dispensação' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dispensar', exact: true }).click();
  await toast(page, /Dispensação registrada/);

  // 4. O plano de cuidados do plantão: checar a dose das 10:00.
  await abrir(page, '/leitos/aprazamento');
  await expect(page.getByText(/Plantão diurno · 07:00 às 19:00/)).toBeVisible();
  const doses = page.getByRole('region', { name: 'Doses do plantão' });
  const administrar = doses.getByRole('button', { name: new RegExp(`^Administrado: ${nomeMed}`) });
  await expect(administrar).toHaveCount(2);
  await semTransicoes(page);
  const axePlano = await new AxeBuilder({ page }).analyze();
  expect(axePlano.violations).toEqual([]);
  await administrar.first().click();
  await toast(page, 'Dose registrada: administrado.');
  await expect(administrar).toHaveCount(1);
  await doses
    .getByRole('button', { name: new RegExp(`^Adiar: ${nomeMed}`) })
    .first()
    .click();
  const adiar = page.getByRole('dialog');
  const para = adiar.getByRole('textbox', { name: /Adiar para/ });
  await para.fill('09/11/2026 18:30');
  await adiar.getByRole('button', { name: 'Registrar' }).click();
  await toast(page, 'Dose registrada: adiado.');
  await expect(doses.getByText('Adiada para 18:30')).toBeVisible();

  // 5. Suspender o item: as doses saem do plano.
  await abrir(page, `/leitos/internacoes/${int.id}`);
  await cartao.getByRole('button', { name: 'Suspender' }).click();
  const conf = page.getByRole('alertdialog');
  await conf.getByRole('textbox', { name: /Motivo da suspensão/ }).fill('Sem indicação');
  await conf.getByRole('button', { name: 'Suspender' }).click();
  await toast(page, `${nomeMed} suspenso.`);
  await expect(cartao.getByText('Suspenso: Sem indicação')).toBeVisible();
  await abrir(page, '/leitos/aprazamento');
  await expect(page.getByText(nomeMed)).toHaveCount(0);
});
