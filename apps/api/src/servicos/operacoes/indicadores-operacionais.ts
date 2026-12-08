/**
 * Indicadores dos módulos operacionais para o Painel e para as telas (A12, A13, A14).
 * Só leitura. As funções `calcular*` são puras (recebem os dados) e são testadas assim;
 * as públicas leem os repositórios. O Painel carrega este arquivo sob demanda (D20).
 *
 * Fase 26: cópia de `apps/web/src/services/indicadores-operacionais.ts` (que continua em uso no navegador até a
 * Fase 27), rodando sobre a unidade de trabalho da API (`unidade.ts`, R-API3). Mudou só o que é do
 * servidor: as leituras de tabelas que crescem sempre (consultas, movimentações) e a versão atual no 412.
 */
import { to } from '@medicore/dominio/i18n/pt-BR/operacoes';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type {
  AlertaOperacional,
  Internacao,
  Lote,
  Medicamento,
  PeriodoInternacao,
  PontoInternacao,
  ResumoEstoque,
  ResumoMensal,
} from '@medicore/dominio/types';
import {
  dataDoInstante,
  diaDaSemana,
  diferencaDias,
  hojeNoFuso,
  somarDias,
} from '@medicore/dominio/utils/datas';
import { disponivelDe } from '@medicore/dominio/utils/fefo';
import { agora } from '@medicore/dominio/utils/relogio';
import { diasParaVencer, estaVencido } from '@medicore/dominio/utils/tempos';
import { repoPacientes } from './repos';
import {
  repoAtendimentos,
  repoInternacoes,
  repoLeitos,
  repoLotes,
  repoMedicamentos,
  repoResumos,
  repoSetores,
  repoSolicitacoes,
} from './repos';
import {
  calcularIndicadoresEmergencia,
  calcularIndicadoresLeitos,
  type IndicadoresEmergencia,
  type IndicadoresLeitos,
} from '@medicore/dominio/utils/indicadores-operacionais';
import { calcularAlertas } from '@medicore/dominio/utils/alertas-operacionais';
import { executar } from './repos';
import { parametro } from '@medicore/dominio/config/registro-parametros';

const o = to;

// ─────────── leitos e emergência (A13, A14): no domínio desde a Fase 36 (R-RL1) ───────────

export {
  calcularIndicadoresEmergencia,
  calcularIndicadoresLeitos,
  type IndicadoresEmergencia,
  type IndicadoresLeitos,
  type OcupacaoSetor,
} from '@medicore/dominio/utils/indicadores-operacionais';

// ─────────── alertas (A12): no domínio desde a Fase 37 (D42) ───────────

export { calcularAlertas, type DadosAlertas } from '@medicore/dominio/utils/alertas-operacionais';

// ───────────────────────── série de internações (A14) ─────────────────────────

export function calcularSerieInternacoes(
  internacoes: readonly Internacao[],
  resumos: readonly ResumoMensal[],
  periodo: PeriodoInternacao,
  momento: Date,
): PontoInternacao[] {
  const hoje = dataDoInstante(momento);
  const vivas = internacoes.filter((i) => !i.arquivado).map((i) => dataDoInstante(i.inicio));
  const naData = (dia: string) => vivas.filter((d) => d === dia).length;
  if (periodo === 'semana') {
    return Array.from({ length: 7 }, (_, k) => {
      const dia = somarDias(hoje, k - 6);
      return { rotulo: t.diasSemanaCurto[diaDaSemana(dia)], valor: naData(dia) };
    });
  }
  if (periodo === 'mes') {
    return Array.from({ length: 4 }, (_, k) => {
      const ini = somarDias(hoje, -27 + 7 * k);
      return {
        rotulo: o.semanaN(k + 1),
        valor: vivas.filter((d) => diferencaDias(ini, d) >= 0 && diferencaDias(ini, d) < 7).length,
      };
    });
  }
  const [ano, mes] = hoje.split('-').map(Number);
  const porMes = new Map(resumos.map((r) => [r.id, r.internacoes]));
  return Array.from({ length: 12 }, (_, k) => {
    const total = ano * 12 + (mes - 1) - 11 + k;
    const id = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
    return {
      rotulo: o.mesesCurtos[total % 12],
      valor: (porMes.get(id) ?? 0) + vivas.filter((d) => d.startsWith(id)).length,
    };
  });
}

// ───────────────────────── estoque (R-F6) ─────────────────────────

export function calcularResumoEstoque(
  medicamentos: readonly Medicamento[],
  lotes: readonly Lote[],
  hoje: string,
): ResumoEstoque {
  let baixo = 0;
  let zerado = 0;
  for (const m of medicamentos.filter((x) => x.ativo)) {
    const disponivel = disponivelDe(
      lotes.filter((l) => l.medicamentoId === m.id),
      hoje,
    );
    if (disponivel === 0) zerado++;
    else if (disponivel <= m.estoqueMinimo) baixo++;
  }
  const comSaldo = lotes.filter((l) => l.quantidadeAtual > 0);
  return {
    baixo,
    zerado,
    vencendo: comSaldo.filter(
      (l) =>
        !estaVencido(l.validade, hoje) &&
        diasParaVencer(l.validade, hoje) <= parametro('farmacia.vencendoDias'),
    ).length,
    vencidos: comSaldo.filter((l) => estaVencido(l.validade, hoje)).length,
  };
}

// ───────────────────────── leitura pública ─────────────────────────

export interface IndicadoresOperacionais {
  leitos: IndicadoresLeitos;
  emergencia: IndicadoresEmergencia;
  estoque: ResumoEstoque;
  alertas: AlertaOperacional[];
}

const pacientesPorId = () => new Map(repoPacientes.todos().map((p) => [p.id, p]));

export const obterIndicadoresOperacionais = (): IndicadoresOperacionais =>
  executar(() => {
    const momento = agora();
    const leitos = repoLeitos.todos();
    const atendimentos = repoAtendimentos.todos();
    const solicitacoes = repoSolicitacoes.todos();
    return {
      leitos: calcularIndicadoresLeitos(
        {
          leitos,
          internacoes: repoInternacoes.todos(),
          solicitacoes,
          setores: repoSetores.todos(),
        },
        momento,
      ),
      emergencia: calcularIndicadoresEmergencia(atendimentos, momento),
      estoque: calcularResumoEstoque(repoMedicamentos.todos(), repoLotes.todos(), hojeNoFuso()),
      alertas: calcularAlertas(
        {
          leitos,
          atendimentos,
          solicitacoes,
          pacientes: pacientesPorId(),
          setores: repoSetores.todos(),
        },
        momento,
      ),
    };
  });

/** Só os indicadores de leitos (resumo do mapa, 17.2). */
export const obterIndicadoresLeitos = (): IndicadoresLeitos =>
  executar(() =>
    calcularIndicadoresLeitos(
      {
        leitos: repoLeitos.todos(),
        internacoes: repoInternacoes.todos(),
        solicitacoes: repoSolicitacoes.todos(),
        setores: repoSetores.todos(),
      },
      agora(),
    ),
  );

/** Só os indicadores da emergência (resumo da fila, 18.2). */
export const obterIndicadoresEmergencia = (): IndicadoresEmergencia =>
  executar(() => calcularIndicadoresEmergencia(repoAtendimentos.todos(), agora()));

/** Só o resumo do estoque (resumo da farmácia, 19.2). */
export const obterResumoEstoque = (): ResumoEstoque =>
  executar(() => calcularResumoEstoque(repoMedicamentos.todos(), repoLotes.todos(), hojeNoFuso()));

export const listarAlertas = (): AlertaOperacional[] =>
  executar(() =>
    calcularAlertas(
      {
        leitos: repoLeitos.todos(),
        atendimentos: repoAtendimentos.todos(),
        solicitacoes: repoSolicitacoes.todos(),
        pacientes: pacientesPorId(),
        setores: repoSetores.todos(),
      },
      agora(),
    ),
  );

export const obterSerieInternacoes = (periodo: PeriodoInternacao): PontoInternacao[] =>
  executar(() =>
    calcularSerieInternacoes(repoInternacoes.todos(), repoResumos.todos(), periodo, agora()),
  );
