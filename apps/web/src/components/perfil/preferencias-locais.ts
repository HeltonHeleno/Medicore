/**
 * Fase 39 (BL-51.4) — Aplicar as preferências neste navegador: tema, densidade e página inicial.
 * Fica no pacote inicial (é pequeno) para a densidade valer já na primeira pintura.
 *
 * O navegador guarda as preferências em vigor (`medicore-preferencias`). No modo API elas vêm da
 * conta: quando mudam (outro navegador, ou a tela "Meu perfil"), o tema da conta passa a valer; se
 * não mudaram, o botão de tema do cabeçalho continua valendo depois de recarregar.
 */
import {
  normalizarPreferencias,
  type Preferencias,
  type TemaPreferido,
} from '@medicore/dominio/config/preferencias';
import { CHAVE_TEMA, EVENTO_TEMA } from '../../hooks/useTheme';

export const CHAVE_PREFERENCIAS = 'medicore-preferencias';
/** A página inicial já foi aberta nesta aba (só redireciona uma vez). */
const CHAVE_INICIO = 'medicore-inicio';

export function lerPreferenciasLocais(): Preferencias {
  try {
    return normalizarPreferencias(JSON.parse(localStorage.getItem(CHAVE_PREFERENCIAS) ?? '{}'));
  } catch {
    return normalizarPreferencias({});
  }
}

export function aplicarDensidade(p: Pick<Preferencias, 'densidade'>): void {
  if (p.densidade === 'compacta') document.documentElement.dataset.densidade = 'compacta';
  else delete document.documentElement.dataset.densidade;
}

export function aplicarTema(tema: TemaPreferido): void {
  try {
    if (tema === 'sistema') localStorage.removeItem(CHAVE_TEMA);
    else localStorage.setItem(CHAVE_TEMA, tema === 'escuro' ? 'dark' : 'light');
  } catch {
    /* armazenamento indisponível */
  }
  window.dispatchEvent(new Event(EVENTO_TEMA));
}

/** Grava e aplica (tema e densidade). */
export function aplicarPreferencias(p: Preferencias): void {
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(p));
  } catch {
    /* armazenamento indisponível */
  }
  aplicarTema(p.tema);
  aplicarDensidade(p);
}

/** Modo API: as preferências da conta. Só reaplica o tema quando elas mudaram. */
export function sincronizarComConta(daConta: Preferencias): void {
  const locais = localStorage.getItem(CHAVE_PREFERENCIAS);
  // Igual ao que já vale aqui, ou a conta nunca escolheu um tema e este navegador ainda não tinha
  // as preferências dela: o tema do botão do cabeçalho continua.
  const manterTema =
    locais === JSON.stringify(daConta) || (locais === null && daConta.tema === 'sistema');
  if (!manterTema) return aplicarPreferencias(daConta);
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(daConta));
  } catch {
    /* armazenamento indisponível */
  }
  aplicarDensidade(daConta);
}

/**
 * A página inicial (BL-51.4): ao abrir o app no Painel pela primeira vez nesta aba, vai para a
 * preferida. Depois disso, o Painel abre normalmente.
 */
export function destinoInicial(caminho: string, p: Preferencias): string | null {
  let jaAbriu = false;
  try {
    jaAbriu = sessionStorage.getItem(CHAVE_INICIO) === '1';
    sessionStorage.setItem(CHAVE_INICIO, '1');
  } catch {
    return null;
  }
  return !jaAbriu && caminho === '/' && p.paginaInicial !== '/' ? p.paginaInicial : null;
}
