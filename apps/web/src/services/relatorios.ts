/**
 * Fase 36 (BL-40, D41) — Relatórios no modo navegador: lê as coleções do próprio navegador e gera
 * com a mesma função da API (`@medicore/dominio/relatorios`). A exportação (CSV, XLSX, PDF) é
 * carregada só ao clicar em "Baixar". No modo API, `services/api/relatorios.ts` toma o lugar.
 */
import {
  COLECOES_DO_TIPO,
  gerarRelatorio as gerar,
  type DadosRelatorio,
} from '@medicore/dominio/relatorios/index';
import type {
  ArquivoRelatorio,
  FiltrosRelatorio,
  FormatoExportacao,
  Relatorio,
  TipoRelatorio,
} from '@medicore/dominio/types';
import { tabelaCid } from '@medicore/dominio/utils/cid10-registro';
import { agora } from '@medicore/dominio/utils/relogio';
import { garantirTabelaCid } from './cid10';
import { repoConsultas, repoMedicos } from './colecoes';
import {
  repoAtendimentos,
  repoDispensacoes,
  repoInternacoes,
  repoLeitos,
  repoLotes,
  repoMedicamentos,
  repoMovimentacoes,
  repoSetores,
  repoSolicitacoes,
} from './colecoes-operacoes';
import { executar } from './infra';

const LEITORES: { [K in keyof DadosRelatorio]: () => DadosRelatorio[K] } = {
  setores: () => repoSetores.todos(),
  leitos: () => repoLeitos.todos(),
  internacoes: () => repoInternacoes.todos(),
  solicitacoes: () => repoSolicitacoes.todos(),
  atendimentos: () => repoAtendimentos.todos(),
  medicamentos: () => repoMedicamentos.todos(),
  lotes: () => repoLotes.todos(),
  movimentacoes: () => repoMovimentacoes.todos(),
  dispensacoes: () => repoDispensacoes.todos(),
  medicos: () => repoMedicos.todos(),
  consultas: () => repoConsultas.todos(),
  // Fase 46: os lembretes são enviados pelo servidor; no navegador, nenhum.
  lembretes: () => [],
};

/** BL-40.1–40.5: o relatório na tela. */
export async function gerarRelatorio(
  tipo: TipoRelatorio,
  filtros: FiltrosRelatorio,
): Promise<Relatorio> {
  if (tipo === 'diagnosticos') await garantirTabelaCid();
  return executar(() => {
    const d: Partial<Record<keyof DadosRelatorio, unknown>> = {};
    for (const c of COLECOES_DO_TIPO[tipo] ?? []) d[c] = LEITORES[c]();
    return gerar(tipo, filtros, d as Partial<DadosRelatorio>, agora(), {
      ...(tipo === 'diagnosticos' ? { tabelaCid: tabelaCid() } : {}),
    });
  });
}

/** O arquivo vem com a indicação de que a exportação foi registrada (só no modo API). */
export type ArquivoBaixado = ArquivoRelatorio & { auditado: boolean };

/** BL-40.6: o relatório em CSV, XLSX ou PDF. */
export async function baixarRelatorio(
  tipo: TipoRelatorio,
  filtros: FiltrosRelatorio,
  formato: FormatoExportacao,
): Promise<ArquivoBaixado> {
  const [r, { exportarRelatorio }] = await Promise.all([
    gerarRelatorio(tipo, filtros),
    import('@medicore/dominio/relatorios/exportar/index'),
  ]);
  return { ...exportarRelatorio(r, formato), auditado: false };
}
