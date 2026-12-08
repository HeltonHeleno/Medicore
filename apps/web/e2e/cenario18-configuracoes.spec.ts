import {
  abrir,
  expect,
  ler,
  modoApi,
  registrarChegadaSemIdentificacao,
  test,
  toast,
  triar,
} from './fixtures.ts';

interface Atendimento {
  id: string;
  prazo?: string;
  eventos: { tipo: string; em: string }[];
}

/** Minutos entre a triagem e o prazo gravado (R-E3). */
async function minutosDoPrazo(page: Parameters<typeof ler>[0], id: string) {
  const a = (await ler<Atendimento>(page, 'atendimentos')).find((x) => x.id === id)!;
  const triagem = a.eventos.findLast((e) => e.tipo === 'triagem')!;
  return Math.round((Date.parse(a.prazo!) - Date.parse(triagem.em)) / 60_000);
}

/**
 * 38.T.1 (BL-50, R-CF1, R-CF2) — Mudar o tempo-alvo do laranja de 10 para 15 min: a triagem
 * seguinte tem prazo de 15 min e a já feita fica com 10; fora da faixa é recusado; o histórico
 * mostra a mudança.
 */
test('configurações: tempo-alvo do laranja vale a partir da próxima triagem', async ({ page }) => {
  await abrir(page, '/');
  const antes = await registrarChegadaSemIdentificacao(page, 'Mulher, casaco azul');
  await triar(page, antes.id, /^Laranja/);
  expect(await minutosDoPrazo(page, antes.id)).toBe(10);

  // R-CF1: fora da faixa fica no campo, sem perguntar.
  await abrir(page, '/configuracoes');
  const laranja = page.getByRole('spinbutton', { name: 'Tempo-alvo do laranja' });
  await laranja.fill('3');
  await page.getByRole('button', { name: 'Revisar e salvar' }).click();
  await expect(page.getByText('Use um valor de 5 min a 30 min.').first()).toBeVisible();
  await expect(page.getByRole('alertdialog')).toBeHidden();

  // BL-50.2: confirmação com o efeito.
  await laranja.fill('15');
  await page.getByRole('button', { name: 'Revisar e salvar' }).click();
  const dialogo = page.getByRole('alertdialog', { name: 'Confirmar a alteração dos parâmetros' });
  await expect(
    dialogo.getByText('Tempo-alvo do laranja: passa de 10 min para 15 min.'),
  ).toBeVisible();
  await dialogo.getByRole('button', { name: 'Salvar parâmetros' }).click();
  await toast(page, 'Parâmetro alterado.');
  await expect(page.getByText('Alterado', { exact: true })).toBeVisible();

  // R-CF2: a próxima triagem usa 15 min; a anterior não muda.
  const depois = await registrarChegadaSemIdentificacao(page, 'Homem, boné vermelho');
  await triar(page, depois.id, /^Laranja/);
  expect(await minutosDoPrazo(page, depois.id)).toBe(15);
  expect(await minutosDoPrazo(page, antes.id)).toBe(10);

  // BL-50.3: o histórico.
  await abrir(page, '/configuracoes');
  await page
    .getByRole('navigation', { name: 'Configurações' })
    .getByRole('link', { name: 'Histórico' })
    .click();
  const tabela = page.getByRole('table', { name: 'Histórico das alterações' });
  const linha = tabela.getByRole('row').filter({ hasText: 'Tempo-alvo do laranja' });
  await expect(linha).toContainText('10 min');
  await expect(linha).toContainText('15 min');
});

test.describe('com login', () => {
  test.skip(!modoApi, 'Perfis só existem com a API.');
  test.use({ conta: 'gestao' });

  test('a Gestão vê os parâmetros e o histórico, mas não altera', async ({ page }) => {
    await abrir(page, '/configuracoes');
    await expect(
      page.getByText('Você pode ver os parâmetros, mas só o Administrador altera.'),
    ).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Tempo-alvo do laranja' })).toHaveAttribute(
      'readonly',
      '',
    );
    await expect(page.getByRole('button', { name: 'Revisar e salvar' })).toHaveCount(0);
    const abas = page.getByRole('navigation', { name: 'Configurações' });
    await expect(abas.getByRole('link', { name: 'Histórico' })).toBeVisible();
    await expect(abas.getByRole('link', { name: 'Usuários' })).toHaveCount(0);
  });
});
