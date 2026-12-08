/** Fase 38 (BL-50) — Cliente HTTP dos parâmetros do sistema. */
import type { AlteracaoParametros, MudancaParametro, ParametrosEmVigor } from '../types';
import { criarChamada, type TransporteApi } from './cadastros';

export function criarClienteParametros(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  return {
    emVigor: () => chamar<ParametrosEmVigor>({ metodo: 'GET', caminho: '/parametros' }),
    alterar: (entrada: AlteracaoParametros) =>
      chamar<ParametrosEmVigor>({ metodo: 'PUT', caminho: '/parametros', corpo: entrada }),
    historico: (chave?: string) =>
      chamar<{ itens: MudancaParametro[] }>({
        metodo: 'GET',
        caminho: '/parametros/historico',
        consulta: { chave },
      }),
  };
}

export type ClienteParametros = ReturnType<typeof criarClienteParametros>;
