/**
 * Fase 37 (BL-44, 37.T.1) — O sino no modo navegador: o número no nome do botão, o painel (Esc,
 * abrir marca como lida, "Marcar todas"), "Ver todas", o filtro de não lidas e as preferências; e o
 * serviço (leituras de situações resolvidas saem; grupo inválido é ignorado).
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoMedicamentos } from '../services/colecoes-operacoes';
import {
  listarNotificacoes,
  marcarLidas,
  obterPreferencias,
  salvarPreferencias,
} from '../services/notificacoes';
import { gravarMeta, lerMeta } from '../services/repositorio';
import { prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-12-07T10:30:00-03:00');
// Cada teste começa sem nada lido.
beforeEach(() => gravarMeta('notificacoes', { lidas: [], desligados: [] }));

const sino = (nome: RegExp = /^Notificações, \d+ não lidas?$/) =>
  screen.findByRole('button', { name: nome }, { timeout: 5000 });

describe('serviço das notificações (navegador)', () => {
  it('todos os grupos; marcar lida; a leitura de uma situação resolvida sai', async () => {
    const l = await listarNotificacoes();
    expect(l.itens.length).toBeGreaterThan(3);
    expect(new Set(l.itens.map((n) => n.grupo)).size).toBeGreaterThanOrEqual(3);
    expect(l.naoLidas).toBe(l.itens.length);

    const estoque = l.itens.find((n) => /^estoque-.*-baixo$/.test(n.chave))!;
    const depois = await marcarLidas({ chaves: [estoque.chave, 'nao-existe'] });
    expect(depois.naoLidas).toBe(l.naoLidas - 1);
    expect(lerMeta<{ lidas: string[] }>('notificacoes')!.lidas).toEqual([estoque.chave]);

    // O estoque volta ao normal: a notificação some; na próxima leitura marcada, a leitura sai.
    const medId = estoque.chave.split('-').slice(1, -1).join('-');
    const m = repoMedicamentos.obter(medId)!;
    repoMedicamentos.atualizar(m.id, { estoqueMinimo: 0 });
    const outra = (await listarNotificacoes()).itens.find((n) => !n.lida)!;
    await marcarLidas({ chaves: [outra.chave] });
    expect(lerMeta<{ lidas: string[] }>('notificacoes')!.lidas).toEqual([outra.chave]);

    expect((await marcarLidas({ todas: true })).naoLidas).toBe(0);
  });

  it('preferências: grupo desligado some (menos as obrigatórias); grupo inválido é ignorado', async () => {
    expect(await obterPreferencias()).toEqual({ desligados: [] });
    expect(await salvarPreferencias({ desligados: ['agenda', 'x' as never, 'agenda'] })).toEqual({
      desligados: ['agenda'],
    });
    const l = await listarNotificacoes();
    expect(l.itens.every((n) => n.grupo !== 'agenda' || n.obrigatoria)).toBe(true);
    await salvarPreferencias({ desligados: [] });
  });
});

describe('o sino (BL-44.2, BL-44.3)', { timeout: 40_000 }, () => {
  it('número no nome; painel abre e fecha com Esc; abrir uma marca como lida', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/');
    const botao = await sino();
    const n = Number(/(\d+) não lidas/.exec(botao.getAttribute('aria-label')!)![1]);
    expect(n).toBeGreaterThan(0);
    expect(botao).toHaveAttribute('aria-expanded', 'false');

    await user.click(botao);
    const painel = screen.getByRole('region', { name: 'Notificações recentes' });
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    expect(within(painel).getAllByRole('link').length).toBeGreaterThan(1);
    await user.keyboard('{Escape}');
    expect(painel).not.toBeVisible();
    expect(botao).toHaveFocus();

    await user.click(botao);
    const primeiro = within(painel).getAllByRole('listitem')[0]!;
    const link = within(primeiro).getByRole('link');
    expect(link).toHaveAccessibleName(/\(não lida\)/);
    await user.click(link);
    await waitFor(async () =>
      expect((await sino(/^Notificações, /)).getAttribute('aria-label')).toBe(
        n - 1 === 1 ? 'Notificações, 1 não lida' : `Notificações, ${n - 1} não lidas`,
      ),
    );
  });

  it('"Marcar todas como lidas" zera; "Ver todas" abre a página', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/');
    await user.click(await sino());
    const painel = screen.getByRole('region', { name: 'Notificações recentes' });
    await user.click(within(painel).getByRole('button', { name: 'Marcar todas como lidas' }));
    expect(
      await screen.findByRole('button', { name: 'Notificações, nenhuma não lida' }),
    ).toBeInTheDocument();
    await user.click(within(painel).getByRole('link', { name: 'Ver todas' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Notificações' }),
    ).toBeInTheDocument();
  });
});

describe('página /notificacoes (BL-44.2–44.4)', { timeout: 40_000 }, () => {
  it('filtro de não lidas, marcar todas e preferências', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/notificacoes');
    const lista = await screen.findByRole('list', { name: 'Notificações' });
    const total = within(lista).getAllByRole('listitem').length;
    expect(total).toBeGreaterThan(3);

    await user.click(screen.getByRole('button', { name: /^Não lidas \(/ }));
    expect(screen.getByRole('button', { name: /^Não lidas \(/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Marcar todas como lidas' }));
    expect(await screen.findByText('Nenhuma notificação não lida.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Todas' }));

    const preferencias = screen.getByRole('region', { name: 'Quais avisos receber' });
    const agenda = await within(preferencias).findByRole('checkbox', {
      name: 'Receber avisos de agenda bloqueada',
    });
    expect(agenda).toBeChecked();
    await user.click(agenda);
    await user.click(within(preferencias).getByRole('button', { name: 'Salvar preferências' }));
    await act(async () => {});
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Notificações' })).queryByText(
          /em período bloqueado/,
        ),
      ).toBeNull(),
    );
  });
});
