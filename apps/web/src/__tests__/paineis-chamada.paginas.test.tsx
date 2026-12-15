/**
 * Fase 50 (BL-31.1) — Configurações › Painéis de chamada com login (serviços simulados): criar
 * mostra o link uma vez, a lista, revogar com confirmação; o nome curto é recusado na tela.
 */
import type { RespostaSessao } from '@medicore/dominio/contrato/acesso';
import type { DispositivoPainel } from '@medicore/dominio/types/painel-chamada';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderizarComRotas } from './utils/renderizarComRotas';

const m = vi.hoisted(() => {
  let sessao: RespostaSessao | null = null;
  const ouvintes = new Set<() => void>();
  return {
    COM_LOGIN: true,
    sessaoAtual: () => sessao,
    sessaoTerminou: () => false,
    assinarSessao: (f: () => void) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    usarSessao: (s: RespostaSessao | null) => {
      sessao = s;
      ouvintes.forEach((f) => f());
    },
    carregarSessao: vi.fn(async () => sessao),
    opcoesAcesso: vi.fn(async () => ({ demonstracao: false, email: false })),
    sair: vi.fn(),
    listarUsuarios: vi.fn(async () => []),
  };
});
vi.mock('../services/acesso', () => m);

const pc = vi.hoisted(() => {
  const lista: DispositivoPainel[] = [];
  return {
    lista,
    PAINEL_COM_TOKEN: true,
    listarPaineis: vi.fn(async () => [...lista]),
    criarPainel: vi.fn(async (nome: string) => {
      const painel = {
        id: `p${lista.length + 1}`,
        nome,
        criadoEm: '2026-11-16T12:00:00.000Z',
        criadoPor: 'Rita Souza',
      };
      lista.push(painel);
      return { painel, token: 'token-secreto-de-teste-0123456789' };
    }),
    revogarPainel: vi.fn(async (id: string) => {
      const p = lista.find((x) => x.id === id)!;
      p.revogadoEm = '2026-11-16T12:05:00.000Z';
      return p;
    }),
  };
});
vi.mock('../services/painel-chamada', () => pc);

beforeEach(() => {
  pc.lista.length = 0;
  m.usarSessao({
    etapa: 'ativa',
    csrf: 'c',
    expiraEm: '2026-11-16T12:30:00.000Z',
    usuario: {
      id: 'u1',
      nome: 'Rita Souza',
      email: 'rita@h.com',
      perfis: ['administrador'],
      demonstracao: false,
    },
  });
});

it('cria (o link aparece uma vez), lista e revoga', async () => {
  const user = userEvent.setup();
  renderizarComRotas('/configuracoes?aba=paineis');
  expect(await screen.findByRole('heading', { name: 'Painéis de chamada' })).toBeVisible();
  expect(await screen.findByText('Nenhum painel ainda.')).toBeVisible();

  await user.type(screen.getByLabelText(/Nome do painel/), 'TV');
  await user.click(screen.getByRole('button', { name: 'Criar painel' }));
  expect(screen.getByLabelText(/Nome do painel/)).toHaveAccessibleDescription(
    /Informe o nome do painel/,
  );
  expect(pc.criarPainel).not.toHaveBeenCalled();

  await user.clear(screen.getByLabelText(/Nome do painel/));
  await user.type(screen.getByLabelText(/Nome do painel/), 'TV da recepção');
  await user.click(screen.getByRole('button', { name: 'Criar painel' }));
  const link = await screen.findByRole('region', { name: 'Link do painel' });
  expect(link).toHaveTextContent(/\/painel-chamada#token-secreto-de-teste-0123456789/);
  const tabela = await screen.findByRole('table', { name: 'Painéis de chamada' });
  expect(await within(tabela).findByText('TV da recepção')).toBeVisible();
  expect(within(tabela).getByText('Ainda não')).toBeVisible();

  await user.click(within(tabela).getByRole('button', { name: 'Revogar' }));
  const d = await screen.findByRole('alertdialog', { name: 'Revogar o painel "TV da recepção"?' });
  await user.click(within(d).getByRole('button', { name: 'Revogar' }));
  await waitFor(() => expect(pc.revogarPainel).toHaveBeenCalledWith('p1'));
  expect(await within(tabela).findByText('Revogado')).toBeVisible();
});
