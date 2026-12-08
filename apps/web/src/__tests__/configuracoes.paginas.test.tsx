/**
 * Fase 38 (BL-50) — Tela de Configurações no modo navegador: parâmetros por grupo, faixa e ordem
 * conferidas antes de perguntar (R-CF1), confirmação com o efeito, a mudança vale na próxima
 * triagem (R-CF2), histórico, conflito com outra aba (R-G1) e a aba Feriados.
 */
import { parametro, registrarParametros } from '@medicore/dominio/config/parametros';
import { calcularPrazo } from '@medicore/dominio/utils/fila';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { gravarMeta, lerMeta } from '../services/repositorio';
import { prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-11-09T10:30:00-03:00');
afterEach(() => registrarParametros({}));

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);
const campo = (nome: string) => screen.getByRole('spinbutton', { name: nome });

async function trocar(user: ReturnType<typeof userEvent.setup>, nome: string, valor: string) {
  await user.clear(campo(nome));
  if (valor) await user.type(campo(nome), valor);
}

describe('Configurações › Parâmetros (BL-50.1, BL-50.2)', { timeout: 40_000 }, () => {
  it('grupos, confirmação com o efeito, vale para a próxima triagem e vai ao histórico', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Parâmetros' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeInTheDocument();
    for (const grupo of ['Emergência', 'Leitos', 'Farmácia'])
      expect(screen.getByRole('heading', { name: grupo })).toBeInTheDocument();
    expect(screen.getByText(/Todos os parâmetros estão no valor padrão/)).toBeInTheDocument();
    expect(campo('Tempo-alvo do laranja')).toHaveValue(10);
    const salvar = screen.getByRole('button', { name: 'Revisar e salvar' });
    expect(salvar).toBeDisabled();

    await trocar(user, 'Tempo-alvo do laranja', '15');
    await trocar(user, 'Alerta de ocupação da UTI', '85');
    await user.click(salvar);
    const dialogo = await screen.findByRole('alertdialog', {
      name: 'Confirmar a alteração dos parâmetros',
    });
    expect(
      within(dialogo).getByText('Tempo-alvo do laranja: passa de 10 min para 15 min.'),
    ).toBeInTheDocument();
    expect(
      within(dialogo).getByText('Alerta de ocupação da UTI: passa de 90% para 85%.'),
    ).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar parâmetros' }));
    expect(await toast('2 parâmetros alterados.')).toBeInTheDocument();

    // R-CF2: a próxima triagem laranja usa 15 min.
    expect(parametro('emergencia.tempoAlvo.laranja')).toBe(15);
    expect(calcularPrazo({}, { risco: 'laranja', em: '2026-11-09T13:30:00.000Z' })).toBe(
      '2026-11-09T13:45:00.000Z',
    );
    await waitFor(() => expect(screen.getAllByText('Alterado')).toHaveLength(2));
    expect(screen.getByText(/Última alteração em 09\/11\/2026/)).toBeInTheDocument();

    // BL-50.3: o histórico, com o filtro por parâmetro.
    const abas = screen.getByRole('navigation', { name: 'Configurações' });
    await user.click(within(abas).getByRole('link', { name: 'Histórico' }));
    const tabela = await screen.findByRole('table', { name: 'Histórico das alterações' });
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(3));
    expect(within(tabela).getByText('15 min')).toBeInTheDocument();
    expect(within(tabela).getAllByText('Este navegador')).toHaveLength(2);
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Parâmetro' }),
      'leitos.utiAlertaOcupacao',
    );
    await waitFor(() => expect(within(tabela).getAllByRole('row')).toHaveLength(2));
    expect(within(tabela).getByText('85%')).toBeInTheDocument();
  });

  it('R-CF1: fora da faixa e fora de ordem ficam no campo, sem perguntar', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes');
    await screen.findByRole('spinbutton', { name: 'Tempo-alvo do laranja' });
    await trocar(user, 'Tempo-alvo do laranja', '3');
    await trocar(user, 'Tempo-alvo do amarelo', '');
    await user.click(screen.getByRole('button', { name: 'Revisar e salvar' }));
    expect(await screen.findByText('Use um valor de 5 min a 30 min.')).toBeInTheDocument();
    expect(screen.getByText('Use um número inteiro.')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await trocar(user, 'Tempo-alvo do laranja', '30');
    await trocar(user, 'Tempo-alvo do amarelo', '20');
    await user.click(screen.getByRole('button', { name: 'Revisar e salvar' }));
    expect(
      await screen.findAllByText(/não pode ser menor que o da cor mais grave/),
    ).not.toHaveLength(0);
    expect(campo('Tempo-alvo do amarelo')).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(campo('Tempo-alvo do laranja')).toHaveValue(10);
    expect(screen.queryByText(/cor mais grave/)).not.toBeInTheDocument();
  });

  it('R-G1: outra aba mudou antes; avisa e recarrega', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes');
    await screen.findByRole('spinbutton', { name: 'Tempo-alvo do laranja' });
    await trocar(user, 'Aviso de lote vencendo', '45');
    // "Outra aba" grava 30 dias enquanto esta edita.
    gravarMeta('parametros', {
      valores: { 'farmacia.vencendoDias': 30 },
      atualizadoEm: '2026-11-09T13:00:00.000Z',
      historico: [],
    });
    await user.click(screen.getByRole('button', { name: 'Revisar e salvar' }));
    await user.click(await screen.findByRole('button', { name: 'Salvar parâmetros' }));
    expect(await toast(/Outra pessoa alterou um destes parâmetros/)).toBeInTheDocument();
    await waitFor(() => expect(campo('Aviso de lote vencendo')).toHaveValue(30));
    expect(lerMeta<{ historico: unknown[] }>('parametros')!.historico).toEqual([]);
  });
});

describe('Configurações › Feriados (BL-50.4)', { timeout: 40_000 }, () => {
  it('só os bloqueios do hospital todo; novo já vem como feriado', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes?aba=feriados');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Feriados e fechamentos' }),
    ).toBeInTheDocument();
    const abas = screen.getByRole('navigation', { name: 'Configurações' });
    expect(within(abas).getByRole('link', { name: 'Estrutura hospitalar' })).toHaveAttribute(
      'href',
      '/leitos/estrutura',
    );
    expect(
      await screen.findByText('Nenhum bloqueio do hospital todo vigente ou futuro.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Novo feriado' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Bloquear agenda' });
    expect(within(dialogo).queryByRole('combobox', { name: 'Médico' })).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('combobox', { name: /Motivo/ })).toHaveValue('feriado');
    await user.click(within(dialogo).getByRole('button', { name: 'Bloquear' }));
    const tabela = await screen.findByRole('table', { name: 'Feriados e fechamentos' });
    expect(within(tabela).getAllByRole('row')).toHaveLength(2);
    expect(within(tabela).getByText('Feriado')).toBeInTheDocument();
  });
});
