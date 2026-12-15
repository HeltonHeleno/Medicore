/**
 * Fase 48 (D51) — Com login: a assinatura pede a senha (e o código do autenticador, se houver); a
 * senha errada aparece no campo; o Médico assume com o próprio cadastro; a Enfermagem não vê
 * "Prescrever". Os serviços de acesso e de prescrição são simulados; o resto é o modo navegador.
 */
import type { RespostaSessao } from '@medicore/dominio/contrato/acesso';
import { ErroConflito } from '@medicore/dominio/erros';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoInternacoes, repoLotes, repoMedicamentos } from '../services/colecoes-operacoes';
import type { Internacao } from '@medicore/dominio/types';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararOperacoes } from './utils/operacoes';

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
    urlDaFoto: () => undefined,
  };
});
vi.mock('../services/acesso', () => m);

const assinaturas = vi.hoisted(() => [] as unknown[]);
vi.mock('../services/prescricao', async (original) => {
  const real = await original<typeof import('../services/prescricao')>();
  return {
    ...real,
    ASSINATURA_COM_SENHA: true,
    prescrever: vi.fn(async (entrada: never, assinatura: { senha?: string }) => {
      assinaturas.push(assinatura);
      if (assinatura.senha !== 'senha certa') {
        throw new ErroConflito('assinatura_invalida', 'Senha incorreta.', { campo: 'senha' });
      }
      return real.prescrever(
        { ...(entrada as object), medicoId: 'med-helena-duarte' } as never,
        assinatura,
      );
    }),
  };
});

prepararOperacoes('2026-11-10T10:30:00-03:00');

const sessao = (perfis: string[]): RespostaSessao => ({
  etapa: 'ativa',
  csrf: 'c',
  expiraEm: '2026-11-10T14:00:00.000Z',
  usuario: {
    id: 'u1',
    nome: 'Dra. Helena Duarte',
    email: 'helena@h.com',
    perfis: perfis as never,
    demonstracao: false,
    medicoId: 'med-helena-duarte',
  },
});

const ativa = (): Internacao =>
  repoInternacoes
    .todos()
    .filter((i) => i.status === 'ativa')
    .sort((a, b) => a.id.localeCompare(b.id))[0]!;

it('Médico: a senha errada aparece no campo; a certa assina', { timeout: 30_000 }, async () => {
  m.usarSessao(sessao(['medico']));
  const user = userEvent.setup();
  const int = ativa();
  const ids = new Set(repoLotes.todos().map((l) => l.medicamentoId));
  const med = repoMedicamentos.todos().find((x) => x.ativo && ids.has(x.id) && !x.controlado)!;
  renderizarComRotas(`/leitos/internacoes/${int.id}`);
  const cartao = await screen.findByRole('region', { name: 'Prescrição médica' });
  await user.click(await within(cartao).findByRole('button', { name: 'Prescrever' }));
  const d = await screen.findByRole('dialog', { name: 'Prescrever' });
  await user.selectOptions(await within(d).findByLabelText(/Medicamento/), med.id);
  await user.type(within(d).getByLabelText(/^Dose/), '1');
  await user.selectOptions(within(d).getByLabelText(/^Unidade/), 'g');
  await user.selectOptions(within(d).getByLabelText(/^Via/), 'oral');
  await user.selectOptions(within(d).getByLabelText(/^Frequência/), 'unica');
  expect(within(d).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(within(d).getByText('Assinando como Dra. Helena Duarte.')).toBeVisible();
  // Sem a senha: o campo pede.
  await user.click(within(d).getByRole('button', { name: 'Assinar' }));
  expect(await within(d).findByText('Campo obrigatório')).toBeVisible();
  await user.type(within(d).getByLabelText(/Sua senha/), 'errada');
  await user.type(within(d).getByLabelText(/Código do aplicativo/), ' 123456 ');
  await user.click(within(d).getByRole('button', { name: 'Assinar' }));
  expect(await within(d).findByText('Senha incorreta.')).toBeVisible();
  expect(assinaturas.at(-1)).toEqual({ senha: 'errada', codigo: '123456' });
  await user.clear(within(d).getByLabelText(/Sua senha/));
  await user.clear(within(d).getByLabelText(/Código do aplicativo/));
  await user.type(within(d).getByLabelText(/Sua senha/), 'senha certa');
  await user.click(within(d).getByRole('button', { name: 'Assinar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(assinaturas.at(-1)).toEqual({ senha: 'senha certa' });
  // O responsável já é o próprio médico: "Assumir" não aparece.
  expect(await within(cartao).findByText(/Médico do plantão/)).toBeVisible();
  expect(within(cartao).queryByRole('button', { name: 'Assumir a prescrição' })).toBeNull();
});

it('Enfermagem: não prescreve; vê o plano de cuidados', async () => {
  m.usarSessao(sessao(['enfermagem']));
  renderizarComRotas(`/leitos/internacoes/${ativa().id}`);
  const cartao = await screen.findByRole('region', { name: 'Prescrição médica' });
  expect(
    await within(cartao).findByText('Nenhuma prescrição ativa para esta internação.'),
  ).toBeVisible();
  expect(within(cartao).queryByRole('button', { name: 'Prescrever' })).toBeNull();
});
