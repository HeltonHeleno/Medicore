/**
 * Fase 42 (42.T.1, BL-06) — Tempo real com **dois navegadores** (dois contextos, duas sessões):
 * o que um grava aparece na tela aberta do outro em menos de 3 s, sem recarregar — a fila da
 * emergência, o mapa de leitos e o estoque. A reserva de 30 s (D26) não dá esse tempo: quem traz
 * é o canal (`GET /api/v1/eventos`).
 */
import type { Browser, Page } from '@playwright/test';
import {
  abrir,
  AGORA,
  entrarComo,
  expect,
  gravarDireto,
  ler,
  modoApi,
  registrarChegadaSemIdentificacao,
  test,
} from './fixtures.ts';

const EM_TEMPO_REAL = { timeout: 3_000 };

/** O outro navegador: contexto e sessão próprios (Enfermagem), relógio igual ao do teste. */
async function outroNavegador(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const contexto = await browser.newContext({ baseURL, locale: 'pt-BR' });
  const pagina = await contexto.newPage();
  await pagina.clock.install({ time: AGORA });
  await entrarComo(pagina, 'enfermagem');
  return pagina;
}

/** O canal desta página está aberto (a API já registra a assinatura). */
const canalAberto = (pagina: Page) =>
  pagina.waitForResponse((r) => r.url().includes('/api/v1/eventos') && r.status() === 200);

test.describe('dois navegadores', () => {
  test.skip(!modoApi, 'O canal de tempo real é do modo API (no navegador, as abas já se avisam).');

  test('a chegada na emergência aparece na fila do outro em < 3 s', async ({
    page,
    browser,
  }, info) => {
    const outro = await outroNavegador(browser, info.project.use.baseURL);
    const aberto = canalAberto(outro);
    await abrir(outro, '/emergencia');
    await aberto;

    const { numero } = await registrarChegadaSemIdentificacao(page, 'Tempo real, camisa azul');
    const gravou = Date.now();
    await expect(outro.locator(`[data-atendimento="${numero}"]`)).toBeVisible(EM_TEMPO_REAL);
    expect(Date.now() - gravou).toBeLessThan(3_000);
    await outro.context().close();
  });

  test('o leito bloqueado por outra pessoa muda no mapa em < 3 s', async ({
    page,
    browser,
  }, info) => {
    await abrir(page, '/');
    const leito = (
      await ler<{ id: string; codigo: string; status: string; setorId: string }>(page, 'leitos')
    ).find((l) => l.status === 'livre' && l.setorId === 'enfermaria')!;
    const outro = await outroNavegador(browser, info.project.use.baseURL);
    const aberto = canalAberto(outro);
    await abrir(outro, `/leitos?setor=${leito.setorId}`);
    await aberto;
    const cartao = outro.locator(`[data-leito="${leito.codigo}"]`).getByRole('link').first();
    await expect(cartao).toHaveAccessibleName(/Livre/);

    // "Outra pessoa" grava direto no banco (sem passar por esta tela).
    await gravarDireto<{ id: string; status: string }>(page, 'leitos', (todos) =>
      todos.map((l) =>
        l.id === leito.id
          ? {
              ...l,
              status: 'bloqueado',
              desde: AGORA.toISOString(),
              bloqueio: { motivo: 'Manutenção', em: AGORA.toISOString(), autor: 'Teste' },
            }
          : l,
      ),
    );
    await expect(cartao).toHaveAccessibleName(/Bloqueado/, EM_TEMPO_REAL);
    await outro.context().close();
  });

  test('o medicamento renomeado aparece no estoque do outro em < 3 s', async ({
    page,
    browser,
  }, info) => {
    const outro = await outroNavegador(browser, info.project.use.baseURL);
    const aberto = canalAberto(outro);
    await abrir(outro, '/farmacia');
    await aberto;
    await abrir(page, '/');
    const [primeiro] = await ler<{ id: string; nome: string }>(page, 'medicamentos');
    const novo = 'Aaa Tempo Real';
    await gravarDireto<{ id: string; nome: string }>(page, 'medicamentos', (todos) =>
      todos.map((m) => (m.id === primeiro!.id ? { ...m, nome: novo } : m)),
    );
    await expect(outro.getByRole('main').getByText(novo).first()).toBeVisible(EM_TEMPO_REAL);
    await outro.context().close();
  });
});
