/**
 * Fase 42 (BL-06.2, BL-06.4) — O canal de tempo real no navegador (modo API): abre com a sessão,
 * avisa as coleções, reconecta com espera crescente pedindo o que perdeu, renova, para quando a
 * sessão termina e mostra a faixa "Reconectando…" só depois de 10 s. A consulta de 30 s (D26)
 * vale só sem o canal.
 */
import { act, render, screen } from '@testing-library/react';
import { ttr } from '@medicore/dominio/i18n/pt-BR/tempo-real';
import { FaixaTempoReal } from '../components/layout/FaixaTempoReal';
import { usarSessao } from '../services/api/acesso';
import { assinar, INTERVALO_RECARGA_MS } from '../services/api/repositorio';
import {
  _configurarTempoReal,
  assinarEstadoTempoReal,
  AVISO_RECONECTANDO_MS,
  estadoTempoReal,
  type FonteDeEventos,
} from '../services/api/tempo-real';

// A faixa importa `services/tempo-real`: aqui, a versão do modo API (o build troca do mesmo jeito).
vi.mock('../services/tempo-real', () => import('../services/api/tempo-real'));

class FonteFalsa implements FonteDeEventos {
  readyState = 0;
  onopen: ((e: Event) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  fechada = false;
  private ouvintes = new Map<string, ((e: MessageEvent<string>) => void)[]>();
  readonly url: string;
  constructor(url: string) {
    this.url = url;
  }
  addEventListener(tipo: string, f: (e: MessageEvent<string>) => void) {
    this.ouvintes.set(tipo, [...(this.ouvintes.get(tipo) ?? []), f]);
  }
  close() {
    this.fechada = true;
  }
  abrir() {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }
  falhar() {
    this.onerror?.(new Event('error'));
  }
  emitir(tipo: string, dados: unknown = {}, id = '') {
    for (const f of this.ouvintes.get(tipo) ?? []) {
      f(new MessageEvent(tipo, { data: JSON.stringify(dados), lastEventId: id }));
    }
  }
}

const sessaoAtiva = {
  etapa: 'ativa' as const,
  csrf: 'c',
  expiraEm: '2026-12-12T23:00:00.000Z',
  usuario: {
    id: 'u1',
    nome: 'Rita',
    email: 'r@h.com',
    perfis: ['enfermagem'],
    demonstracao: false,
  },
};

let fontes: FonteFalsa[];
const ultima = () => fontes.at(-1)!;

beforeEach(() => {
  vi.useFakeTimers();
  fontes = [];
  _configurarTempoReal((url) => {
    const f = new FonteFalsa(url);
    fontes.push(f);
    return f;
  });
  usarSessao(sessaoAtiva as never);
});
afterEach(() => {
  _configurarTempoReal();
  usarSessao(null);
  vi.useRealTimers();
});

describe('canal de tempo real (modo API)', () => {
  it('abre com a primeira tela, avisa a coleção e suspende a consulta de 30 s', () => {
    const avisos: string[][] = [];
    const sair = assinar((c) => avisos.push([...c]));
    expect(fontes).toHaveLength(1);
    expect(ultima().url).toBe('/api/v1/eventos');
    expect(estadoTempoReal()).toBe('conectando');
    ultima().abrir();
    expect(estadoTempoReal()).toBe('conectado');

    ultima().emitir('mudanca', { colecao: 'leitos', id: 'L1', versao: 2 }, 'abc-1');
    expect(avisos).toEqual([['leitos']]);
    ultima().emitir('mudanca', 'estranho', 'abc-2');
    ultima().emitir('recarregar', {}, 'abc-3');
    expect(avisos[1]).toEqual(
      expect.arrayContaining(['pacientes', 'consultas', 'leitos', 'lotes']),
    );

    // Conectado: a consulta de 30 s não avisa.
    vi.advanceTimersByTime(INTERVALO_RECARGA_MS);
    expect(avisos).toHaveLength(2);

    sair();
    expect(ultima().fechada).toBe(true);
    expect(estadoTempoReal()).toBe('desligado');
  });

  it('caiu: reconecta com espera crescente, pede o que perdeu e a consulta de 30 s volta', () => {
    const avisos: string[][] = [];
    const sair = assinar((c) => avisos.push([...c]));
    ultima().abrir();
    ultima().emitir('mudanca', { colecao: 'lotes' }, 'abc-7');

    ultima().falhar();
    expect(fontes[0]!.fechada).toBe(true);
    expect(estadoTempoReal()).toBe('conectando');
    vi.advanceTimersByTime(999);
    expect(fontes).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(fontes).toHaveLength(2);
    expect(ultima().url).toBe('/api/v1/eventos?desde=abc-7');

    ultima().falhar(); // segunda falha seguida: 2 s
    vi.advanceTimersByTime(1_999);
    expect(fontes).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(fontes).toHaveLength(3);
    ultima().falhar(); // 4 s
    vi.advanceTimersByTime(4_000);
    expect(fontes).toHaveLength(4);

    // Fora do canal, a reserva de 30 s avisa as telas operacionais.
    ultima().falhar();
    const antes = avisos.length;
    vi.advanceTimersByTime(INTERVALO_RECARGA_MS);
    expect(avisos.length).toBeGreaterThan(antes);

    // Voltou: a espera recomeça de 1 s.
    const f = fontes.at(-1)!;
    f.abrir();
    expect(estadoTempoReal()).toBe('conectado');
    f.falhar();
    vi.advanceTimersByTime(1_000);
    expect(fontes.at(-1)).not.toBe(f);
    sair();
  });

  it('renovar: reconecta na hora, do ponto em que parou', () => {
    const sair = assinar(() => {});
    ultima().abrir();
    ultima().emitir('mudanca', { colecao: 'leitos' }, 'abc-9');
    ultima().emitir('renovar');
    expect(fontes).toHaveLength(2);
    expect(fontes[0]!.fechada).toBe(true);
    expect(ultima().url).toBe('/api/v1/eventos?desde=abc-9');
    sair();
  });

  it('sessão terminou: fecha, avisa as telas (o 401 abre o login) e volta ao entrar de novo', () => {
    const avisos: string[][] = [];
    const sair = assinar((c) => avisos.push([...c]));
    ultima().abrir();
    ultima().emitir('sessao');
    expect(ultima().fechada).toBe(true);
    expect(estadoTempoReal()).toBe('desligado');
    expect(avisos).toHaveLength(1);
    vi.advanceTimersByTime(60_000);
    expect(fontes).toHaveLength(1); // não insiste sem sessão nova

    usarSessao({ ...sessaoAtiva, csrf: 'outro' } as never);
    expect(fontes).toHaveLength(2);
    // Sair (sessão nula) fecha.
    usarSessao(null);
    expect(ultima().fechada).toBe(true);
    sair();
  });

  it('sem sessão ativa não abre', () => {
    usarSessao(null);
    const sair = assinar(() => {});
    expect(fontes).toHaveLength(0);
    sair();
  });

  it('a faixa "Reconectando…" só aparece depois de 10 s fora', () => {
    const estados: string[] = [];
    const pararEstado = assinarEstadoTempoReal((e) => estados.push(e));
    render(<FaixaTempoReal />);
    const sair = assinar(() => {});
    ultima().abrir();
    ultima().falhar();
    act(() => vi.advanceTimersByTime(AVISO_RECONECTANDO_MS - 1));
    expect(screen.queryByText(ttr.reconectando)).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveTextContent(ttr.reconectando);
    expect(estados).toContain('reconectando');
    // Voltou: some.
    act(() => fontes.at(-1)!.abrir());
    expect(screen.queryByText(ttr.reconectando)).not.toBeInTheDocument();
    // Queda curta (menos de 10 s) não aparece.
    act(() => fontes.at(-1)!.falhar());
    act(() => vi.advanceTimersByTime(1_000));
    act(() => fontes.at(-1)!.abrir());
    act(() => vi.advanceTimersByTime(AVISO_RECONECTANDO_MS));
    expect(screen.queryByText(ttr.reconectando)).not.toBeInTheDocument();
    pararEstado();
    sair();
  });
});
