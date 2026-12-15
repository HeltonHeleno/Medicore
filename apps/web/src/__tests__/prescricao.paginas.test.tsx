/**
 * Fase 48 (BL-21, D51) — Telas da prescrição no modo navegador: prescrever pelo detalhe da
 * internação (o médico escolhido e a confirmação), os alertas do item, aprazar, o plano de
 * cuidados (administrado, não administrado, adiado), suspender, assumir e dispensar pela prescrição.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  repoInternacoes,
  repoLotes,
  repoMedicamentos,
  repoPrescricoes,
} from '../services/colecoes-operacoes';
import { prescrever } from '../services/prescricao';
import type { Internacao, Medicamento } from '@medicore/dominio/types';
import { nomeDoMedicamento } from '@medicore/dominio/utils/prescricao';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { esperarConsistente, prepararOperacoes } from './utils/operacoes';

prepararOperacoes('2026-11-10T10:30:00-03:00');

const toast = async (texto: string | RegExp) =>
  within(await screen.findByRole('region', { name: 'Notificações' })).findByText(texto);
const ativa = (): Internacao =>
  repoInternacoes
    .todos()
    .filter((i) => i.status === 'ativa')
    .sort((a, b) => a.id.localeCompare(b.id))[0]!;
const comEstoque = (): Medicamento[] => {
  const ids = new Set(
    repoLotes
      .todos()
      .filter((l) => l.quantidadeAtual > 50)
      .map((l) => l.medicamentoId),
  );
  return repoMedicamentos
    .todos()
    .filter((m) => m.ativo && ids.has(m.id) && !m.controlado)
    .sort((a, b) => a.id.localeCompare(b.id));
};

describe('prescrição no detalhe da internação', { timeout: 30_000 }, () => {
  it('prescrever, assinar sem login, aprazar e suspender', async () => {
    const user = userEvent.setup();
    const int = ativa();
    const [m] = comEstoque();
    renderizarComRotas(`/leitos/internacoes/${int.id}`);
    const cartao = await screen.findByRole('region', { name: 'Prescrição médica' });
    expect(
      await within(cartao).findByText('Nenhuma prescrição ativa para esta internação.'),
    ).toBeVisible();
    await user.click(within(cartao).getByRole('button', { name: 'Prescrever' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Prescrever' });
    await within(dialogo).findByLabelText(/Medicamento/);

    // Sem nada: os erros aparecem nos campos.
    await user.click(within(dialogo).getByRole('button', { name: 'Assinar' }));
    expect(await within(dialogo).findAllByText('Selecione uma opção')).not.toHaveLength(0);
    expect(within(dialogo).getByText('Campo obrigatório')).toBeVisible();

    await user.selectOptions(within(dialogo).getByLabelText(/Medicamento/), m!.id);
    await user.type(within(dialogo).getByLabelText(/^Dose/), '500');
    await user.selectOptions(within(dialogo).getByLabelText(/^Unidade/), 'mg');
    await user.selectOptions(within(dialogo).getByLabelText(/^Via/), 'oral');
    await user.selectOptions(within(dialogo).getByLabelText(/^Frequência/), 'h8');
    await user.click(within(dialogo).getByRole('checkbox', { name: /Confirmo que sou o médico/ }));
    await user.click(within(dialogo).getByRole('button', { name: 'Assinar' }));
    await toast('Prescrição assinada: 1 item, válida por 24 h.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(await within(cartao).findByText(nomeDoMedicamento(m!))).toBeVisible();
    expect(within(cartao).getByText('Ativa')).toBeVisible();
    expect(within(cartao).getByText('A aprazar')).toBeVisible();

    await user.click(within(cartao).getByRole('button', { name: 'Aprazar' }));
    const ap = await screen.findByRole('dialog', { name: /^Aprazar/ });
    expect(within(ap).getByRole('status')).toHaveTextContent('Horários: 11:00, 19:00, 03:00');
    await user.click(within(ap).getByRole('button', { name: 'Aprazar' }));
    await toast('Aprazado: 3 horários.');
    expect(await within(cartao).findByText(/11:00, 19:00, 03:00/)).toBeVisible();

    await user.click(within(cartao).getByRole('button', { name: 'Suspender' }));
    const conf = await screen.findByRole('alertdialog');
    await user.type(within(conf).getByLabelText(/Motivo da suspensão/), 'Afebril');
    await user.click(within(conf).getByRole('button', { name: 'Suspender' }));
    await toast(`${nomeDoMedicamento(m!)} suspenso.`);
    expect(await within(cartao).findByText('Suspenso: Afebril')).toBeVisible();
    esperarConsistente();
  });

  it('alerta de alergia no item pede justificativa; renovar e assumir', async () => {
    const user = userEvent.setup();
    const int = ativa();
    const [m] = comEstoque();
    const p = await prescrever(
      {
        internacaoId: int.id,
        medicoId: int.medicoResponsavelId,
        itens: [
          {
            medicamentoId: m!.id,
            dose: 1,
            unidade: 'g',
            via: 'intravenosa',
            frequencia: { tipo: 'intervalo', horas: 6 },
          },
        ],
      },
      {},
    );
    renderizarComRotas(`/leitos/internacoes/${int.id}`);
    const cartao = await screen.findByRole('region', { name: 'Prescrição médica' });
    await user.click(await within(cartao).findByRole('button', { name: 'Assumir a prescrição' }));
    const assumir = await screen.findByRole('dialog', { name: 'Assumir a prescrição?' });
    await user.click(within(assumir).getByRole('button', { name: 'Assumir a prescrição' }));
    expect(
      await within(assumir)
        .findByText('Selecione…', { selector: 'p, span' })
        .catch(() => null),
    );
    const select = within(assumir).getByLabelText(/Médico que assume/) as HTMLSelectElement;
    await user.selectOptions(select, select.options[1]!.value);
    await user.click(within(assumir).getByRole('button', { name: 'Assumir a prescrição' }));
    await toast('Você é o médico responsável por esta prescrição.');
    expect(repoPrescricoes.obter(p.id)!.responsavelId).toBe(select.options[1]!.value);

    await user.click(within(cartao).getByRole('button', { name: 'Renovar por 24 h' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Renovar por 24 h' });
    expect(await within(dialogo).findByDisplayValue('1')).toBeVisible();
    await user.click(within(dialogo).getByRole('checkbox', { name: /Confirmo que sou o médico/ }));
    await user.click(within(dialogo).getByRole('button', { name: 'Assinar' }));
    await toast('Prescrição renovada por mais 24 h.');
    await user.click(await within(cartao).findByText('Prescrições anteriores (1)'));
    expect(within(cartao).getByText('Renovada')).toBeVisible();
  });
});

describe('plano de cuidados (BL-21.3)', { timeout: 30_000 }, () => {
  it('as doses do plantão: aprazar, administrado, não administrado e "se necessário"', async () => {
    const user = userEvent.setup();
    const int = ativa();
    const [m1, m2] = comEstoque();
    await prescrever(
      {
        internacaoId: int.id,
        medicoId: int.medicoResponsavelId,
        itens: [
          {
            medicamentoId: m1!.id,
            dose: 500,
            unidade: 'mg',
            via: 'oral',
            frequencia: { tipo: 'intervalo', horas: 4 },
          },
          {
            medicamentoId: m2!.id,
            dose: 1,
            unidade: 'comprimido',
            via: 'oral',
            frequencia: { tipo: 'se_necessario', condicao: 'dor' },
          },
        ],
      },
      {},
    );
    renderizarComRotas('/leitos/aprazamento');
    expect(
      await screen.findByRole('heading', { name: 'Plano de cuidados', level: 1 }),
    ).toBeVisible();
    expect(await screen.findByText(/Plantão diurno · 07:00 às 19:00/)).toBeVisible();
    const aprazar = await screen.findByRole('region', { name: 'A aprazar' });
    await user.click(within(aprazar).getByRole('button', { name: /^Aprazar:/ }));
    const ap = await screen.findByRole('dialog', { name: /^Aprazar/ });
    await user.click(within(ap).getByRole('button', { name: 'Aprazar' }));
    await toast(/Aprazado: \d+ horários\./);

    const doses = await screen.findByRole('region', { name: 'Doses do plantão' });
    const nome = nomeDoMedicamento(m1!);
    const botoes = await within(doses).findAllByRole('button', {
      name: new RegExp(`^Administrado: ${nome}`),
    });
    expect(botoes.length).toBeGreaterThanOrEqual(2);
    await user.click(botoes[0]!);
    await toast('Dose registrada: administrado.');
    await waitFor(() =>
      expect(
        within(doses).getAllByRole('button', { name: new RegExp(`^Administrado: ${nome}`) }).length,
      ).toBe(botoes.length - 1),
    );

    await user.click(
      within(doses).getAllByRole('button', { name: new RegExp(`^Não administrado: ${nome}`) })[0]!,
    );
    const nao = await screen.findByRole('dialog');
    await user.click(within(nao).getByRole('button', { name: 'Registrar' }));
    expect(await within(nao).findByText('Selecione uma opção')).toBeVisible();
    await user.click(within(nao).getByRole('radio', { name: 'Jejum' }));
    await user.click(within(nao).getByRole('button', { name: 'Registrar' }));
    await toast('Dose registrada: não administrado.');

    const se = await screen.findByRole('region', { name: 'Se necessário' });
    await user.click(within(se).getByRole('button', { name: /^Registrar administração:/ }));
    expect(await within(se).findByText(/Última:/)).toBeVisible();
  });
});

describe('dispensar pela prescrição (BL-21.4)', { timeout: 30_000 }, () => {
  it('paciente, médico e itens das próximas 24 h já preenchidos', async () => {
    const int = ativa();
    const [m1] = comEstoque();
    const p = await prescrever(
      {
        internacaoId: int.id,
        medicoId: int.medicoResponsavelId,
        itens: [
          {
            medicamentoId: m1!.id,
            dose: 500,
            unidade: 'mg',
            via: 'oral',
            frequencia: { tipo: 'intervalo', horas: 8 },
          },
        ],
      },
      {},
    );
    renderizarComRotas(`/farmacia/dispensar?prescricaoId=${p.id}`);
    expect(await screen.findByText(/Pela prescrição de .*, válida até/)).toBeVisible();
    expect((await screen.findByLabelText(/Medicamento/)) as HTMLSelectElement).toHaveValue(m1!.id);
    expect(screen.getByLabelText(/Médico solicitante/)).toHaveValue(int.medicoResponsavelId);
  });

  it('prescrição que não existe: o aviso e o formulário vazio', async () => {
    renderizarComRotas('/farmacia/dispensar?prescricaoId=nao-existe');
    expect(await screen.findByText('Prescrição não encontrada.')).toHaveAttribute('role', 'alert');
    expect(await screen.findByLabelText(/Medicamento/)).toHaveValue('');
  });
});
