/**
 * Fase 31 (BL-10.2–10.4) — Telas: "Bloquear agenda" no detalhe do médico, o aviso e o selo na
 * agenda, a página dos bloqueios (consultas a reagendar, encurtar e desfazer).
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bloquearAgenda } from '../services/bloqueios';
import { repoBloqueios } from '../services/colecoes';
import { agendarConsulta } from '../services/consultas';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

prepararServicos('2026-11-09T08:00:00-03:00'); // segunda-feira

const PAULO = 'med-paulo-mendes';
const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);

const agendarNaSemanaDe23 = () =>
  agendarConsulta({
    pacienteId: 'pac-ana-silva',
    medicoId: PAULO,
    data: '2026-11-24',
    hora: '09:00',
    duracaoMin: 30,
    tipo: 'retorno',
  });

describe('Bloquear agenda (BL-10.2)', () => {
  it('do detalhe do médico: prévia das consultas atingidas, grava e lista no card', async () => {
    const user = userEvent.setup();
    await agendarNaSemanaDe23();
    renderizarComRotas(`/medicos/${PAULO}`);
    const card = await screen.findByRole('region', { name: 'Bloqueios da agenda' });
    expect(
      await within(card).findByText('Nenhum bloqueio vigente para este médico.'),
    ).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Bloquear agenda' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Bloquear agenda' });
    // O médico é fixo: sem o campo de escolha.
    expect(within(dialogo).queryByRole('combobox', { name: /^Médico/ })).not.toBeInTheDocument();
    fireEvent.change(within(dialogo).getByLabelText(/^De/), { target: { value: '2026-11-23' } });
    fireEvent.change(within(dialogo).getByLabelText(/^Até(?! as)/), {
      target: { value: '2026-11-27' },
    });
    expect(
      await within(dialogo).findByText(
        /^1 consulta agendada cai neste período\. Ela não será cancelada/,
      ),
    ).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Bloquear' }));

    expect(await toast('Agenda bloqueada. 1 consulta a reagendar.')).toBeInTheDocument();
    expect(await within(card).findByText('23/11/2026 a 27/11/2026')).toBeInTheDocument();
    expect(within(card).getByText('Férias · 1 consulta em período bloqueado')).toBeInTheDocument();
  });

  it('erros no lugar do campo: fim antes do início e bloqueio que já terminou (E-01)', async () => {
    const user = userEvent.setup();
    renderizarComRotas(`/medicos/${PAULO}`);
    const card = await screen.findByRole('region', { name: 'Bloqueios da agenda' });
    await user.click(within(card).getByRole('button', { name: 'Bloquear agenda' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Bloquear agenda' });
    fireEvent.change(within(dialogo).getByLabelText(/^De/), { target: { value: '2026-11-20' } });
    fireEvent.change(within(dialogo).getByLabelText(/^Até(?! as)/), {
      target: { value: '2026-11-19' },
    });
    await user.click(within(dialogo).getByRole('button', { name: 'Bloquear' }));
    expect(await within(dialogo).findByLabelText(/^Até(?! as)/)).toHaveAccessibleDescription(
      /O fim do bloqueio deve ser depois do início/,
    );

    fireEvent.change(within(dialogo).getByLabelText(/^De/), { target: { value: '2026-11-02' } });
    fireEvent.change(within(dialogo).getByLabelText(/^Até(?! as)/), {
      target: { value: '2026-11-06' },
    });
    await user.click(within(dialogo).getByRole('button', { name: 'Bloquear' }));
    await waitFor(() =>
      expect(within(dialogo).getByLabelText(/^Até(?! as)/)).toHaveAccessibleDescription(
        /O bloqueio precisa terminar depois de agora/,
      ),
    );
    expect(repoBloqueios.todos()).toEqual([]);
  });
});

describe('Agenda e consultas a reagendar (BL-10.3)', () => {
  it('a agenda avisa e marca a consulta; a página lista para reagendar ou cancelar', async () => {
    const user = userEvent.setup();
    const c = await agendarNaSemanaDe23();
    await bloquearAgenda({
      medicoId: PAULO,
      de: '2026-11-23',
      ate: '2026-11-27',
      motivo: 'congresso',
    });

    renderizarComRotas('/consultas?data=2026-11-24');
    expect(await screen.findByText('1 consulta em período bloqueado')).toBeInTheDocument();
    expect(await screen.findByText('Em bloqueio: reagendar')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Ver e reagendar' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bloqueios da agenda' }),
    ).toBeInTheDocument();
    const aReagendar = await screen.findByRole('table', { name: 'Consultas a reagendar' });
    expect(await within(aReagendar).findByText('Ana Paula Silva')).toBeInTheDocument();
    const vigentes = await screen.findByRole('table', { name: 'Bloqueios vigentes' });
    expect(within(vigentes).getByText('Congresso')).toBeInTheDocument();

    // Cancelar a consulta com o motivo sugerido "Agenda bloqueada".
    await user.click(
      within(aReagendar).getByRole('button', { name: /Mais ações para Ana Paula Silva/ }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Cancelar consulta' }));
    const dialogo = await screen.findByRole('alertdialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Agenda bloqueada' }));
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar consulta' }));
    expect(await screen.findByText('Nenhuma consulta a reagendar.')).toBeInTheDocument();
    expect(c.id).toBeTruthy();
  });
});

describe('Encurtar e desfazer (BL-10.4)', () => {
  it('encurtar tira a consulta da lista; desfazer pede confirmação e guarda o motivo', async () => {
    const user = userEvent.setup();
    await agendarNaSemanaDe23();
    await bloquearAgenda({
      medicoId: PAULO,
      de: '2026-11-23',
      ate: '2026-11-27',
      motivo: 'ferias',
    });
    renderizarComRotas('/consultas/bloqueios');
    const vigentes = await screen.findByRole('table', { name: 'Bloqueios vigentes' });
    const menu = await within(vigentes).findByRole('button', {
      name: /Mais ações para Dr\. Paulo Mendes/,
    });

    await user.click(menu);
    await user.click(screen.getByRole('menuitem', { name: 'Encurtar ou corrigir' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Encurtar ou corrigir o bloqueio' });
    expect(within(dialogo).getByLabelText(/^Até(?! as)/)).toHaveValue('27/11/2026');
    fireEvent.change(within(dialogo).getByLabelText(/^Até(?! as)/), {
      target: { value: '2026-11-23' },
    });
    expect(
      await within(dialogo).findByText('Nenhuma consulta agendada cai neste período.'),
    ).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(await toast('Bloqueio alterado.')).toBeInTheDocument();
    expect(await screen.findByText('Nenhuma consulta a reagendar.')).toBeInTheDocument();

    await user.click(
      within(vigentes).getByRole('button', { name: /Mais ações para Dr\. Paulo Mendes/ }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Desfazer' }));
    const confirmar = await screen.findByRole('alertdialog', { name: 'Desfazer o bloqueio?' });
    await user.type(within(confirmar).getByRole('textbox'), 'Férias adiadas');
    await user.click(within(confirmar).getByRole('button', { name: 'Desfazer bloqueio' }));
    expect(await toast('Bloqueio desfeito.')).toBeInTheDocument();
    expect(await screen.findByText('Nenhum bloqueio vigente.')).toBeInTheDocument();
  });
});
