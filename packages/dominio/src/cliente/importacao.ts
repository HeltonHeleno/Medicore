/** Fase 47 (BL-16) — Cliente HTTP da importação. As exportações são arquivos: vêm por endereço. */
import type { FiltrosAgenda, FiltrosMedicos, FiltrosPacientes } from '../types';
import type {
  ListaExportacao,
  PreviaImportacao,
  ResultadoImportacao,
  TipoImportacao,
} from '../types/importacao';
import { criarChamada, type TransporteApi } from './cadastros';

export type FiltrosExportacao = {
  pacientes: FiltrosPacientes;
  medicos: FiltrosMedicos;
  consultas: FiltrosAgenda;
};

/** `/exportacao/pacientes?busca=…` (relativo à base da API), sem os filtros vazios. */
export function caminhoDaExportacaoLista<L extends ListaExportacao>(
  lista: L,
  filtros: FiltrosExportacao[L],
): string {
  const pares = Object.entries(filtros)
    .filter(([, v]) => v !== undefined && v !== '' && v !== false)
    .map(([k, v]) => [k, String(v)] as [string, string]);
  const busca = new URLSearchParams(pares).toString();
  return `/exportacao/${lista}${busca ? `?${busca}` : ''}`;
}

export function criarClienteImportacao(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  return {
    previaImportacao: (tipo: TipoImportacao, conteudo: string) =>
      chamar<PreviaImportacao>({
        metodo: 'POST',
        caminho: `/importacao/${tipo}/previa`,
        corpo: { conteudo },
      }),
    importarCadastros: (tipo: TipoImportacao, conteudo: string) =>
      chamar<ResultadoImportacao>({
        metodo: 'POST',
        caminho: `/importacao/${tipo}`,
        corpo: { conteudo },
      }),
  };
}
