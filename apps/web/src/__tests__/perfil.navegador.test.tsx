/**
 * Fase 39 (BL-51.4) — "Meu perfil" sem login (modo navegador): só as preferências deste navegador
 * e os avisos; aplicar e sincronizar as preferências; a foto reduzida antes do envio.
 */
import { PREFERENCIAS_PADRAO } from '@medicore/dominio/config/preferencias';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  aplicarPreferencias,
  destinoInicial,
  lerPreferenciasLocais,
  sincronizarComConta,
} from '../components/perfil/preferencias-locais';
import { problemaDoArquivo, reduzirFoto } from '../components/perfil/reduzir-foto';
import * as servico from '../services/perfil';
import { renderizarComRotas } from './utils/renderizarComRotas';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset.densidade;
});

describe('Meu perfil sem login', { timeout: 30_000 }, () => {
  it('mostra o aviso, as preferências deste navegador e os avisos', async () => {
    const user = userEvent.setup();
    renderizarComRotas('/perfil');
    expect(await screen.findByText(/Sem login \(modo navegador\)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trocar a senha' })).not.toBeInTheDocument();
    expect(await screen.findByText('Valem neste navegador.')).toBeInTheDocument();
    // Sem login, todas as páginas iniciais (inclusive Relatórios).
    const pagina = screen.getByRole('combobox', { name: /Página inicial/ });
    expect(within(pagina).getByRole('option', { name: 'Relatórios' })).toBeInTheDocument();
    await user.selectOptions(pagina, '/leitos');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tema' }), 'claro');
    await user.click(screen.getByRole('button', { name: 'Salvar preferências de uso' }));
    await waitFor(() =>
      expect(lerPreferenciasLocais()).toEqual({
        ...PREFERENCIAS_PADRAO,
        tema: 'claro',
        paginaInicial: '/leitos',
      }),
    );
    expect(localStorage.getItem('medicore-tema')).toBe('light');
    expect(screen.getByRole('heading', { name: 'Quais avisos receber' })).toBeInTheDocument();
  });

  it('a página inicial deste navegador abre no lugar do Painel (uma vez por aba)', async () => {
    aplicarPreferencias({ ...PREFERENCIAS_PADRAO, paginaInicial: '/farmacia' });
    const { router } = renderizarComRotas('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/farmacia'));
  });
});

describe('preferências locais', () => {
  it('serviço do navegador: guarda e lê; sem login, o resto recusa', async () => {
    expect(await servico.obterPreferencias()).toEqual(PREFERENCIAS_PADRAO);
    localStorage.setItem('medicore-preferencias', '{quebrado');
    expect(await servico.obterPreferencias()).toEqual(PREFERENCIAS_PADRAO);
    await servico.salvarPreferencias({ ...PREFERENCIAS_PADRAO, densidade: 'compacta' });
    expect((await servico.obterPreferencias()).densidade).toBe('compacta');
    await expect(servico.obterPerfil()).rejects.toThrow('Sem login');
  });

  it('a conta sem tema escolhido não muda o tema deste navegador', async () => {
    localStorage.setItem('medicore-tema', 'dark');
    expect((await servico.obterPreferencias()).tema).toBe('escuro');
    sincronizarComConta({ ...PREFERENCIAS_PADRAO, densidade: 'compacta' });
    expect(localStorage.getItem('medicore-tema')).toBe('dark');
    expect(document.documentElement.dataset.densidade).toBe('compacta');
  });

  it('sincronizar com a conta só reaplica o tema quando as preferências mudaram', () => {
    const conta = {
      ...PREFERENCIAS_PADRAO,
      tema: 'escuro' as const,
      densidade: 'compacta' as const,
    };
    sincronizarComConta(conta);
    expect(localStorage.getItem('medicore-tema')).toBe('dark');
    expect(document.documentElement.dataset.densidade).toBe('compacta');
    // O botão do cabeçalho trocou o tema; recarregar com a mesma conta não desfaz.
    localStorage.setItem('medicore-tema', 'light');
    sincronizarComConta(conta);
    expect(localStorage.getItem('medicore-tema')).toBe('light');
    // A conta mudou (outro navegador): vale a da conta.
    sincronizarComConta({ ...conta, tema: 'sistema', densidade: 'confortavel' });
    expect(localStorage.getItem('medicore-tema')).toBeNull();
    expect(document.documentElement.dataset.densidade).toBeUndefined();
  });

  it('destino inicial: só no Painel, só na primeira vez da aba', () => {
    const p = { ...PREFERENCIAS_PADRAO, paginaInicial: '/consultas' as const };
    expect(destinoInicial('/pacientes', p)).toBeNull();
    expect(destinoInicial('/', p)).toBeNull();
    sessionStorage.clear();
    expect(destinoInicial('/', p)).toBe('/consultas');
    expect(destinoInicial('/', p)).toBeNull();
    sessionStorage.clear();
    expect(destinoInicial('/', PREFERENCIAS_PADRAO)).toBeNull();
  });
});

describe('foto', () => {
  it('confere tipo e tamanho antes de abrir', () => {
    expect(problemaDoArquivo(new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(
      'Use uma imagem JPG, PNG ou WebP.',
    );
    expect(
      problemaDoArquivo(
        new File([new Uint8Array(1024 * 1024 + 1)], 'a.jpg', { type: 'image/jpeg' }),
      ),
    ).toMatch(/1 MB/);
    expect(problemaDoArquivo(new File(['x'], 'a.webp', { type: 'image/webp' }))).toBeNull();
  });

  it('recorta o centro em 256 px e devolve JPEG', async () => {
    const drawImage = vi.fn();
    const criar = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = criar(tag);
      if (tag === 'canvas') {
        Object.assign(el, {
          getContext: () => ({ drawImage }),
          toDataURL: (tipo: string) => `data:${tipo};base64,AAA=`,
        });
      }
      return el;
    });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const decode = vi.fn(async () => {});
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 400;
        naturalHeight = 300;
        src = '';
        decode = decode;
      },
    );
    const r = await reduzirFoto(new File(['x'], 'a.png', { type: 'image/png' }));
    expect(r).toBe('data:image/jpeg;base64,AAA=');
    expect(drawImage.mock.calls[0]!.slice(1)).toEqual([50, 0, 300, 300, 0, 0, 256, 256]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');

    decode.mockRejectedValueOnce(new Error('corrompida'));
    await expect(reduzirFoto(new File(['x'], 'a.png', { type: 'image/png' }))).rejects.toThrow(
      'Não foi possível ler esta imagem.',
    );
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
