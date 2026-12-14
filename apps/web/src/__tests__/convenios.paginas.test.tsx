/** Fase 45 (BL-14, D48) — Telas dos convênios, procedimentos e autorizações. */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { agendarConsulta } from '../services/consultas';
import { criarPaciente } from '../services/pacientes';
import type { EntradaPaciente } from '@medicore/dominio/schemas/paciente';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

prepararServicos('2026-11-09T08:00:00-03:00'); // segunda-feira

const toast = async (texto: string | RegExp) =>
  within(await screen.findByRole('region', { name: 'Notificações' })).findByText(texto);

const paciente = (convenio: EntradaPaciente['convenio']) =>
  criarPaciente({
    nome: 'Teste Convênio',
    cpf: '529.982.247-25',
    dataNascimento: '1990-01-01',
    sexo: 'feminino',
    telefone: '(11) 98765-4321',
    convenio,
    consentimentoLgpd: true,
  });
const doPlano = (extra: Partial<Extract<EntradaPaciente['convenio'], { tipo: 'convenio' }>> = {}) =>
  paciente({
    tipo: 'convenio',
    nome: 'Operadora',
    carteirinha: '123456',
    operadoraId: 'op-vida-plena',
    planoId: 'pl-vp-essencial',
    ...extra,
  });

describe('Configurações › Convênios (BL-14.1)', () => {
  it('lista as operadoras; cria uma e um plano com a regra de autorização', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes?aba=convenios');
    const tabela = await screen.findByRole('table', { name: 'Operadoras: 2 cadastradas.' });
    const vida = within(tabela).getByRole('row', { name: /Vida Plena Saúde/ });
    expect(vida).toHaveTextContent('Registro na ANS: 999901');
    expect(vida).toHaveTextContent('Essencial');
    expect(vida).toHaveTextContent('1 exige autorização: 10101020');
    expect(screen.getByRole('link', { name: 'Convênios' })).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('button', { name: 'Nova operadora' }));
    let dialogo = await screen.findByRole('dialog', { name: 'Nova operadora' });
    await user.type(within(dialogo).getByRole('textbox', { name: /Nome/ }), 'Nova Saúde');
    await user.type(within(dialogo).getByRole('textbox', { name: /Registro na ANS/ }), '999901');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(
      await within(dialogo).findByText('Já existe uma operadora com este registro na ANS.'),
    ).toBeVisible();
    const registro = within(dialogo).getByRole('textbox', { name: /Registro na ANS/ });
    await user.clear(registro);
    await user.type(registro, '999903');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(await toast('Operadora Nova Saúde salva.')).toBeInTheDocument();
    const tabela3 = await screen.findByRole('table', { name: 'Operadoras: 3 cadastradas.' });

    await user.click(within(tabela3).getByRole('button', { name: 'Mais ações para Nova Saúde' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Novo plano' }));
    dialogo = await screen.findByRole('dialog', { name: 'Novo plano' });
    await user.type(within(dialogo).getByRole('textbox', { name: /Plano/ }), 'Básico');
    const codigos = within(dialogo).getByRole('textbox', {
      name: /Procedimentos que exigem autorização/,
    });
    await user.type(codigos, '40301010');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(
      await within(dialogo).findByText('Fora da tabela TUSS em vigor: 40301010.'),
    ).toBeVisible();
    await user.clear(codigos);
    await user.type(codigos, '10101039');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(await toast('Plano Básico salvo.')).toBeInTheDocument();
    expect(
      await within(tabela3).findByText(
        (_, el) => el?.textContent === '1 exige autorização: 10101039',
      ),
    ).toBeInTheDocument();
  });

  it('desativar pede confirmação e marca a situação', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes?aba=convenios');
    const tabela = await screen.findByRole('table', { name: 'Operadoras: 2 cadastradas.' });
    await user.click(
      within(tabela).getByRole('button', { name: 'Mais ações para Cuidar Mais (demonstração)' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Desativar' }));
    const confirmar = await screen.findByRole('alertdialog', {
      name: 'Desativar Cuidar Mais (demonstração)?',
    });
    await user.click(within(confirmar).getByRole('button', { name: 'Desativar' }));
    expect(await toast('Operadora Cuidar Mais (demonstração) desativada.')).toBeInTheDocument();
    const linha = within(tabela).getByRole('row', { name: /Cuidar Mais/ });
    expect(await within(linha).findByText('Inativo')).toBeInTheDocument();
  });
});

describe('Configurações › Procedimentos (BL-14.3)', () => {
  it('mostra a versão e o aviso da amostra, busca e salva os padrões', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/configuracoes?aba=procedimentos');
    expect(await screen.findByText('Tabela em vigor: amostra (4 códigos).')).toBeVisible();
    expect(screen.getByText(/O faturamento importa a tabela oficial da ANS/)).toBeVisible();

    await user.type(screen.getByRole('searchbox', { name: /Buscar procedimento/ }), 'domicilio');
    expect(await screen.findByText('1 procedimento encontrado')).toBeVisible();
    expect(screen.getByRole('cell', { name: 'Consulta em domicílio' })).toBeVisible();

    const tele = screen.getByRole('textbox', { name: 'Padrão para teleconsulta' });
    expect(tele).toHaveValue('10101012');
    await user.clear(tele);
    await user.type(tele, '40301010');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findAllByText('Código fora da tabela em vigor.')).not.toHaveLength(0);
    await user.clear(tele);
    await user.type(tele, '10101020');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await toast('Procedimentos padrão salvos.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Padrão para teleconsulta' })).toHaveValue(
      '10101020',
    );
  });
});

describe('Paciente (BL-14.2)', () => {
  it('convênio em texto livre aparece "a revisar", com a sugestão por nome', async () => {
    const user = userEvent.setup();
    const p = await paciente({ tipo: 'convenio', nome: 'vida plena', carteirinha: '999' });
    renderizarComRotas(`/pacientes/${p.id}/editar`);
    expect(
      await screen.findByText(/O convênio está como texto livre \("vida plena"\)/),
    ).toBeVisible();
    const operadora = screen.getByRole('combobox', { name: 'Operadora' });
    expect(operadora).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Usar Vida Plena Saúde (demonstração)' }));
    expect(operadora).toHaveValue('op-vida-plena');
    const plano = screen.getByRole('combobox', { name: 'Plano' });
    await user.selectOptions(plano, 'pl-vp-completo');
    expect(screen.queryByRole('textbox', { name: /Nome do convênio/ })).not.toBeInTheDocument();
  });

  it('o detalhe mostra a operadora e o plano', async () => {
    const p = await doPlano();
    renderizarComRotas(`/pacientes/${p.id}`);
    const card = await screen.findByRole('region', { name: 'Convênio' });
    expect(within(card).getByText('Vida Plena Saúde (demonstração)')).toBeVisible();
    expect(await within(card).findByText('Essencial')).toBeVisible();
  });
});

describe('Agenda (BL-14.3, BL-14.4)', () => {
  it('no formulário: padrão do tipo, carteirinha vencida e "requer autorização"', async () => {
    const user = userEvent.setup();
    const p = await doPlano({ validade: '2026-11-20' });
    renderizarComRotas(
      `/consultas/nova?pacienteId=${p.id}&medicoId=med-paulo-mendes&data=2026-11-23`,
    );
    const campo = await screen.findByRole('textbox', { name: 'Procedimento (TUSS)' });
    expect(
      await screen.findByText(/Consulta em consultório \(no horário normal ou preestabelecido\)/),
    ).toBeVisible();
    expect(
      await screen.findByText(/A carteirinha do convênio vence em 20\/11\/2026/),
    ).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: /Número da autorização/ }),
    ).not.toBeInTheDocument();
    await user.type(campo, '10101020');
    expect(await screen.findByText('Consulta em domicílio')).toBeVisible();
    expect(
      screen.getByText(
        'Requer autorização do convênio (Vida Plena Saúde (demonstração), Essencial).',
      ),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Número da autorização/ })).toBeVisible();
  });

  it('detalhe: selo "Aguardando autorização" e informar o número', async () => {
    const user = userEvent.setup();
    const p = await doPlano();
    const c = await agendarConsulta({
      pacienteId: p.id,
      medicoId: 'med-paulo-mendes',
      data: '2026-11-23',
      hora: '10:00',
      duracaoMin: 30,
      tipo: 'primeira_vez',
      procedimentoCodigo: '10101020',
    });
    renderizarComRotas(`/consultas/${c.id}`);
    expect(await screen.findAllByText('Aguardando autorização')).toHaveLength(2);
    expect(screen.getByText('10101020 — Consulta em domicílio')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Informar autorização' }));
    const dialogo = await screen.findByRole('dialog', {
      name: 'Autorização do convênio de Teste Convênio',
    });
    await user.click(within(dialogo).getByRole('button', { name: 'Informar autorização' }));
    expect(await within(dialogo).findAllByText(/obrigatório/)).not.toHaveLength(0);
    await user.type(
      within(dialogo).getByRole('textbox', { name: /Número da autorização/ }),
      'AUT-1',
    );
    await user.click(within(dialogo).getByRole('button', { name: 'Informar autorização' }));
    expect(await toast('Autorização informada.')).toBeInTheDocument();
    expect(await screen.findByText('Autorização AUT-1')).toBeVisible();
    expect(screen.queryByText('Aguardando autorização')).not.toBeInTheDocument();
  });

  it('lista do dia: o selo na consulta que aguarda', async () => {
    const p = await doPlano();
    await agendarConsulta({
      pacienteId: p.id,
      medicoId: 'med-paulo-mendes',
      data: '2026-11-23',
      hora: '10:00',
      duracaoMin: 30,
      tipo: 'primeira_vez',
      procedimentoCodigo: '10101020',
    });
    renderizarComRotas('/consultas?data=2026-11-23&visao=lista');
    expect(await screen.findByText('Aguardando autorização')).toBeVisible();
  });
});
