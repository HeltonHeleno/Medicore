/**
 * Fase 36 (BL-40, D41, R-RL1) — Relatórios no servidor: lê só as coleções de cada tipo (as consultas
 * do período e as movimentações desde o início dele) e gera com a mesma função do navegador
 * (`@medicore/dominio/relatorios`). Roda numa leitura (`REPEATABLE READ READ ONLY`): todos os
 * números são do mesmo instante.
 */
import {
  COLECOES_DO_TIPO,
  gerarRelatorio,
  periodoDoRelatorio,
  type DadosRelatorio,
} from '@medicore/dominio/relatorios/index';
import type { FiltrosRelatorio, Relatorio, TipoRelatorio } from '@medicore/dominio/types';
import { tabelaCid } from '@medicore/dominio/utils/cid10-registro';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, gte, lt } from 'drizzle-orm';
import { consultas, lembretes, movimentacoes } from '../../banco/esquema';
import {
  repoAtendimentos,
  repoConsultas,
  repoDispensacoes,
  repoInternacoes,
  repoLeitos,
  repoLembretes,
  repoLotes,
  repoMedicamentos,
  repoMedicos,
  repoMovimentacoes,
  repoSetores,
  repoSolicitacoes,
} from './repos';

const iso = (ms: number) => new Date(ms).toISOString();

export function gerarRelatorioDoBanco(tipo: TipoRelatorio, filtros: FiltrosRelatorio): Relatorio {
  const momento = agora();
  const p = periodoDoRelatorio(filtros, momento);
  const precisa = new Set(COLECOES_DO_TIPO[tipo]);
  const d: Partial<DadosRelatorio> = {};
  if (precisa.has('setores')) d.setores = repoSetores.todos();
  if (precisa.has('leitos')) d.leitos = repoLeitos.todos();
  if (precisa.has('internacoes')) d.internacoes = repoInternacoes.todos();
  if (precisa.has('solicitacoes')) d.solicitacoes = repoSolicitacoes.todos();
  if (precisa.has('atendimentos')) d.atendimentos = repoAtendimentos.todos();
  if (precisa.has('medicamentos')) d.medicamentos = repoMedicamentos.todos();
  if (precisa.has('lotes')) d.lotes = repoLotes.todos();
  if (precisa.has('dispensacoes')) d.dispensacoes = repoDispensacoes.todos();
  if (precisa.has('medicos')) d.medicos = repoMedicos.todos();
  if (precisa.has('consultas')) {
    d.consultas = repoConsultas.onde(
      `relatorio:${p.inicio}:${p.fim}`,
      () => and(gte(consultas.inicio, iso(p.inicio)), lt(consultas.inicio, iso(p.fim)))!,
      (c) => {
        const t = new Date(c.inicio).getTime();
        return t >= p.inicio && t < p.fim;
      },
    );
  }
  if (precisa.has('lembretes')) {
    // Fase 46 (46.4.1): os lembretes das consultas do período.
    d.lembretes = repoLembretes.onde(
      `relatorio:lembretes:${p.inicio}:${p.fim}`,
      () =>
        and(
          gte(lembretes.inicioConsulta, iso(p.inicio)),
          lt(lembretes.inicioConsulta, iso(p.fim)),
        )!,
      (l) => {
        const t = new Date(l.inicioConsulta).getTime();
        return t >= p.inicio && t < p.fim;
      },
    );
  }
  if (precisa.has('movimentacoes')) {
    // As de depois do período também: entram no saldo final dos controlados (M28).
    d.movimentacoes = repoMovimentacoes.onde(
      `relatorio:desde:${p.inicio}`,
      () => gte(movimentacoes.em, iso(p.inicio)),
      (m) => new Date(m.em).getTime() >= p.inicio,
    );
  }
  return gerarRelatorio(tipo, filtros, d, momento, {
    ...(tipo === 'diagnosticos' ? { tabelaCid: tabelaCid() } : {}),
  });
}
