/** Segunda primeiro (como na agenda); domingo no fim. */
export const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] as const;

/** Caminho de um campo de janela, igual ao do erro do esquema (e ao id do `ResumoErros`). */
export const caminhoJanela = (dia: number, i: number, campo: 'inicio' | 'fim') =>
  `disponibilidade.semana.${dia}.${i}.${campo}`;
