/** Fase 44 (BL-12, D47) — Telas do encaixe e da lista de espera. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { agendarConsulta, cancelarConsulta } from '../services/consultas';
import { incluirEspera } from '../services/espera';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

prepararServicos('2026-11-09T08:00:00-03:00'); // segunda-feira

const PAULO = 'med-paulo-mendes';
const toast = async (texto: string | RegExp) =>
  within(await screen.findByRole('region', { name: 'Notificações' })).findByText(texto);
const agendar = (extra: Partial<Parameters<typeof agendarConsulta>[0]> = {}) =>
  agendarConsulta({
    pacienteId: 'pac-ana-silva',
    medicoId: PAULO,
    data: '2026-11-23',
    hora: '10:00',
    duracaoMin: 30,
    tipo: 'primeira_vez',
    ...extra,
  });
const pedido = (extra: Partial<Parameters<typeof incluirEspera>[0]> = {}) =>
  incluirEspera({
    pacienteId: 'pac-lucas-ferreira',
    medicoId: PAULO,
    periodos: ['manha', 'tarde'],
    prioridade: 'normal',
    ...extra,
  });

describe('Lista de espera (BL-12.2–12.4)', () => {
  it('incluir pelo diálogo: médico ou departamento, períodos e prioridade', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/consultas/espera');
    expect(await screen.findByText('Ninguém na lista de espera.')).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum horário liberado com pacientes compatíveis na lista.'),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Incluir na lista' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Incluir na lista de espera' });
    // Sem nada: paciente e departamento pedidos.
    await user.click(within(dialogo).getByRole('button', { name: 'Incluir na lista' }));
    expect(await within(dialogo).findAllByText(/Selecione|obrigatório/i)).not.toHaveLength(0);

    await user.type(within(dialogo).getByRole('combobox', { name: /Paciente/ }), 'Lucas');
    await user.click(await screen.findByRole('option', { name: /Lucas Ferreira/ }));
    await user.selectOptions(
      within(dialogo).getByRole('combobox', { name: /Departamento/ }),
      'cardiologia',
    );
    await user.click(within(dialogo).getByRole('checkbox', { name: 'Manhã' }));
    await user.selectOptions(
      within(dialogo).getByRole('combobox', { name: /Prioridade/ }),
      'urgente',
    );
    await user.type(
      within(dialogo).getByRole('textbox', { name: 'Observação' }),
      'Prefere à tarde',
    );
    await user.click(within(dialogo).getByRole('button', { name: 'Incluir na lista' }));
    expect(await toast('Lucas Ferreira entrou na lista de espera.')).toBeInTheDocument();

    const tabela = await screen.findByRole('table', { name: 'Lista de espera: 1 pedido.' });
    const linha = within(tabela).getByRole('row', { name: /Lucas Ferreira/ });
    expect(linha).toHaveTextContent('Qualquer médico do departamento (Cardiologia)');
    expect(linha).toHaveTextContent('Tarde');
    expect(linha).toHaveTextContent('Urgente');
    expect(linha).toHaveTextContent('Prefere à tarde');

    // R-LE1 no diálogo: o mesmo pedido de novo.
    await user.click(screen.getByRole('button', { name: 'Incluir na lista' }));
    const outro = await screen.findByRole('dialog');
    await user.type(within(outro).getByRole('combobox', { name: /Paciente/ }), 'Lucas');
    await user.click(await screen.findByRole('option', { name: /Lucas Ferreira/ }));
    await user.selectOptions(
      within(outro).getByRole('combobox', { name: /Departamento/ }),
      'cardiologia',
    );
    await user.click(within(outro).getByRole('button', { name: 'Incluir na lista' }));
    expect(
      await within(outro).findByText(
        /já está na lista de espera para o mesmo médico ou departamento/,
      ),
    ).toBeInTheDocument();
  });

  it('retirar: motivo, detalhe para "outro"; depois aparece nas que saíram', async () => {
    await pedido();
    const user = userEvent.setup();
    renderizarComRotas('/consultas/espera');
    await user.click(
      (await screen.findAllByRole('button', { name: 'Mais ações para Lucas Ferreira' }))[0]!,
    );
    expect(screen.getByRole('menuitem', { name: 'Agendar' })).toHaveAttribute(
      'href',
      `/consultas/nova?pacienteId=pac-lucas-ferreira&medicoId=${PAULO}`,
    );
    await user.click(screen.getByRole('menuitem', { name: 'Retirar da lista' }));
    const dialogo = await screen.findByRole('dialog', {
      name: 'Retirar Lucas Ferreira da lista de espera',
    });
    await user.click(within(dialogo).getByRole('radio', { name: 'Outro motivo' }));
    await user.click(within(dialogo).getByRole('button', { name: 'Retirar' }));
    expect(await within(dialogo).findByText('Descreva o motivo.')).toBeInTheDocument();
    await user.type(within(dialogo).getByRole('textbox', { name: /Detalhe/ }), 'Mudou de cidade');
    await user.click(within(dialogo).getByRole('button', { name: 'Retirar' }));
    expect(await toast('Lucas Ferreira saiu da lista de espera.')).toBeInTheDocument();
    expect(await screen.findByText('Ninguém na lista de espera.')).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'encerradas');
    expect(
      (await screen.findAllByText(/Saiu em 09\/11\/2026: Outro motivo \(Mudou de cidade\)/))[0],
    ).toBeVisible();
    expect(screen.queryAllByRole('button', { name: 'Mais ações para Lucas Ferreira' })).toEqual([]);
  });

  it('horário liberado: sugestões em ordem, "Agendar" com dia e hora; a vaga da URL recebe o foco', async () => {
    const c = await agendar();
    await pedido();
    await pedido({ pacienteId: 'pac-carlos-santos', prioridade: 'urgente' });
    await cancelarConsulta(c.id, 'Paciente desmarcou', c.versao);
    renderizarComRotas(`/consultas/espera?vaga=${c.id}`);
    const titulo = await screen.findByRole('heading', {
      name: /10:00 com Dr\. Paulo Mendes/,
    });
    await waitFor(() => expect(titulo).toHaveFocus());
    const vaga = titulo.closest('li')!;
    expect(vaga).toHaveTextContent('liberado por cancelamento · 2 compatíveis na lista');
    const botoes = within(vaga).getAllByRole('link', { name: /^Agendar / });
    expect(botoes.map((b) => b.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/^Agendar Carlos Santos em .*23\/11 às 10:00$/),
      expect.stringMatching(/^Agendar Lucas Ferreira em/),
    ]);
    expect(botoes[0]).toHaveAttribute(
      'href',
      `/consultas/nova?pacienteId=pac-carlos-santos&medicoId=${PAULO}&data=2026-11-23&hora=10%3A00`,
    );
  });
});

describe('Encaixe no formulário (BL-12.1)', () => {
  it('marca encaixe: hora livre, justificativa, aviso de sobreposição; grava com o selo', async () => {
    await agendar();
    const user = userEvent.setup();
    renderizarComRotas(
      `/consultas/nova?pacienteId=pac-lucas-ferreira&medicoId=${PAULO}&data=2026-11-23`,
    );
    const caixa = await screen.findByRole('checkbox', {
      name: 'Agendar como encaixe (fora da grade)',
    });
    await user.click(caixa);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    await user.type(screen.getByRole('textbox', { name: /Horário do encaixe/ }), '1015');
    expect(
      await screen.findByText('0 de 2 encaixes deste médico já usados neste dia.'),
    ).toBeVisible();
    expect(
      await screen.findByText(
        /Sobrepõe: 10:00–10:30 Ana Paula Silva\. As duas consultas ficam no mesmo horário\./,
      ),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findAllByText(/Justificativa do encaixe/)).not.toHaveLength(0);
    await user.type(
      screen.getByRole('textbox', { name: /Justificativa do encaixe/ }),
      'Pedido do médico',
    );
    await user.click(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByRole('heading', { name: /Lucas Ferreira/ })).toBeInTheDocument();
    expect(screen.getAllByText('Encaixe').length).toBeGreaterThan(0);
    expect(screen.getByText('Pedido do médico')).toBeVisible();
  });

  it('limite do dia: o erro aparece na caixa do encaixe', async () => {
    const encaixe = (hora: string, pacienteId: string) =>
      agendar({ hora, pacienteId, encaixe: true, justificativaEncaixe: 'Pedido do médico' });
    await encaixe('08:00', 'pac-ana-silva');
    await encaixe('08:30', 'pac-carlos-santos');
    const user = userEvent.setup();
    renderizarComRotas(
      `/consultas/nova?pacienteId=pac-lucas-ferreira&medicoId=${PAULO}&data=2026-11-23`,
    );
    await user.click(await screen.findByRole('checkbox', { name: /encaixe/ }));
    await user.type(screen.getByRole('textbox', { name: /Horário do encaixe/ }), '1900');
    expect(
      await screen.findByText('2 de 2 encaixes deste médico já usados neste dia.'),
    ).toBeVisible();
    expect(screen.getByText('Fora do expediente do médico neste dia.')).toBeVisible();
    await user.type(
      screen.getByRole('textbox', { name: /Justificativa do encaixe/ }),
      'Pedido do médico',
    );
    await user.click(screen.getByRole('button', { name: 'Agendar' }));
    expect(
      await screen.findByText(
        'O médico já tem 2 encaixes neste dia. Escolha um horário livre ou outro dia.',
        {
          selector: 'p',
        },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /encaixe/ })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('a agenda do dia mostra o selo "Encaixe"', async () => {
    await agendar({ encaixe: true, justificativaEncaixe: 'Pedido do médico', hora: '19:00' });
    renderizarComRotas('/consultas?data=2026-11-23');
    const link = await screen.findByRole('link', { name: 'Ana Paula Silva' });
    expect(link.closest('li, tr, article, div[class]')!.parentElement).toHaveTextContent('Encaixe');
  });
});

describe('Cancelar com a lista de espera (BL-12.3)', () => {
  it('depois de cancelar, avisa quantos compatíveis há e leva à lista', async () => {
    const c = await agendar();
    await pedido();
    const user = userEvent.setup();
    const { router } = renderizarComRotas(`/consultas/${c.id}`);
    await user.click(await screen.findByRole('button', { name: 'Cancelar consulta' }));
    const dialogo = await screen.findByRole('alertdialog', { name: 'Cancelar consulta' });
    await user.type(within(dialogo).getByRole('textbox'), 'Paciente desmarcou');
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar consulta' }));
    expect(await toast('1 paciente na lista de espera para este horário.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver a lista de espera' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/consultas/espera'));
    expect(router.state.location.search).toBe(`?vaga=${c.id}`);
  });
});
