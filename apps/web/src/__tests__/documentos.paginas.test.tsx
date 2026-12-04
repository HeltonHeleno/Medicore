/**
 * Fase 32 (BL-13) — Telas: documento no formulário, selos, identificar, recém-nascido,
 * duplicados e a página de união.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { repoPacientes } from '../services/colecoes';
import { repoAtendimentos } from '../services/colecoes-operacoes';
import { cadastrarNaoIdentificado, registrarChegada } from '../services/emergencia';
import { registrarAlergia } from '../services/alergias';
import { atualizarPaciente, criarPaciente } from '../services/pacientes';
import { agoraIso, pacienteLivre, prepararOperacoes } from './utils/operacoes';
import { renderizarComRotas } from './utils/renderizarComRotas';

prepararOperacoes('2026-11-10T10:30:00-03:00');

const caixa = (nome: string | RegExp) => screen.getByRole('textbox', { name: nome });
const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);

async function naoIdentificado() {
  const a = await registrarChegada({
    modoChegada: 'samu',
    queixa: 'Queda',
    chegadaEm: agoraIso(),
    provisorio: { descricao: 'Homem, camisa azul', sexo: 'masculino', idadeAproximada: 40 },
  });
  return cadastrarNaoIdentificado(a.id, a.versao);
}

describe('Formulário — documento principal (BL-13.1)', () => {
  it('cadastra com CNS: o campo troca, o dígito é conferido e a lista mostra o rótulo', async () => {
    const user = userEvent.setup();
    const { router } = renderizarComRotas('/pacientes/novo');
    await user.type(await screen.findByRole('textbox', { name: /^Nome completo/ }), 'John Smith');
    await user.selectOptions(screen.getByRole('combobox', { name: /^Documento principal/ }), 'cns');
    expect(screen.queryByRole('textbox', { name: /^CPF/ })).not.toBeInTheDocument();
    await user.type(caixa(/^Número do CNS/), '123456789012349');
    await user.tab();
    expect(await screen.findByText('Informe um CNS válido (15 dígitos)')).toBeInTheDocument();
    await user.clear(caixa(/^Número do CNS/));
    await user.type(caixa(/^Número do CNS/), '123 4567 8901 2348');
    fireEvent.change(screen.getByLabelText(/^Data de nascimento/), {
      target: { value: '1980-02-01' },
    });
    await user.selectOptions(screen.getByRole('combobox', { name: /^Sexo/ }), 'masculino');
    await user.type(caixa(/^Telefone\s*\(/), '11987654321');
    await user.click(screen.getByRole('checkbox', { name: /autoriza o uso dos dados/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    const p = await waitFor(() => {
      const achado = repoPacientes.todos().find((x) => x.nome === 'John Smith');
      expect(achado).toBeDefined();
      return achado!;
    });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/pacientes/${p.id}`));
    expect(p.documento).toEqual({ tipo: 'cns', numero: '123456789012348' });
    expect(await screen.findByText('*** **** **** 2348')).toBeInTheDocument();
  }, 20_000);

  it('documento repetido: avisa no campo com o link para o cadastro existente', async () => {
    const existente = await criarPaciente({
      nome: 'Ana Estrangeira',
      identificacao: 'passaporte',
      documento: { numero: 'AB123456', paisEmissor: 'Portugal' },
      dataNascimento: '1990-01-01',
      sexo: 'feminino',
      telefone: '11987654321',
      convenio: { tipo: 'particular' },
      consentimentoLgpd: true,
    });
    const user = userEvent.setup();
    renderizarComRotas('/pacientes/novo');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: /^Documento principal/ }),
      'passaporte',
    );
    await user.type(caixa(/^Número do passaporte/), 'ab123456');
    await user.tab();
    expect(await screen.findByText('Este documento já é de Ana Estrangeira.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir cadastro existente' })).toHaveAttribute(
      'href',
      `/pacientes/${existente.id}`,
    );
    expect(caixa(/^País emissor/)).toBeInTheDocument();
  });

  it('sem documento: motivo e descrição; o telefone deixa de ser obrigatório', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/pacientes/novo');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: /^Documento principal/ }),
      'sem_documento',
    );
    await user.selectOptions(screen.getByRole('combobox', { name: /^Motivo/ }), 'outro');
    expect(caixa(/^Descrição/)).toBeRequired();
    expect(screen.getAllByRole('textbox', { name: /^Telefone$/ })[0]).not.toBeRequired();
    await user.selectOptions(screen.getByRole('combobox', { name: /^Motivo/ }), 'recem_nascido');
    expect(screen.getByLabelText(/^Hora do nascimento/)).toBeInTheDocument();
  });
});

describe('Detalhe — selos, identificar e recém-nascido', () => {
  it('não identificado: selo, aviso para identificar e o consentimento pendente na edição', async () => {
    const { paciente } = await naoIdentificado();
    const user = userEvent.setup();
    const { router } = renderizarComRotas(`/pacientes/${paciente.id}`);
    expect(await screen.findByRole('heading', { name: paciente.nome })).toBeInTheDocument();
    expect(screen.getAllByText('Não identificado').length).toBeGreaterThan(0);
    expect(screen.getByText('Homem, camisa azul')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Identificar' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/pacientes/${paciente.id}/editar`),
    );
    expect(await screen.findByText(/ainda não tem o consentimento registrado/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /autoriza o uso dos dados/ })).not.toBeChecked();
  });

  it('recém-nascido: o diálogo cadastra e abre o cadastro do bebê', async () => {
    const mae = repoPacientes.obter('pac-mariana-alves')!;
    const user = userEvent.setup();
    const { router } = renderizarComRotas(`/pacientes/${mae.id}`);
    await screen.findByRole('heading', { name: mae.nome });
    await user.click(screen.getByRole('button', { name: `Mais ações para ${mae.nome}` }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cadastrar recém-nascido' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Cadastrar recém-nascido' });
    await user.selectOptions(within(dialogo).getByRole('combobox', { name: /^Sexo/ }), 'feminino');
    await user.click(within(dialogo).getByRole('checkbox', { name: /autorizou/ }));
    await user.click(within(dialogo).getByRole('button', { name: 'Cadastrar' }));
    expect(await toast(`RN de ${mae.nome} cadastrado.`)).toBeInTheDocument();
    const rn = repoPacientes.todos().find((p) => p.maeId === mae.id)!;
    await waitFor(() => expect(router.state.location.pathname).toBe(`/pacientes/${rn.id}`));
    expect(await screen.findByRole('link', { name: 'Mariana Alves' })).toHaveAttribute(
      'href',
      `/pacientes/${mae.id}`,
    );
    expect(screen.getAllByText('Recém-nascido').length).toBeGreaterThan(0);
  });
});

describe('Duplicados e união (A20, BL-13.4)', () => {
  it('sugere o parecido, compara, escolhe campo a campo e une', async () => {
    const antigo = pacienteLivre();
    const { paciente: ni, atendimento } = await naoIdentificado();
    await atualizarPaciente(
      ni.id,
      {
        nome: antigo.nome,
        dataNascimento: antigo.dataNascimento,
        sexo: antigo.sexo,
        telefone: '',
        convenio: { tipo: 'particular' },
        consentimentoLgpd: true,
        identificacao: 'sem_documento',
        semDocumento: { motivo: 'nao_identificado' },
      },
      ni.versao,
    );
    await registrarAlergia(
      ni.id,
      {
        substancia: { codigo: 'latex', nome: 'Látex' },
        tipo: 'latex',
        gravidade: 'grave',
        origem: 'relatada',
      },
      ni.versao + 1,
    );
    const user = userEvent.setup();
    const { router } = renderizarComRotas(`/pacientes/${antigo.id}`);
    expect(
      await screen.findByRole('heading', { name: 'Possíveis duplicados' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Comparar e unir' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/pacientes/${antigo.id}/unir`),
    );
    const grupoDoc = await screen.findByRole('group', { name: /^Documento/ });
    expect(within(grupoDoc).getAllByRole('radio')[0]).toBeChecked();
    expect(screen.getByText('1 atendimento de emergência')).toBeInTheDocument();
    expect(screen.getByText(/Alergias \(Somados\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unir cadastros' }));
    const confirmar = await screen.findByRole('alertdialog', { name: 'Unir os cadastros?' });
    await user.click(within(confirmar).getByRole('button', { name: 'Unir cadastros' }));
    expect(await toast(/Cadastros unidos/)).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/pacientes/${antigo.id}`));
    expect(repoAtendimentos.obter(atendimento.id)!.pacienteId).toBe(antigo.id);
    expect(repoPacientes.obter(antigo.id)!.alergiasLista?.map((a) => a.substancia.nome)).toContain(
      'Látex',
    );
    expect(repoPacientes.obter(ni.id)!.unidoA?.pacienteId).toBe(antigo.id);
  });

  it('o cadastro unido avisa e aponta para o que ficou; sem "outro", escolhe na busca', async () => {
    const { paciente: ni } = await naoIdentificado();
    const antigo = pacienteLivre();
    const user = userEvent.setup();
    const { router } = renderizarComRotas(`/pacientes/${antigo.id}/unir`);
    const busca = await screen.findByRole('combobox', { name: /^Escolha o cadastro a unir/ });
    await user.type(busca, 'Não identificado');
    await user.click(await screen.findByRole('option', { name: new RegExp(ni.nome) }));
    await waitFor(() => expect(router.state.location.search).toBe(`?outro=${ni.id}`));
    await user.click(await screen.findByRole('button', { name: 'Trocar qual fica' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/pacientes/${ni.id}/unir`));
  });
});

describe('Emergência — cadastrar como não identificado (BL-13.3)', () => {
  it('cria o cadastro e liga ao atendimento pelo diálogo de identificação', async () => {
    const user = userEvent.setup();
    const a = await registrarChegada({
      provisorio: { descricao: 'Mulher, casaco verde', sexo: 'feminino', idadeAproximada: 70 },
      modoChegada: 'samu',
      queixa: 'Queda',
      chegadaEm: agoraIso(),
    });
    renderizarComRotas(`/emergencia/${a.id}`);
    await user.click((await screen.findAllByRole('button', { name: 'Identificar paciente' }))[0]!);
    const v = await screen.findByRole('dialog', { name: `Identificar paciente — ${a.numero}` });
    await user.click(within(v).getByRole('button', { name: 'Cadastrar como não identificado' }));
    expect(await toast(new RegExp(`${a.numero} vinculado`))).toBeInTheDocument();
    const p = repoPacientes.obter(repoAtendimentos.obter(a.id)!.pacienteId!)!;
    expect(p).toMatchObject({
      nome: 'Não identificado 0001',
      sexo: 'feminino',
      semDocumento: { motivo: 'nao_identificado', atendimentoId: a.id },
    });
  });
});
