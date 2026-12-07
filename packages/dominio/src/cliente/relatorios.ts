/** Fase 36 (BL-40) — Cliente HTTP dos relatórios. A exportação é um arquivo: vem por endereço. */
import type { FiltrosRelatorio, FormatoExportacao, Relatorio, TipoRelatorio } from '../types';
import { criarChamada, type TransporteApi } from './cadastros';

/** Os filtros como query string (sem os vazios). */
export const consultaDoRelatorio = (f: FiltrosRelatorio): Record<string, string> =>
  Object.fromEntries(
    Object.entries(f).filter(([, v]) => v !== undefined && v !== '') as [string, string][],
  );

/** `/relatorios/leitos/exportar?formato=pdf&de=…` (relativo à base da API). */
export function caminhoDaExportacao(
  tipo: TipoRelatorio,
  f: FiltrosRelatorio,
  formato: FormatoExportacao,
): string {
  const busca = new URLSearchParams({ formato, ...consultaDoRelatorio(f) }).toString();
  return `/relatorios/${encodeURIComponent(tipo)}/exportar?${busca}`;
}

export function criarClienteRelatorios(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  return {
    gerar: (tipo: TipoRelatorio, f: FiltrosRelatorio) =>
      chamar<Relatorio>({
        metodo: 'GET',
        caminho: `/relatorios/${encodeURIComponent(tipo)}`,
        consulta: consultaDoRelatorio(f),
      }),
  };
}

export type ClienteRelatorios = ReturnType<typeof criarClienteRelatorios>;
