/** Fase 46 (BL-15) — Telas: consentimento no paciente, selo e card na consulta, página do link. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErroConflito, ErroNaoEncontrado } from '@medicore/dominio/erros';
import type { LembretePublico } from '@medicore/dominio/types';
import { repoConsultas } from '../services/colecoes';
import { agendarConsulta } from '../services/consultas';
import { criarPaciente } from '../services/pacientes';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

const publico = vi.hoisted(() => ({
  ativo: false,
  obter: vi.fn<(token: string) => Promise<LembretePublico>>(),
  responder: vi.fn<(token: string, acao: string) => Promise<LembretePublico>>(),
}));
vi.mock('../services/lembretes', async (original) => {
  const real = await original<typeof import('../services/lembretes')>();
  return {
    ...real,
    obterLembretePublico: (t: string) =>
      publico.ativo ? publico.obter(t) : real.obterLembretePublico(t),
    responderLembrete: (t: string, a: 'confirmar' | 'cancelar' | 'sair') =>
      publico.ativo ? publico.responder(t, a) : real.responderLembrete(t, a),
  };
});

prepararServicos('2026-11-16T10:00:00-03:00');
beforeEach(() => {
  publico.ativo = false;
  publico.obter.mockReset();
  publico.responder.mockReset();
});

const novoPaciente = (contato?: ('whatsapp' | 'sms' | 'email')[]) =>
  criarPaciente({
    nome: 'Teste Lembrete',
    cpf: '529.982.247-25',
    dataNascimento: '1990-01-01',
    sexo: 'feminino',
    telefone: '(11) 98765-4321',
    convenio: { tipo: 'particular' },
    consentimentoLgpd: true,
    contatoLembretes: contato,
  });

describe('Paciente (BL-15.1)', () => {
  it('marca os canais; o e-mail pede o endereço; o detalhe mostra quando e quem', async () => {
    const user = userEvent.setup();
    const p = await novoPaciente();
    renderizarComRotas(`/pacientes/${p.id}/editar`);
    const grupo = await screen.findByRole('group', { name: 'Lembretes de consulta' });
    await user.click(within(grupo).getByRole('checkbox', { name: 'Aceita receber por E-mail' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(
      await within(grupo).findByText('Para lembrar por e-mail, informe o e-mail do paciente.'),
    ).toBeVisible();
    await user.click(within(grupo).getByRole('checkbox', { name: 'Aceita receber por E-mail' }));
    await user.click(within(grupo).getByRole('checkbox', { name: 'Aceita receber por SMS' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    const card = await screen.findByRole('region', { name: 'Contato e endereço' });
    expect(
      await within(card).findByText(/^Aceita por SMS — registrado em 16\/11\/2026 por /),
    ).toBeVisible();
  }, 15_000);

  it('sem nenhum canal: "não aceita lembretes"', async () => {
    const p = await novoPaciente();
    renderizarComRotas(`/pacientes/${p.id}`);
    const card = await screen.findByRole('region', { name: 'Contato e endereço' });
    expect(within(card).getByText('Não aceita lembretes (nenhum canal marcado)')).toBeVisible();
  });
});

describe('Consulta (BL-15.3, BL-15.4)', () => {
  it('confirmada pelo paciente: selo e linha; o card avisa que os lembretes são do servidor', async () => {
    const p = await novoPaciente(['sms']);
    const c = await agendarConsulta({
      pacienteId: p.id,
      medicoId: 'med-paulo-mendes',
      data: '2026-11-23',
      hora: '10:00',
      duracaoMin: 30,
      tipo: 'primeira_vez',
    });
    repoConsultas.atualizar(c.id, {
      confirmacao: { em: '2026-11-16T14:00:00.000Z', origem: 'link', canal: 'sms' },
    });
    renderizarComRotas(`/consultas/${c.id}`);
    expect(await screen.findByText('Confirmada pelo paciente')).toBeVisible();
    expect(screen.getByText('Pelo paciente em 16/11/2026 · 11:00, pelo link')).toBeVisible();
    const card = screen.getByRole('region', { name: 'Lembretes' });
    expect(within(card).getByText('Os lembretes são enviados pelo servidor.')).toBeVisible();
  });
});

describe('Página do link (BL-15.3)', () => {
  const dados: LembretePublico = {
    medicoNome: 'Dr. Paulo Mendes',
    inicio: '2026-11-17T13:00:00.000Z',
    situacaoConsulta: 'agendada',
  };

  it('no modo navegador, avisa que depende do servidor', async () => {
    renderizarComRotas('/lembrete/abc');
    expect(
      await screen.findByText('Os lembretes só funcionam com o servidor do hospital.'),
    ).toBeVisible();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('confirmar: mostra a consulta (sem o paciente) e o agradecimento', async () => {
    const user = userEvent.setup();
    publico.ativo = true;
    publico.obter.mockResolvedValue(dados);
    publico.responder.mockResolvedValue({
      ...dados,
      situacaoConsulta: 'confirmada',
      resposta: 'confirmou',
    });
    renderizarComRotas('/lembrete/token-123');
    expect(
      await screen.findByText('Consulta com Dr. Paulo Mendes em 17/11/2026 às 10:00.'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Confirmar presença' }));
    expect(await screen.findByText('Presença confirmada. Obrigado!')).toBeVisible();
    expect(publico.responder).toHaveBeenCalledWith('token-123', 'confirmar');
    expect(screen.queryByRole('button', { name: 'Confirmar presença' })).not.toBeInTheDocument();
  });

  it('cancelar pede a segunda confirmação; conflito mostra a mensagem; link inválido', async () => {
    const user = userEvent.setup();
    publico.ativo = true;
    publico.obter.mockResolvedValue(dados);
    publico.responder.mockRejectedValueOnce(
      new ErroConflito('lembrete_respondido', 'Esta consulta não está mais agendada.'),
    );
    renderizarComRotas('/lembrete/token-123');
    await user.click(await screen.findByRole('button', { name: 'Cancelar a consulta' }));
    expect(
      screen.getByText('Cancelar mesmo? O horário fica livre para outra pessoa.'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar a consulta' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar a consulta' }));
    expect(await screen.findByText('Esta consulta não está mais agendada.')).toBeVisible();
    expect(publico.responder).toHaveBeenCalledWith('token-123', 'cancelar');
  });

  it('token desconhecido: "este link não vale mais"', async () => {
    publico.ativo = true;
    publico.obter.mockRejectedValue(
      new ErroNaoEncontrado('Este link não vale mais. Se precisar, ligue para o hospital.'),
    );
    renderizarComRotas('/lembrete/zzz');
    await waitFor(() =>
      expect(
        screen.getByText('Este link não vale mais. Se precisar, ligue para o hospital.'),
      ).toBeVisible(),
    );
  });
});
