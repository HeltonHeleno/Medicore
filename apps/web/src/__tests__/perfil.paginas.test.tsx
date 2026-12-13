/**
 * Fase 39 (BL-51) — "Meu perfil" com login (serviços simulados): dados e foto, senha, segundo
 * fator, sessões e preferências da conta (tema, densidade e página inicial aplicados).
 */
import { PREFERENCIAS_PADRAO, type Preferencias } from '@medicore/dominio/config/preferencias';
import type { RespostaSessao } from '@medicore/dominio/contrato/acesso';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import type { PerfilUsuario, SessaoAberta } from '@medicore/dominio/types';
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
    sair: vi.fn(async () => {}),
    urlDaFoto: (v: string) => `/api/v1/perfil/foto?v=${v}`,
  };
});
vi.mock('../services/acesso', () => m);

const p = vi.hoisted(() => ({
  obterPerfil: vi.fn(),
  editarPerfil: vi.fn(),
  trocarFoto: vi.fn(),
  removerFoto: vi.fn(),
  trocarSenha: vi.fn(),
  iniciarMfa: vi.fn(),
  concluirMfa: vi.fn(),
  novosCodigos: vi.fn(),
  desligarMfa: vi.fn(),
  listarSessoes: vi.fn(),
  encerrarSessao: vi.fn(),
  encerrarOutrasSessoes: vi.fn(),
  obterPreferencias: vi.fn(),
  salvarPreferencias: vi.fn(),
}));
vi.mock('../services/perfil', () => p);
vi.mock('../components/perfil/reduzir-foto', async (original) => ({
  ...(await original<typeof import('../components/perfil/reduzir-foto')>()),
  reduzirFoto: vi.fn(async () => 'data:image/jpeg;base64,/9j/AA=='),
}));

const PERFIL: PerfilUsuario = {
  id: 'u1',
  nome: 'Rita Souza',
  email: 'rita@h.com',
  perfis: ['recepcao'],
  mfaAtivo: false,
  mfaExigido: false,
  codigosRestantes: 0,
  demonstracao: false,
  preferencias: PREFERENCIAS_PADRAO,
};
const SESSOES: SessaoAberta[] = [
  {
    id: 'a'.repeat(64),
    dispositivo: 'Firefox no Linux',
    criadaEm: '2026-11-09T12:00:00.000Z',
    ultimoUsoEm: '2026-11-09T13:00:00.000Z',
    atual: true,
  },
  {
    id: 'b'.repeat(64),
    dispositivo: 'Chrome no Windows',
    criadaEm: '2026-11-09T11:00:00.000Z',
    ultimoUsoEm: '2026-11-09T12:30:00.000Z',
    atual: false,
  },
];

const sessao = (prefs?: Preferencias): RespostaSessao => ({
  etapa: 'ativa',
  csrf: 'c',
  expiraEm: '2026-11-16T12:30:00.000Z',
  usuario: {
    id: 'u1',
    nome: 'Rita Souza',
    email: 'rita@h.com',
    perfis: ['recepcao'],
    demonstracao: false,
    ...(prefs ? { preferencias: prefs } : {}),
  },
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset.densidade;
  vi.clearAllMocks();
  m.usarSessao(sessao());
  p.obterPerfil.mockResolvedValue(PERFIL);
  p.listarSessoes.mockResolvedValue({ itens: SESSOES });
});

const toast = (texto: string | RegExp) =>
  within(screen.getByRole('region', { name: 'Notificações' })).findByText(texto);

describe('Meu perfil com login', { timeout: 30_000 }, () => {
  it('dados: nome de exibição e telefone; o cabeçalho passa a usar o nome; foto', async () => {
    const user = userEvent.setup();
    p.editarPerfil.mockImplementation(async (e) => {
      m.usarSessao({ ...sessao(), usuario: { ...sessao().usuario, nomeExibicao: 'Rita' } });
      return { ...PERFIL, nomeExibicao: e.nomeExibicao, telefone: '11987654321' };
    });
    renderizarComRotas('/perfil');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Meu perfil' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('textbox', { name: /Nome no cadastro/ })).toHaveAttribute(
      'readonly',
    );
    expect(screen.getByRole('textbox', { name: /E-mail/ })).toHaveValue('rita@h.com');
    expect(screen.getByRole('list', { name: 'Perfis' })).toHaveTextContent('Recepção');

    await user.type(screen.getByRole('textbox', { name: /Nome de exibição/ }), 'Rita');
    await user.type(screen.getByRole('textbox', { name: /Telefone/ }), '11987654321');
    expect(screen.getByRole('textbox', { name: /Telefone/ })).toHaveValue('(11) 98765-4321');
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }));
    expect(p.editarPerfil).toHaveBeenCalledWith({
      nomeExibicao: 'Rita',
      telefone: '(11) 98765-4321',
    });
    expect(await toast('Dados salvos.')).toBeInTheDocument();

    // Erro do campo vindo da API.
    p.editarPerfil.mockRejectedValueOnce(
      new ErroValidacao({ telefone: 'Informe um telefone válido com DDD' }),
    );
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }));
    expect(await screen.findByText('Informe um telefone válido com DDD')).toBeInTheDocument();

    // Foto: arquivo grande recusado antes de enviar; o certo vai reduzido.
    const arquivo = screen.getByTestId('arquivo-foto');
    const grande = new File([new Uint8Array(1024 * 1024 + 1)], 'g.jpg', { type: 'image/jpeg' });
    await user.upload(arquivo, grande);
    expect(await screen.findByText('A foto passa de 1 MB. Escolha uma menor.')).toBeInTheDocument();
    p.trocarFoto.mockResolvedValue({ ...PERFIL, fotoEm: '2026-11-09T13:00:00.000Z' });
    await user.upload(arquivo, new File(['x'], 'f.png', { type: 'image/png' }));
    expect(p.trocarFoto).toHaveBeenCalledWith('data:image/jpeg;base64,/9j/AA==');
    expect(await toast('Foto atualizada.')).toBeInTheDocument();
    p.removerFoto.mockResolvedValue(PERFIL);
    await user.click(await screen.findByRole('button', { name: 'Remover foto' }));
    expect(await toast('Foto removida.')).toBeInTheDocument();
  });

  it('senha: confere antes de enviar e mostra o erro da senha atual', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/perfil');
    const botao = await screen.findByRole('button', { name: 'Trocar a senha' });
    await user.click(botao);
    expect(await screen.findAllByText(/A senha atual não confere|pelo menos 12/)).not.toHaveLength(
      0,
    );
    expect(p.trocarSenha).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/^Senha atual/), 'senha antiga errada');
    await user.type(screen.getByLabelText(/^Nova senha/), 'girassol trombone ladeira');
    await user.type(screen.getByLabelText(/^Confirme a nova senha/), 'girassol trombone ladeira');
    p.trocarSenha.mockRejectedValueOnce(
      new ErroConflito('codigo_incorreto', 'A senha atual não confere.', { campo: 'senhaAtual' }),
    );
    await user.click(botao);
    expect(await screen.findByText('A senha atual não confere.')).toBeInTheDocument();
    p.trocarSenha.mockResolvedValueOnce({ encerradas: 2 });
    await user.click(botao);
    expect(await toast('Senha trocada. 2 outras sessões foram encerradas.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Senha atual/)).toHaveValue('');
  });

  it('segundo fator: senha → QR → código → códigos de recuperação', async () => {
    const user = userEvent.setup();
    p.iniciarMfa.mockResolvedValue({ segredo: 'ABCDEF', qrSvg: '<svg/>' });
    p.concluirMfa
      .mockRejectedValueOnce(
        new ErroConflito('codigo_incorreto', 'Código incorreto.', { campo: 'codigo' }),
      )
      .mockResolvedValueOnce({ codigos: ['aaaa-bbbb', 'cccc-dddd'] });
    renderizarComRotas('/perfil');
    await user.click(await screen.findByRole('button', { name: 'Ativar o segundo fator' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Ativar o segundo fator' });
    await user.type(within(dialogo).getByLabelText(/Senha atual/), 'minha senha');
    await user.click(within(dialogo).getByRole('button', { name: 'Continuar' }));
    expect(p.iniciarMfa).toHaveBeenCalledWith('minha senha');
    expect(await within(dialogo).findByTestId('chave-mfa-perfil')).toHaveTextContent('ABCDEF');
    await user.type(within(dialogo).getByLabelText(/Código de 6 dígitos/), '000000');
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }));
    expect(await within(dialogo).findByText('Código incorreto.')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }));
    const codigos = await screen.findByRole('list', { name: 'Guarde os códigos de recuperação' });
    expect(within(codigos).getAllByRole('listitem')).toHaveLength(2);
    expect(await toast('Segundo fator ativo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Já guardei' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('segundo fator ativo e não exigido: códigos novos e desligar', async () => {
    const user = userEvent.setup();
    p.obterPerfil.mockResolvedValue({ ...PERFIL, mfaAtivo: true, codigosRestantes: 7 });
    p.novosCodigos.mockResolvedValue({ codigos: ['x'] });
    p.desligarMfa.mockResolvedValue(PERFIL);
    renderizarComRotas('/perfil');
    expect(
      await screen.findByText('7 códigos de recuperação ainda não usados.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gerar novos códigos' }));
    let d = await screen.findByRole('dialog', { name: 'Gerar novos códigos' });
    await user.type(within(d).getByLabelText(/Senha atual/), 's');
    await user.click(within(d).getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByRole('list', { name: 'Guarde os códigos de recuperação' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Já guardei' }));

    await user.click(screen.getByRole('button', { name: 'Desligar o segundo fator' }));
    const pergunta = await screen.findByRole('alertdialog', { name: 'Desligar o segundo fator?' });
    await user.click(within(pergunta).getByRole('button', { name: 'Desligar o segundo fator' }));
    d = await screen.findByRole('dialog', { name: 'Desligar o segundo fator' });
    await user.type(within(d).getByLabelText(/Senha atual/), 's');
    await user.click(within(d).getByRole('button', { name: 'Continuar' }));
    expect(await toast('Segundo fator desligado.')).toBeInTheDocument();
    expect(p.desligarMfa).toHaveBeenCalledWith('s');
  });

  it('o perfil que exige MFA não mostra "desligar"', async () => {
    p.obterPerfil.mockResolvedValue({
      ...PERFIL,
      mfaAtivo: true,
      mfaExigido: true,
      perfis: ['gestao'],
    });
    renderizarComRotas('/perfil');
    expect(await screen.findByText(/exige o segundo fator/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Desligar o segundo fator' }),
    ).not.toBeInTheDocument();
  });

  it('sessões: a atual marcada; encerrar uma e as outras', async () => {
    const user = userEvent.setup();
    p.encerrarSessao.mockResolvedValue(undefined);
    p.encerrarOutrasSessoes.mockResolvedValue({ encerradas: 1 });
    renderizarComRotas('/perfil');
    const tabela = await screen.findByRole('table', { name: 'Sessões abertas' });
    await within(tabela).findByText('Chrome no Windows');
    expect(within(tabela).getByText('Este navegador')).toBeInTheDocument();
    await user.click(
      within(tabela).getByRole('button', { name: 'Encerrar a sessão de Chrome no Windows' }),
    );
    expect(p.encerrarSessao).toHaveBeenCalledWith('b'.repeat(64));
    expect(await toast('Sessão encerrada.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Encerrar as outras' }));
    expect(await toast('1 sessão encerrada.')).toBeInTheDocument();
  });

  it('preferências: salvas na conta e aplicadas (tema, densidade)', async () => {
    const user = userEvent.setup();
    p.salvarPreferencias.mockImplementation(async (x) => x);
    renderizarComRotas('/perfil');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Tema' }), 'escuro');
    await user.selectOptions(screen.getByRole('combobox', { name: /Densidade/ }), 'compacta');
    expect(screen.getByRole('combobox', { name: /Página inicial/ })).not.toHaveTextContent(
      'Relatórios',
    );
    // Fase 42 (BL-06.3): o aviso sonoro começa desligado.
    const som = screen.getByRole('checkbox', { name: /aviso sonoro/ });
    expect(som).not.toBeChecked();
    await user.click(som);
    await user.click(screen.getByRole('button', { name: 'Salvar preferências de uso' }));
    expect(p.salvarPreferencias).toHaveBeenCalledWith({
      ...PREFERENCIAS_PADRAO,
      tema: 'escuro',
      densidade: 'compacta',
      somAlertas: true,
    });
    expect(await toast('Preferências salvas.')).toBeInTheDocument();
    expect(document.documentElement.dataset.densidade).toBe('compacta');
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(localStorage.getItem('medicore-tema')).toBe('dark');
  });

  it('a conta traz as preferências: valem ao abrir, e a página inicial abre no lugar do Painel', async () => {
    const prefs: Preferencias = {
      ...PREFERENCIAS_PADRAO,
      paginaInicial: '/consultas',
      densidade: 'compacta',
    };
    m.usarSessao(sessao(prefs));
    const { router } = renderizarComRotas('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/consultas'));
    expect(document.documentElement.dataset.densidade).toBe('compacta');
    expect(JSON.parse(localStorage.getItem('medicore-preferencias')!)).toEqual(prefs);
  });

  it('conta de demonstração: sem senha nem segundo fator', async () => {
    p.obterPerfil.mockResolvedValue({ ...PERFIL, demonstracao: true });
    renderizarComRotas('/perfil');
    expect(await screen.findByText(/Conta de demonstração/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trocar a senha' })).not.toBeInTheDocument();
    expect(screen.queryByText('Segundo fator (MFA)')).not.toBeInTheDocument();
  });
});
