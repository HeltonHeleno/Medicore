/**
 * Fase 50 (BL-31, D53) — Painel de chamada no modo navegador: a TV lê os atendimentos deste
 * navegador (outra aba avisa pelo repositório). Sem login, não há token de dispositivo nem TVs
 * cadastradas (isso é do modo API, `api/painel-chamada.ts`).
 */
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import type { DispositivoPainel, PainelChamada } from '@medicore/dominio/types/painel-chamada';
import { atendimentoDoPainel, painelChamada } from '@medicore/dominio/utils/painel-chamada';
import { agora } from '@medicore/dominio/utils/relogio';
import { repoAtendimentos } from './colecoes-operacoes';
import { executar } from './infra';
import { NOMES_OPERACOES } from './nomes-colecoes-operacoes';
import { assinar } from './repositorio';

/** No navegador a TV não precisa de link: abre direto. */
export const PAINEL_COM_TOKEN = false;

export const ligarPainel = async (_token: string): Promise<{ nome: string }> => ({ nome: '' });

export const obterPainelChamada = (): Promise<PainelChamada> =>
  executar(() => {
    const momento = agora();
    return painelChamada(
      repoAtendimentos.todos().filter((a) => atendimentoDoPainel(a, momento)),
      momento,
    );
  });

/**
 * Chama `aoMudar` quando os atendimentos mudam (e a cada minuto, para a espera média andar).
 * Devolve a função para parar.
 */
export function acompanharPainel(
  aoMudar: () => void,
  _aoPerder: (erro: unknown) => void,
): () => void {
  const sair = assinar((colecoes) => {
    if (colecoes.has(NOMES_OPERACOES.atendimentos)) aoMudar();
  });
  const relogio = setInterval(aoMudar, 60_000);
  return () => {
    sair();
    clearInterval(relogio);
  };
}

const soNoServidor = async (): Promise<never> => {
  throw new Error(tpc.soModoApi);
};
export const listarPaineis = async (): Promise<DispositivoPainel[]> => [];
export const criarPainel: (nome: string) => Promise<{ painel: DispositivoPainel; token: string }> =
  soNoServidor;
export const revogarPainel: (id: string) => Promise<DispositivoPainel> = soNoServidor;
