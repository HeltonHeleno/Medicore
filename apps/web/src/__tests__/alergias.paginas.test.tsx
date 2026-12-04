/**
 * Fase 33 (BL-18) — Telas: cartão de alergias (registrar, inativar, sem alergias), revisão do
 * texto antigo, a lista a revisar, a triagem e o segundo profissional na dispensação.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoPacientes } from '../services/colecoes';
import { repoDispensacoes } from '../services/colecoes-operacoes';
import { registrarAlergia } from '../services/alergias';
import { pacienteLivre, prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-11-10T10:30:00-03:00');

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);
const cartao = () => screen.getByRole('region', { name: 'Alergias do paciente' });
const ALERGICO = 'pac-g-004';

describe('Cartão de alergias (BL-18.1–18.3)', { timeout: 30_000 }, () => {
  it('não informadas → "sem alergias" → registrar pelo catálogo → inativar', async () => {
    const p = pacienteLivre();
    const user = userEvent.setup();
    renderizarComRotas(`/pacientes/${p.id}`);
    await screen.findByRole('heading', { name: p.nome });
    expect(within(cartao()).getByText(/Nenhuma alergia registrada/)).toBeInTheDocument();
    await user.click(
      within(cartao()).getByRole('button', { name: 'Registrar "sem alergias conhecidas"' }),
    );
    expect(await toast('Registrado: sem alergias conhecidas.')).toBeInTheDocument();
    expect(
      await within(cartao()).findByText(/Sem alergias conhecidas — registrado em/),
    ).toBeInTheDocument();

    await user.click(within(cartao()).getByRole('button', { name: 'Registrar alergia' }));
    const d = await screen.findByRole('dialog', { name: 'Registrar alergia' });
    await user.type(within(d).getByRole('combobox', { name: /^Substância/ }), 'amox');
    await user.click(await within(d).findByRole('option', { name: 'Amoxicilina' }));
    expect(within(d).getByRole('combobox', { name: /^Tipo/ })).toHaveValue('medicamento');
    await user.selectOptions(within(d).getByRole('combobox', { name: /^Gravidade/ }), 'grave');
    await user.type(within(d).getByRole('textbox', { name: /^Reação/ }), 'Urticária');
    await user.click(within(d).getByRole('button', { name: 'Registrar alergia' }));
    expect(await toast('Alergia a Amoxicilina registrada.')).toBeInTheDocument();
    expect(await within(cartao()).findByText('Amoxicilina')).toBeInTheDocument();
    expect(repoPacientes.obter(p.id)!.semAlergiasConhecidas).toBeUndefined();

    await user.click(within(cartao()).getByRole('button', { name: 'Inativar: Amoxicilina' }));
    const i = await screen.findByRole('dialog', { name: 'Inativar a alergia a Amoxicilina?' });
    await user.type(
      within(i).getByRole('textbox', { name: /^Motivo/ }),
      'Teste de provocação negativo',
    );
    await user.click(within(i).getByRole('button', { name: 'Inativar' }));
    expect(await toast('Alergia a Amoxicilina inativada.')).toBeInTheDocument();
    expect(await within(cartao()).findByText(/Histórico \(1 inativa\)/)).toBeInTheDocument();
  });

  it('substância fora do catálogo: "não codificada"', async () => {
    const p = pacienteLivre();
    const user = userEvent.setup();
    renderizarComRotas(`/pacientes/${p.id}`);
    await screen.findByRole('heading', { name: p.nome });
    await user.click(within(cartao()).getByRole('button', { name: 'Registrar alergia' }));
    const d = await screen.findByRole('dialog', { name: 'Registrar alergia' });
    await user.type(within(d).getByRole('combobox', { name: /^Substância/ }), 'Kiwi');
    await user.click(
      await within(d).findByRole('option', { name: 'Usar "Kiwi" (não codificada)' }),
    );
    expect(within(d).getByText(/Fora do catálogo/)).toBeInTheDocument();
    await user.click(within(d).getByRole('button', { name: 'Registrar alergia' }));
    // Tipo e gravidade são obrigatórios.
    expect(await within(d).findAllByText('Selecione uma opção')).toHaveLength(2);
    await user.selectOptions(within(d).getByRole('combobox', { name: /^Tipo/ }), 'alimento');
    await user.selectOptions(within(d).getByRole('combobox', { name: /^Gravidade/ }), 'leve');
    await user.click(within(d).getByRole('button', { name: 'Registrar alergia' }));
    expect(await toast('Alergia a Kiwi registrada.')).toBeInTheDocument();
    expect(repoPacientes.obter(p.id)!.alergiasLista![0]!.substancia).toEqual({ nome: 'Kiwi' });
  });
});

describe('Revisar o texto antigo (BL-18.4)', { timeout: 30_000 }, () => {
  it('a lista leva ao detalhe; a revisão sugere pelo texto e grava', async () => {
    const user = userEvent.setup();
    const { router } = renderizarComRotas('/pacientes/alergias-a-revisar');
    expect(
      await screen.findByRole('heading', { name: 'Pacientes com alergias a revisar' }),
    ).toBeInTheDocument();
    const ana = repoPacientes.obter('pac-ana-silva')!;
    await user.click((await screen.findAllByRole('link', { name: `Revisar: ${ana.nome}` }))[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/pacientes/${ana.id}`));
    expect(await screen.findByText('Alergia não revisada')).toBeInTheDocument();
    await user.click(within(cartao()).getByRole('button', { name: 'Revisar' }));
    const d = await screen.findByRole('dialog', { name: 'Revisar as alergias do texto antigo' });
    const grupos = within(d).getAllByRole('group');
    expect(grupos[0]).toHaveAccessibleName('Do texto: "Penicilina"');
    expect(within(grupos[0]!).getByRole('combobox', { name: /^Substância/ })).toHaveValue(
      'Penicilinas',
    );
    expect(grupos[1]).toHaveAccessibleName('Do texto: "látex"');
    await user.selectOptions(
      within(grupos[0]!).getByRole('combobox', { name: /^Gravidade/ }),
      'anafilaxia',
    );
    await user.click(within(d).getByRole('button', { name: 'Confirmar revisão' }));
    // O látex ficou sem gravidade: o erro aparece na linha dele.
    expect(await within(grupos[1]!).findByText('Selecione uma opção')).toBeInTheDocument();
    await user.click(within(grupos[1]!).getByRole('checkbox', { name: 'Incluir' }));
    await user.click(within(d).getByRole('button', { name: 'Confirmar revisão' }));
    expect(await toast('Alergias revisadas.')).toBeInTheDocument();
    const depois = repoPacientes.obter(ana.id)!;
    expect(depois.alergiasLista?.map((a) => [a.substancia.codigo, a.gravidade])).toEqual([
      ['classe:penicilinas', 'anafilaxia'],
    ]);
    expect(depois.alergiasRevisadas).toBeDefined();
    await waitFor(() => expect(screen.queryByText('Alergia não revisada')).toBeNull());
  });
});

describe('Triagem e farmácia', { timeout: 30_000 }, () => {
  it('dispensação: anafilaxia pede o segundo profissional', async () => {
    const p = repoPacientes.obter(ALERGICO)!;
    await registrarAlergia(
      p.id,
      {
        substancia: { codigo: 'classe:penicilinas', nome: 'Penicilinas' },
        tipo: 'medicamento',
        gravidade: 'anafilaxia',
        origem: 'confirmada',
      },
      p.versao,
    );
    const user = userEvent.setup();
    renderizarComRotas(`/farmacia/dispensar?pacienteId=${ALERGICO}`);
    expect(await screen.findByText(/Alergias: Penicilinas/)).toBeInTheDocument();
    await user.selectOptions(
      await screen.findByRole('combobox', { name: /^Medicamento/ }),
      'med-amoxicilina-500',
    );
    await user.type(screen.getByRole('spinbutton'), '14');
    expect(
      await screen.findByText('Alergia registrada a Penicilinas (anafilaxia).'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Ciente/ }));
    await user.type(
      screen.getByRole('textbox', { name: /Justificativa/ }),
      'Dessensibilização prescrita',
    );
    await user.click(screen.getByRole('button', { name: 'Revisar dispensação' }));
    expect(await screen.findAllByText(/informe o segundo profissional/)).not.toHaveLength(0);
    await user.type(
      screen.getByRole('textbox', { name: /Segundo profissional/ }),
      'Enf. Carla Souza',
    );
    await user.click(screen.getByRole('button', { name: 'Revisar dispensação' }));
    const d = await screen.findByRole('dialog', { name: 'Confirmar dispensação' });
    await user.click(within(d).getByRole('button', { name: 'Dispensar' }));
    expect(await toast(/Dispensação registrada/)).toBeInTheDocument();
    const x = repoDispensacoes
      .todos()
      .filter((y) => y.pacienteId === ALERGICO)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0]!;
    expect(x.alertasConfirmados[0]).toMatchObject({ segundoProfissional: 'Enf. Carla Souza' });
  });
});

describe('AlertaAlergias — três situações (R-AL2 × R-F15)', () => {
  it('com alergias, sem alergias conhecidas e não informadas', async () => {
    const { render } = await import('@testing-library/react');
    const { AlertaAlergias } = await import('../components/pacientes/AlertaAlergias');
    const { rerender } = render(
      <AlertaAlergias alergias="Látex" semAlergias mostrarNaoInformadas />,
    );
    expect(screen.getByRole('region', { name: 'Alergias' })).toHaveTextContent('Látex');
    rerender(<AlertaAlergias semAlergias mostrarNaoInformadas />);
    expect(screen.getByText('Sem alergias conhecidas (registrado)')).toBeInTheDocument();
    expect(screen.queryByText(/não informadas/)).toBeNull();
    rerender(<AlertaAlergias mostrarNaoInformadas acao={<button>Registrar</button>} />);
    expect(screen.getByText(/Alergias não informadas/)).toBeInTheDocument();
    rerender(<AlertaAlergias acao={<button>Registrar</button>} />);
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeInTheDocument();
    rerender(<AlertaAlergias />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
