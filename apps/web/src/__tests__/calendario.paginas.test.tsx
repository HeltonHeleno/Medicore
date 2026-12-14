/** Fase 43 (BL-11, D46) — visões de semana e mês da agenda. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as servicoConsultas from '../services/consultas';
import { agendarConsulta, cancelarConsulta } from '../services/consultas';
import { ErroConflito } from '@medicore/dominio/erros';
import { bloquearAgenda } from '../services/bloqueios';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

prepararServicos('2026-11-09T08:00:00-03:00'); // segunda-feira

const toast = async (texto: string | RegExp) =>
  within(await screen.findByRole('region', { name: 'Notificações' })).findByText(texto);
const agendar = (extra: Partial<Parameters<typeof agendarConsulta>[0]> = {}) =>
  agendarConsulta({
    pacienteId: 'pac-ana-silva',
    medicoId: 'med-paulo-mendes',
    data: '2026-11-24',
    hora: '09:00',
    duracaoMin: 30,
    tipo: 'primeira_vez',
    ...extra,
  });
const tabelaSemana = () => screen.findByRole('table', { name: /Consultas da semana de 22\/11/ });
const celula = (tabela: HTMLElement, dia: string, linha: string) =>
  tabela.querySelector<HTMLElement>(`td[data-dia="${dia}"][data-linha="${linha}"]`)!;

/** dataTransfer mínimo para o jsdom. */
function dados() {
  const mapa = new Map<string, string>();
  return {
    effectAllowed: 'none',
    dropEffect: 'none',
    setData: (k: string, v: string) => void mapa.set(k, v),
    getData: (k: string) => mapa.get(k) ?? '',
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  // @ts-expect-error — restaura o jsdom sem matchMedia
  delete window.matchMedia;
});

describe('Agenda — semana (BL-11)', () => {
  it('grade da semana: cabeçalhos, blocos nas linhas e navegação', async () => {
    await agendar();
    await agendar({ pacienteId: 'pac-lucas-ferreira', data: '2026-11-26', hora: '14:30' });
    const user = userEvent.setup();
    const { router } = renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    expect(await screen.findByText('Semana de 22/11/2026 a 28/11/2026')).toBeInTheDocument();
    const tabela = await tabelaSemana();
    expect(within(tabela).getAllByRole('columnheader')).toHaveLength(8);
    expect(
      await within(celula(tabela, '2026-11-24', '09:00')).findByRole('link', {
        name: /^09:00 Ana Paula Silva,\s?Dr\. Paulo Mendes,\s?Agendada$/,
      }),
    ).toHaveAttribute('href', expect.stringMatching(/^\/consultas\//));
    expect(
      within(celula(tabela, '2026-11-26', '14:30')).getByRole('link', { name: /Lucas Ferreira/ }),
    ).toBeInTheDocument();
    // Fora do expediente padrão, a grade não cria linhas vazias além de 07:00–19:00.
    expect(within(tabela).getAllByRole('rowheader')[0]).toHaveTextContent('07:00');

    await user.click(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(await screen.findByText('Semana de 29/11/2026 a 05/12/2026')).toBeInTheDocument();
    expect(router.state.location.search).toContain('data=2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Esta semana' }));
    expect(await screen.findByText('Semana de 08/11/2026 a 14/11/2026')).toBeInTheDocument();
    // Controles só do dia ficam fora da semana.
    expect(screen.queryByRole('combobox', { name: 'Período' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Situação' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Resumo' })).not.toBeInTheDocument();
  });

  it('arrastar para uma linha com horário livre reagenda; sem horário avisa', async () => {
    const c = await agendar();
    renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    const tabela = await tabelaSemana();
    const bloco = await waitFor(() => {
      const b = tabela.querySelector<HTMLElement>(`[data-consulta="${c.id}"]`);
      expect(b).not.toBeNull();
      return b!;
    });
    expect(bloco).toHaveAttribute('draggable', 'true');

    // Sem horário: madrugada de domingo fora da grade do médico.
    let dt = dados();
    fireEvent.dragStart(bloco, { dataTransfer: dt });
    await waitFor(() =>
      expect(celula(tabela, '2026-11-25', '10:00')).toHaveAttribute('data-soltavel', 'true'),
    );
    expect(celula(tabela, '2026-11-22', '10:00')).not.toHaveAttribute('data-soltavel');
    fireEvent.drop(celula(tabela, '2026-11-22', '10:00'), { dataTransfer: dt });
    expect(
      await toast('Nenhum horário livre neste intervalo para este médico. Escolha outro.'),
    ).toBeInTheDocument();

    dt = dados();
    fireEvent.dragStart(bloco, { dataTransfer: dt });
    await waitFor(() =>
      expect(celula(tabela, '2026-11-25', '10:00')).toHaveAttribute('data-soltavel', 'true'),
    );
    fireEvent.dragOver(celula(tabela, '2026-11-25', '10:00'), { dataTransfer: dt });
    fireEvent.drop(celula(tabela, '2026-11-25', '10:00'), { dataTransfer: dt });
    expect(await toast('Consulta movida para quarta, 25/11 às 10:00.')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(celula(tabela, '2026-11-25', '10:00')).getByRole('link', { name: /Ana Paula/ }),
      ).toBeInTheDocument(),
    );
  });

  it('consulta cancelada não é arrastável nem tem "Mover para…"', async () => {
    const c = await agendar();
    await cancelarConsulta(c.id, 'Paciente desmarcou', 1);
    const user = userEvent.setup();
    renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    const tabela = await tabelaSemana();
    const link = await within(tabela).findByRole('link', { name: /Cancelada/ });
    expect(link.closest('[data-consulta]')).toHaveAttribute('draggable', 'false');
    await user.click(
      within(tabela).getByRole('button', { name: 'Mais ações para Ana Paula Silva, 09:00' }),
    );
    expect(screen.queryByRole('menuitem', { name: 'Mover para…' })).not.toBeInTheDocument();
  });

  it('"Mover para…" (teclado): escolhe dia e horário e reagenda', async () => {
    await agendar();
    const user = userEvent.setup();
    renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    const tabela = await tabelaSemana();
    await user.click(
      await within(tabela).findByRole('button', {
        name: 'Mais ações para Ana Paula Silva, 09:00',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Mover para…' }));
    const dialogo = await screen.findByRole('dialog', {
      name: 'Mover a consulta de Ana Paula Silva',
    });
    expect(
      within(dialogo).getByText(/Hoje marcada para 24\/11\/2026.*09:00, com Dr\. Paulo Mendes/),
    ).toBeVisible();
    // Sem escolher horário, pede um.
    await user.click(within(dialogo).getByRole('button', { name: 'Mover consulta' }));
    expect(await within(dialogo).findByText('Escolha um horário livre.')).toBeInTheDocument();
    await user.click(await within(dialogo).findByRole('radio', { name: /^10:30/ }));
    await user.click(within(dialogo).getByRole('button', { name: 'Mover consulta' }));
    expect(await toast('Consulta movida para terça, 24/11 às 10:30.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        within(celula(tabela, '2026-11-24', '10:30')).getByRole('link', { name: /Ana Paula/ }),
      ).toBeInTheDocument(),
    );
  });

  it('"Mover para…": conflito ao mover mostra o erro, limpa a escolha e recarrega', async () => {
    await agendar();
    const user = userEvent.setup();
    renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    const tabela = await tabelaSemana();
    await user.click(
      await within(tabela).findByRole('button', {
        name: 'Mais ações para Ana Paula Silva, 09:00',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Mover para…' }));
    const dialogo = await screen.findByRole('dialog');
    await user.click(await within(dialogo).findByRole('radio', { name: /^11:00/ }));
    // Corrida exata entre escolher e mover (E-04).
    vi.spyOn(servicoConsultas, 'reagendarConsulta').mockRejectedValueOnce(
      new ErroConflito('medico_ocupado', 'O médico já tem consulta neste horário', {
        campo: 'hora',
      }),
    );
    await user.click(within(dialogo).getByRole('button', { name: 'Mover consulta' }));
    expect(
      await within(dialogo).findByText('O médico já tem consulta neste horário'),
    ).toBeInTheDocument();
    expect(within(dialogo).getByRole('radio', { name: /^11:00/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('bloqueio do hospital aparece no cabeçalho do dia', async () => {
    await bloquearAgenda({ medicoId: '', de: '2026-11-20', ate: '2026-11-20', motivo: 'feriado' });
    renderizarComRotas('/consultas?visao=semana&data=2026-11-18');
    const tabela = await screen.findByRole('table', { name: /Consultas da semana de 15\/11/ });
    await waitFor(() =>
      expect(within(tabela).getAllByRole('columnheader')[6]).toHaveTextContent('Feriado'),
    );
  });

  it('no celular mostra os dias como botões e a lista do dia escolhido', async () => {
    window.matchMedia = ((q: string) => ({
      matches: q.includes('max-width'),
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    await agendar({ data: '2026-11-25' });
    const user = userEvent.setup();
    renderizarComRotas('/consultas?visao=semana&data=2026-11-24');
    const grupo = await screen.findByRole('group', { name: 'Dia da semana' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(within(grupo).getByRole('button', { name: 'terça 24/11/2026' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await screen.findByText('Nenhuma consulta em 24/11/2026.')).toBeInTheDocument();
    await user.click(within(grupo).getByRole('button', { name: 'quarta 25/11/2026' }));
    expect(await screen.findByRole('link', { name: 'Ana Paula Silva' })).toBeInTheDocument();
  });
});

describe('Agenda — mês (BL-11)', () => {
  it('contagem por dia, hoje marcado e link para o dia com os filtros', async () => {
    await agendar();
    await agendar({ pacienteId: 'pac-lucas-ferreira', hora: '10:00' });
    const outra = await agendar({ pacienteId: 'pac-lucas-ferreira', data: '2026-11-25' });
    await cancelarConsulta(outra.id, 'Paciente desmarcou', 1);
    const user = userEvent.setup();
    const { router } = renderizarComRotas(
      '/consultas?visao=mes&data=2026-11-24&medicoId=med-paulo-mendes',
    );
    expect(await screen.findByText('Novembro de 2026')).toBeInTheDocument();
    const tabela = await screen.findByRole('table', {
      name: 'Consultas por dia em novembro de 2026, de Dr. Paulo Mendes.',
    });
    const dia24 = await within(tabela).findByRole('link', {
      name: /^Terça-feira, 24 de novembro: 2 consultas, 2 agendadas\. Abrir o dia$/i,
    });
    expect(
      within(tabela).getByRole('link', {
        name: /^Quarta-feira, 25 de novembro: 1 consulta\. Abrir o dia$/i,
      }),
    ).toBeInTheDocument();
    expect(within(tabela).getByRole('link', { current: 'date' })).toHaveAccessibleName(
      /9 de novembro/,
    );
    await user.click(dia24);
    expect(router.state.location.search).toBe('?data=2026-11-24&medicoId=med-paulo-mendes');
    expect(await screen.findByText('Terça-feira, 24 de novembro')).toBeInTheDocument();
  });

  it('navega entre meses', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/consultas?visao=mes&data=2026-11-24');
    expect(await screen.findByText('Novembro de 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(await screen.findByText('Dezembro de 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }));
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(await screen.findByText('Outubro de 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Este mês' }));
    expect(await screen.findByText('Novembro de 2026')).toBeInTheDocument();
  });
});
