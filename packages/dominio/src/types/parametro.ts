/**
 * Fase 38 (BL-50, D43) — Parâmetros do sistema: o que a API devolve e recebe. As definições
 * (grupo, unidade, padrão e faixa) ficam em `config/parametros.ts`.
 */

/** Os valores em vigor de cada chave (as que ninguém mudou vêm com o padrão). */
export interface ParametrosEmVigor {
  valores: Record<string, number>;
  /** Quando o último foi mudado (ISO), ou `null` se todos estão no padrão. */
  atualizadoEm: string | null;
}

/**
 * Alterar: os valores novos e, para cada um, o valor que a tela mostrava (`de`). Se outra pessoa
 * mudou o mesmo parâmetro no meio tempo, a gravação é recusada (412) em vez de sobrescrever.
 */
export interface AlteracaoParametros {
  mudancas: { chave: string; de: number; para: number }[];
}

/** Uma linha do histórico (BL-50.3): quem mudou, de quanto para quanto e quando. */
export interface MudancaParametro {
  id: string;
  chave: string;
  de: number;
  para: number;
  em: string;
  usuarioNome: string;
}
