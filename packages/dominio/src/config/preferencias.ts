/**
 * Fase 39 (BL-51.4) — Preferências do usuário: tema, página inicial, densidade das tabelas e idioma.
 * Fase 42 (BL-06.3): aviso sonoro opcional (vermelho na fila, pedido de leito novo), desligado.
 * No modo API ficam na conta (seguem o usuário, não o navegador); no modo navegador, no próprio
 * navegador. O idioma só tem o português até a Fase 64 (BL-52).
 */
export const TEMAS = ['sistema', 'claro', 'escuro'] as const;
export type TemaPreferido = (typeof TEMAS)[number];

export const DENSIDADES = ['confortavel', 'compacta'] as const;
export type Densidade = (typeof DENSIDADES)[number];

export const IDIOMAS = ['pt-BR'] as const;
export type Idioma = (typeof IDIOMAS)[number];

/** As páginas que podem abrir depois de entrar (todas de leitura). */
export const PAGINAS_INICIAIS = [
  '/',
  '/pacientes',
  '/medicos',
  '/consultas',
  '/leitos',
  '/emergencia',
  '/farmacia',
  '/relatorios',
  '/notificacoes',
] as const;
export type PaginaInicial = (typeof PAGINAS_INICIAIS)[number];

export interface Preferencias {
  tema: TemaPreferido;
  paginaInicial: PaginaInicial;
  densidade: Densidade;
  idioma: Idioma;
  /** Fase 42 (BL-06.3): toca um aviso curto com o vermelho novo e o pedido de leito novo. */
  somAlertas: boolean;
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  tema: 'sistema',
  paginaInicial: '/',
  densidade: 'confortavel',
  idioma: 'pt-BR',
  somAlertas: false,
};

const um = <T extends string>(lista: readonly T[], v: unknown, padrao: T): T =>
  typeof v === 'string' && (lista as readonly string[]).includes(v) ? (v as T) : padrao;

/** O que veio do banco ou do armazenamento, completado com os padrões (valor estranho é ignorado). */
export function normalizarPreferencias(valor: unknown): Preferencias {
  const v = (typeof valor === 'object' && valor !== null ? valor : {}) as Record<string, unknown>;
  return {
    tema: um(TEMAS, v.tema, PREFERENCIAS_PADRAO.tema),
    paginaInicial: um(PAGINAS_INICIAIS, v.paginaInicial, PREFERENCIAS_PADRAO.paginaInicial),
    densidade: um(DENSIDADES, v.densidade, PREFERENCIAS_PADRAO.densidade),
    idioma: um(IDIOMAS, v.idioma, PREFERENCIAS_PADRAO.idioma),
    somAlertas: typeof v.somAlertas === 'boolean' ? v.somAlertas : PREFERENCIAS_PADRAO.somAlertas,
  };
}
