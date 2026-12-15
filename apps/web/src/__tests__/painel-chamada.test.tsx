/**
 * Fase 50 (BL-31, D53) — Painel de chamada: o serviço nos dois modos (canal com reserva de 10 s no
 * modo API), a TV (número e sala, nunca o nome; anúncio de chamada nova; som) e Configurações.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErroSessao } from '@medicore/dominio/erros';
import type { Atendimento } from '@medicore/dominio/types';
import { repoPacientes } from '../services/colecoes';
import { repoAtendimentos } from '../services/colecoes-operacoes';
import { chamar } from '../services/emergencia';
import { acompanharPainel, obterPainelChamada } from '../services/painel-chamada';
import * as api from '../services/api/painel-chamada';
import { renderizarComRotas } from './utils/renderizarComRotas';
import { prepararServicos } from './utils/servicos';

const som = vi.hoisted(() => ({ tocar: vi.fn() }));
vi.mock('../components/notificacoes/som', () => ({ tocarAviso: som.tocar, pedeSom: () => false }));

prepararServicos('2026-11-09T09:40:00-03:00');
beforeEach(() => som.tocar.mockReset());

const MEDICO = 'med-marcos-ribeiro';
const aguardando = () =>
  repoAtendimentos
    .todos()
    .filter((a) => a.status === 'aguardando_atendimento')
    .sort((x, y) => x.numero.localeCompare(y.numero));
const nomeDe = (a: Atendimento) =>
  a.pacienteId ? repoPacientes.obter(a.pacienteId)?.nome : a.provisorio?.descricao;

describe('serviço (modo navegador)', () => {
  it('a chamada com sala entra no painel; a sem sala não; avisa quando os atendimentos mudam', async () => {
    const [a, b] = aguardando();
    const aoMudar = vi.fn();
    const parar = acompanharPainel(aoMudar, () => undefined);
    await chamar(a!.id, MEDICO, a!.versao, 'Consultório 2');
    await chamar(b!.id, MEDICO, b!.versao);
    expect(aoMudar).toHaveBeenCalled();
    parar();
    const p = await obterPainelChamada();
    expect(p.chamadas.map((c) => [c.numero, c.sala])).toEqual([[a!.numero, 'Consultório 2']]);
    expect(p.esperas).toHaveLength(5);
  });
});

describe('a TV (/painel-chamada)', () => {
  it('mostra número e sala, nunca o nome; chamada nova é anunciada e toca com o som ligado', async () => {
    const user = userEvent.setup();
    const [a, b] = aguardando();
    await chamar(a!.id, MEDICO, a!.versao, 'Consultório 2');
    renderizarComRotas('/painel-chamada');
    const atual = await screen.findByRole('region', { name: 'Chamando agora' });
    expect(atual).toHaveTextContent(a!.numero);
    expect(atual).toHaveTextContent('Dirija-se a Consultório 2');
    expect(document.body.textContent).not.toContain(nomeDe(a!) ?? '###');
    expect(document.body.textContent).not.toContain(a!.queixa);
    expect(screen.getByRole('region', { name: 'Tempo médio de espera' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Ativar o som das chamadas' }));
    expect(screen.getByText('Som ligado')).toBeVisible();
    som.tocar.mockReset();

    await act(() => chamar(b!.id, MEDICO, b!.versao, 'Sala de medicação'));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Chamando agora' })).toHaveTextContent(b!.numero),
    );
    expect(document.querySelector('[aria-live="assertive"]')).toHaveTextContent(
      `Senha ${b!.numero}, dirija-se a Sala de medicação.`,
    );
    expect(som.tocar).toHaveBeenCalledTimes(1);
    const anteriores = screen.getByRole('table', { name: 'Chamadas anteriores' });
    expect(within(anteriores).getByText(a!.numero)).toBeVisible();
    expect(document.body.textContent).not.toContain(nomeDe(b!) ?? '###');
  });

  it('sem chamadas: o aviso para aguardar a senha', async () => {
    renderizarComRotas('/painel-chamada');
    expect(await screen.findByText(/Nenhuma chamada ainda/)).toBeVisible();
  });
});

describe('Configurações › Painéis de chamada (modo navegador)', () => {
  it('sem login, só o atalho para a TV', async () => {
    renderizarComRotas('/configuracoes?aba=paineis');
    expect(await screen.findByRole('heading', { name: 'Painéis de chamada' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Abrir o painel' })).toHaveAttribute(
      'href',
      '/painel-chamada',
    );
  });
});

describe('o canal da TV (modo API)', () => {
  class FonteFalsa extends EventTarget {
    onopen: (() => void) | null = null;
    onerror: (() => void) | null = null;
    fechada = false;
    readonly url: string;
    constructor(url: string) {
      super();
      this.url = url;
    }
    close() {
      this.fechada = true;
    }
    emitir(tipo: string) {
      this.dispatchEvent(new Event(tipo));
    }
  }

  it('recarrega a cada mudança; sem canal, a cada 10 s; `sessao` avisa e para', async () => {
    vi.useFakeTimers();
    const fontes: FonteFalsa[] = [];
    api.trocarFonte((url) => {
      const f = new FonteFalsa(url);
      fontes.push(f);
      return f as unknown as EventSource;
    });
    const aoMudar = vi.fn();
    const aoPerder = vi.fn();
    const parar = api.acompanharPainel(aoMudar, aoPerder);
    expect(fontes[0]!.url).toMatch(/\/api\/v1\/painel-chamada\/eventos$/);
    // Ainda sem conexão: a reserva de 10 s.
    vi.advanceTimersByTime(10_000);
    expect(aoMudar).toHaveBeenCalledTimes(1);
    fontes[0]!.onopen?.();
    vi.advanceTimersByTime(10_000);
    expect(aoMudar).toHaveBeenCalledTimes(1);
    fontes[0]!.emitir('mudanca');
    expect(aoMudar).toHaveBeenCalledTimes(2);
    // Caiu: reconecta em 10 s.
    fontes[0]!.onerror?.();
    expect(fontes[0]!.fechada).toBe(true);
    vi.advanceTimersByTime(10_000);
    expect(fontes).toHaveLength(2);
    fontes[1]!.emitir('sessao');
    expect(aoPerder).toHaveBeenCalledWith(expect.any(ErroSessao));
    expect(fontes[1]!.fechada).toBe(true);
    parar();
    vi.useRealTimers();
  });
});
