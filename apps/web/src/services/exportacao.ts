/**
 * Fase 47 (BL-16.3) — "Exportar" nas listas, com os filtros da tela. No navegador o arquivo é gerado
 * aqui (não há login, o CPF sai completo); no modo API vem do servidor, que oculta o documento de
 * quem não pode ver o CPF e registra a exportação na auditoria.
 */
import type { FiltrosExportacao } from '@medicore/dominio/cliente/importacao';
import type { ArquivoCsv, ListaExportacao } from '@medicore/dominio/types/importacao';
import { repoMedicos, repoPacientes } from './colecoes';
import { listarConsultas } from './consultas';
import { listarMedicos } from './medicos';
import { listarPacientes } from './pacientes';

/** O arquivo, com a indicação de que a exportação foi registrada (só no modo API). */
export type ListaBaixada = ArquivoCsv & { auditado: boolean };

/** Todas as linhas da lista (sem a paginação da tela). */
const TODAS = { pagina: 1, porPagina: Number.MAX_SAFE_INTEGER };

export async function exportarLista<L extends ListaExportacao>(
  lista: L,
  filtros: FiltrosExportacao[L],
): Promise<ListaBaixada> {
  const csv = await import('@medicore/dominio/importacao/exportar');
  if (lista === 'pacientes') {
    const f = filtros as FiltrosExportacao['pacientes'];
    const ids = (await listarPacientes({ ...f, ...TODAS })).itens.map((r) => r.id);
    const ps = ids.flatMap((id) => repoPacientes.obter(id) ?? []);
    return { ...csv.pacientesEmCsv(ps, { verCpf: true }), auditado: false };
  }
  if (lista === 'medicos') {
    const f = filtros as FiltrosExportacao['medicos'];
    const ids = (await listarMedicos({ ...f, ...TODAS })).itens.map((r) => r.id);
    const ms = ids.flatMap((id) => repoMedicos.obter(id) ?? []);
    return { ...csv.medicosEmCsv(ms), auditado: false };
  }
  const f = filtros as FiltrosExportacao['consultas'];
  return { ...csv.consultasEmCsv(await listarConsultas(f)), auditado: false };
}
