/**
 * Fase 42 (BL-06.3) — Aviso sonoro opcional no sino: só com a preferência ligada, só para o
 * vermelho novo e o pedido de leito novo, nunca na primeira carga. E os bipes do Web Audio.
 */
import type { ListaNotificacoes, NotificacaoDoUsuario } from '@medicore/dominio/types';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SinoNotificacoes from '../components/notificacoes/SinoNotificacoes';
import { pedeSom } from '../components/notificacoes/som';
import { CHAVE_PREFERENCIAS } from '../components/perfil/preferencias-locais';

let lista: ListaNotificacoes | null = null;
vi.mock('../hooks/useNotificacoes', () => ({
  useNotificacoes: () => ({ data: lista, carregando: false, erro: null, recarregar: () => {} }),
  avisarMudancaNotificacoes: () => {},
}));
const tocar = vi.hoisted(() => vi.fn());
vi.mock('../components/notificacoes/som', async (original) => ({
  ...(await original<typeof import('../components/notificacoes/som')>()),
  tocarAviso: tocar,
}));

const item = (chave: string, prioridade: 'alta' | 'media' = 'alta'): NotificacaoDoUsuario => ({
  chave,
  grupo: chave.startsWith('pedido') ? 'pedidos_leito' : 'emergencia',
  prioridade,
  titulo: chave,
  desde: '2026-12-12T10:00:00.000Z',
  link: '/',
  obrigatoria: prioridade === 'alta',
  lida: false,
});
const com = (...itens: NotificacaoDoUsuario[]): ListaNotificacoes => ({
  itens,
  naoLidas: itens.length,
});

function montar() {
  const r = render(
    <MemoryRouter>
      <SinoNotificacoes classeBotao="" />
    </MemoryRouter>,
  );
  return (novo: ListaNotificacoes) => {
    lista = novo;
    r.rerender(
      <MemoryRouter>
        <SinoNotificacoes classeBotao="" />
      </MemoryRouter>,
    );
  };
}

beforeEach(() => {
  tocar.mockClear();
  localStorage.clear();
  lista = com(item('alerta-vermelho-a1'));
});

describe('aviso sonoro do sino', () => {
  it('desligado por padrão: nada toca', () => {
    const mudar = montar();
    mudar(com(item('alerta-vermelho-a1'), item('alerta-vermelho-a2')));
    expect(tocar).not.toHaveBeenCalled();
  });

  it('ligado: toca com o vermelho novo e o pedido novo; não na primeira carga nem nos outros', () => {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify({ somAlertas: true }));
    const mudar = montar();
    expect(tocar).not.toHaveBeenCalled(); // primeira carga
    mudar(com(item('alerta-vermelho-a1'), item('alerta-prazo-a3')));
    expect(tocar).not.toHaveBeenCalled(); // prazo: só o anúncio escrito
    mudar(com(item('alerta-vermelho-a1'), item('alerta-prazo-a3'), item('pedido-s1', 'media')));
    expect(tocar).toHaveBeenCalledTimes(1);
    mudar(com(item('alerta-vermelho-a1'), item('alerta-vermelho-a4')));
    expect(tocar).toHaveBeenCalledTimes(2);
    // O mesmo de novo: já visto.
    mudar(com(item('alerta-vermelho-a4')));
    expect(tocar).toHaveBeenCalledTimes(2);
  });

  it('quais avisos pedem som', () => {
    expect(pedeSom('alerta-vermelho-a1')).toBe(true);
    expect(pedeSom('pedido-s1')).toBe(true);
    expect(pedeSom('alerta-laranja-a1')).toBe(false);
    expect(pedeSom('estoque-m1-baixo')).toBe(false);
  });
});

describe('os bipes (Web Audio)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('dois osciladores; contexto suspenso é retomado', async () => {
    const { tocarAviso: tocarDeVerdade } = await vi.importActual<
      typeof import('../components/notificacoes/som')
    >('../components/notificacoes/som');
    const osciladores: { start: ReturnType<typeof vi.fn> }[] = [];
    const resume = vi.fn(async () => {});
    class ContextoFalso {
      state = 'suspended';
      currentTime = 0;
      destination = {};
      resume = resume;
      createOscillator() {
        const o = {
          frequency: { value: 0 },
          connect: (x: unknown) => x,
          start: vi.fn(),
          stop: vi.fn(),
        };
        osciladores.push(o);
        return o;
      }
      createGain() {
        return {
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: (x: unknown) => x,
        };
      }
    }
    vi.stubGlobal('AudioContext', ContextoFalso);
    tocarDeVerdade();
    expect(osciladores).toHaveLength(2);
    expect(resume).toHaveBeenCalled();
    expect(osciladores.every((o) => o.start.mock.calls.length === 1)).toBe(true);
  });
});
