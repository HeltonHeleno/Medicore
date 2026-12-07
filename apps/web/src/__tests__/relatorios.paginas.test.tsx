/**
 * Fase 36 (BL-40) — Telas dos relatórios: o catálogo, um relatório com resumo e tabelas, os atalhos
 * de período, o erro de período no campo, o filtro do tipo e o "Baixar".
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-12-07T10:30:00-03:00');

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);

describe('relatórios (BL-40)', { timeout: 40_000 }, () => {
  it('catálogo: os cinco relatórios; o menu leva até lá', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/');
    await user.click(screen.getAllByRole('link', { name: 'Relatórios' })[0]!);
    const lista = await screen.findByRole('list', { name: 'Relatórios disponíveis' });
    expect(
      within(lista)
        .getAllByRole('link')
        .map((l) => l.querySelector('span span')?.textContent),
    ).toEqual(['Leitos', 'Emergência', 'Farmácia', 'Agenda', 'Diagnósticos']);
    await user.click(within(lista).getByRole('link', { name: /^Leitos/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Relatório de leitos' }),
    ).toBeInTheDocument();
  });

  it('leitos: resumo, tabelas, atalho de período e erro no campo', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/relatorios/leitos');
    const resumo = await screen.findByRole('region', { name: 'Resumo do período' });
    expect(within(resumo).getByText('Ocupação agora')).toBeInTheDocument();
    expect(within(resumo).getByText(/Período: 08\/11\/2026 a 07\/12\/2026/)).toBeInTheDocument();
    const porSetor = screen.getByRole('region', { name: 'Ocupação por setor' });
    expect(
      within(within(porSetor).getByRole('table')).getByRole('rowheader', { name: 'UTI' }),
    ).toBeInTheDocument();
    expect(within(porSetor).getByRole('rowheader', { name: 'Total' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Últimos 7 dias' }));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Resumo do período' })).toHaveTextContent(
        'Período: 01/12/2026 a 07/12/2026',
      ),
    );
    expect(screen.getByRole('button', { name: 'Últimos 7 dias' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-07' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-01' } });
    expect(
      await screen.findByText('A data inicial precisa ser igual ou anterior à final.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Resumo do período' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Baixar em CSV' })).toBeDisabled();
  });

  it('farmácia: o filtro de controlados aparece no resumo; baixar gera o arquivo', async () => {
    const criar = vi.fn(() => 'blob:teste');
    const soltar = vi.fn();
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: soltar });
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    renderizarComRotas('/relatorios/farmacia');
    await screen.findByRole('region', { name: 'Consumo por medicamento' });
    await user.selectOptions(screen.getByLabelText('Controlados'), 'controlados');
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Resumo do período' })).toHaveTextContent(
        'Controlados: Só os controlados (todas as listas)',
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Baixar em CSV' }));
    expect(
      await toast('Arquivo relatorio-farmacia-2026-11-08-a-2026-12-07.csv gerado.'),
    ).toBeInTheDocument();
    expect(criar).toHaveBeenCalledTimes(1);
    expect(clique).toHaveBeenCalledTimes(1);
    clique.mockRestore();
  });

  it('agenda tem médico e departamento; tipo desconhecido não existe', async () => {
    renderizarComRotas('/relatorios/agenda');
    expect(await screen.findByRole('region', { name: 'Consultas por médico' })).toBeInTheDocument();
    expect(screen.getByLabelText('Médico')).toBeInTheDocument();
    expect(screen.getByLabelText('Departamento')).toBeInTheDocument();
    expect(screen.queryByLabelText('Setor')).not.toBeInTheDocument();
  });

  it('endereço com tipo que não existe', async () => {
    renderizarComRotas('/relatorios/financeiro');
    expect(
      await screen.findByRole('heading', { name: 'Relatório não encontrado.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Todos os relatórios' })).toHaveAttribute(
      'href',
      '/relatorios',
    );
  });
});
