/**
 * Fase 35 (BL-23.2, BL-23.3) — O campo do CID (busca, secundários, erros do serviço no campo
 * certo) e o CID no detalhe da internação, na linha do tempo e no detalhe do atendimento.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoInternacoes } from '../services/colecoes-operacoes';
import { repoPacientes } from '../services/colecoes';
import { escolherCid } from './utils/cid';
import { prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-12-07T10:30:00-03:00');

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);

describe('CID-10 nas telas (BL-23)', { timeout: 40_000 }, () => {
  it('alta: principal e secundários; o erro de sexo aparece no secundário; o detalhe e a linha do tempo mostram o CID', async () => {
    const int = repoInternacoes
      .todos()
      .find(
        (i) => i.status === 'ativa' && repoPacientes.obter(i.pacienteId)!.sexo === 'masculino',
      )!;
    const user = userEvent.setup();
    renderizarComRotas(`/leitos/internacoes/${int.id}`);
    await user.click(await screen.findByRole('button', { name: 'Dar alta' }));
    const d = await screen.findByRole('dialog', { name: /^Dar alta a/ });

    // A busca mostra as marcas do DATASUS.
    const principal = within(d).getByRole('combobox', { name: /^CID principal/ });
    await user.type(principal, 'tetano obstetrico');
    await waitFor(
      () =>
        expect(
          within(d)
            .getAllByRole('option')
            .map((o) => o.textContent),
        ).toEqual(['A34 — Tétano obstétrico (só sexo feminino)']),
      { timeout: 5000 },
    );
    await escolherCid(user, d, 'J18.9');
    expect(principal).toHaveValue('J18.9 — Pneumonia não especificada');

    await user.click(within(d).getByRole('button', { name: 'Adicionar CID secundário' }));
    await escolherCid(user, d, 'A34', /^CID secundário 1/);
    await user.click(within(d).getByRole('button', { name: 'Adicionar CID secundário' }));
    await user.click(within(d).getByRole('button', { name: 'Remover o CID secundário 2' }));
    await user.click(within(d).getByRole('button', { name: 'Registrar alta' }));
    expect(await within(d).findByText('Este CID é só para o sexo feminino.')).toBeInTheDocument();

    await escolherCid(user, d, 'E11.9', /^CID secundário 1/);
    await user.click(within(d).getByRole('button', { name: 'Registrar alta' }));
    expect(await toast(/Alta registrada/)).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getAllByText('J18.9 — Pneumonia não especificada').length).toBeGreaterThan(0),
    );
    expect(screen.getByText('CIDs secundários')).toBeInTheDocument();
    expect(screen.getByText(/^E11\.9 — Diabetes mellitus/)).toBeInTheDocument();
    expect(screen.getByText('CID alterado')).toBeInTheDocument();
    expect(repoInternacoes.obter(int.id)!.diagnostico!.secundarios[0]!.codigo).toBe('E11.9');
  });

  it('editar a internação: o CID vem preenchido e a troca vai para o histórico', async () => {
    const int = repoInternacoes.todos().find((i) => i.status === 'ativa' && !i.diagnostico)!;
    const user = userEvent.setup();
    renderizarComRotas(`/leitos/internacoes/${int.id}/editar`);
    const caixa = await screen.findByRole('combobox', { name: /^CID principal/ });
    expect(caixa).toHaveValue('');
    await escolherCid(user, document.body, 'I10');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await toast('Internação atualizada')).toBeInTheDocument();
    await waitFor(() =>
      expect(repoInternacoes.obter(int.id)!.diagnostico!.principal.codigo).toBe('I10'),
    );
  });
});
