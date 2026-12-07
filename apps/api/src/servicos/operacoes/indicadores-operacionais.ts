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
import {
  AGUARDANDO_LEITO_ALERTA_H,
  HIGIENIZACAO_REF_MIN,
  OBSERVACAO_ALERTA_H,
  RESERVA_DESTAQUE_H,
  SEM_TRIAGEM_ALERTA_MIN,
  UTI_ALERTA_OCUPACAO,
} from '@medicore/dominio/config/limites';
import { SETORES_PADRAO } from '@medicore/dominio/config/setores';
import { nomeSetor } from '@medicore/dominio/utils/estrutura';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { te } from '@medicore/dominio/i18n/pt-BR/emergencia';
import type {
  AlertaOperacional,
  Atendimento,
  CampoSinal,
  Internacao,
  Leito,
  Lote,
  Medicamento,
  Paciente,
  PeriodoInternacao,
  PontoInternacao,
  PrioridadeAlerta,
  ResumoEstoque,
  ResumoMensal,
  Setor,
  SolicitacaoLeito,
} from '@medicore/dominio/types';
import {
  dataDoInstante,
  diaDaSemana,
  diferencaDias,
  hojeNoFuso,
  idade,
  somarDias,
} from '@medicore/dominio/utils/datas';
import { disponivelDe } from '@medicore/dominio/utils/fefo';
import { agora } from '@medicore/dominio/utils/relogio';
import { avaliarSinais } from '@medicore/dominio/utils/sinais-vitais';
import {
  diasParaVencer,
  estaVencido,
  formatarDuracao,
  minutosDesde,
} from '@medicore/dominio/utils/tempos';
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
import { executar } from './repos';
import { VENCENDO_DIAS } from '@medicore/dominio/config/limites';

const o = to;

// ─────────── leitos e emergência (A13, A14): no domínio desde a Fase 36 (R-RL1) ───────────

export {
  calcularIndicadoresEmergencia,
  calcularIndicadoresLeitos,
  type IndicadoresEmergencia,
  type IndicadoresLeitos,
  type OcupacaoSetor,
} from '@medicore/dominio/utils/indicadores-operacionais';

// ───────────────────────── alertas (A12) ─────────────────────────

const PESO_PRIORIDADE: Record<PrioridadeAlerta, number> = { alta: 0, media: 1, baixa: 2 };

export interface DadosAlertas {
  leitos: readonly Leito[];
  atendimentos: readonly Atendimento[];
  solicitacoes: readonly SolicitacaoLeito[];
  pacientes: ReadonlyMap<string, Paciente>;
  /** Fase 34: os setores cadastrados (sem eles, os de partida). */
  setores?: readonly Setor[];
}

export function calcularAlertas(d: DadosAlertas, momento: Date): AlertaOperacional[] {
  const alertas: AlertaOperacional[] = [];
  const codigo = new Map(d.leitos.map((l) => [l.id, l]));
  const nome = (a: Atendimento) => {
    const p = a.pacienteId ? d.pacientes.get(a.pacienteId) : undefined;
    return p ? p.nomeSocial || p.nome : a.provisorio?.descricao;
  };
  const anos = (a: Atendimento) => {
    const p = a.pacienteId ? d.pacientes.get(a.pacienteId) : undefined;
    return p ? idade(p.dataNascimento, dataDoInstante(momento)) : a.provisorio?.idadeAproximada;
  };
  const local = (a: Atendimento) => {
    const l = a.leitoObservacaoId ? codigo.get(a.leitoObservacaoId) : undefined;
    return l && a.status !== 'encerrado'
      ? o.localLeito(te.alertas.localEmergencia, l.codigo)
      : o.localEmergencia(a.numero);
  };
  const minutos = (desde: string) => minutosDesde(desde, momento);
  const add = (a: Omit<AlertaOperacional, 'id'> & { chave: string }) => {
    const { chave, ...resto } = a;
    alertas.push({ id: chave, ...resto });
  };

  for (const a of d.atendimentos) {
    if (a.status === 'encerrado') continue;
    const ref = { tipo: 'atendimento' as const, id: a.id };
    const base = { local: local(a), responsavel: nome(a), referencia: ref };
    if (a.status === 'aguardando_atendimento' && a.risco === 'vermelho') {
      add({
        chave: `vermelho-${a.id}`,
        titulo: te.alertas.vermelhoAguardando,
        prioridade: 'alta',
        desde: a.chegadaEm,
        ...base,
      });
    } else if (
      a.status === 'aguardando_atendimento' &&
      a.risco &&
      a.prazo &&
      momento.getTime() > new Date(a.prazo).getTime()
    ) {
      add({
        chave: `prazo-${a.id}`,
        titulo: te.alertas.acimaDoPrazo(te.cores[a.risco], minutos(a.prazo)),
        prioridade: a.risco === 'laranja' ? 'alta' : 'media',
        desde: a.prazo,
        ...base,
      });
    }
    if (a.status === 'aguardando_triagem' && minutos(a.chegadaEm) > SEM_TRIAGEM_ALERTA_MIN) {
      add({
        chave: `triagem-${a.id}`,
        titulo: te.alertas.semTriagem(minutos(a.chegadaEm)),
        prioridade: 'alta',
        desde: a.chegadaEm,
        ...base,
      });
    }
    if (a.status === 'em_observacao' && a.leitoObservacaoId) {
      const desde =
        [...a.eventos].reverse().find((e) => e.tipo === 'observacao')?.em ?? a.chegadaEm;
      if (minutos(desde) > OBSERVACAO_ALERTA_H * 60) {
        add({
          chave: `observacao-${a.id}`,
          titulo: te.alertas.observacaoLonga(codigo.get(a.leitoObservacaoId)?.codigo ?? '—'),
          prioridade: 'media',
          desde,
          ...base,
        });
      }
    }
    const registros = [
      ...a.triagens.map((x) => ({ em: x.em, s: x.sinais })),
      ...a.reavaliacoes.map((x) => ({ em: x.em, s: x.sinais })),
    ].sort((x, y) => x.em.localeCompare(y.em));
    const ultimo = registros[registros.length - 1];
    if (ultimo) {
      const campos = [
        ...new Set(
          avaliarSinais(ultimo.s, anos(a)).alertas.map(
            (x) => o.sinaisCurtos[x.campo as CampoSinal],
          ),
        ),
      ];
      if (campos.length > 0) {
        add({
          chave: `sinais-${a.id}`,
          titulo: te.alertas.sinaisAtencao(campos.join(', ')),
          prioridade: 'alta',
          desde: ultimo.em,
          ...base,
        });
      }
    }
    if (a.status === 'aguardando_leito') {
      const s = d.solicitacoes.find((x) => x.id === a.solicitacaoId);
      const desde = s?.criadoEm ?? a.chegadaEm;
      if (minutos(desde) > AGUARDANDO_LEITO_ALERTA_H * 60) {
        add({
          chave: `leito-${a.id}`,
          titulo: te.alertas.aguardandoLeito(formatarDuracao(minutos(desde))),
          prioridade: 'media',
          desde,
          ...base,
        });
      }
    }
  }

  const ind = calcularIndicadoresLeitos(
    { leitos: d.leitos, internacoes: [], solicitacoes: [], setores: d.setores },
    momento,
  );
  const uti = ind.setores.find((s) => s.setorId === 'uti');
  if (uti && uti.percentual >= UTI_ALERTA_OCUPACAO) {
    add({
      chave: 'uti-ocupacao',
      titulo: te.alertas.utiOcupacao(uti.percentual),
      local: uti.nome,
      prioridade: 'media',
      desde: momento.toISOString(),
      referencia: { tipo: 'setor', id: 'uti' },
    });
  }
  for (const l of d.leitos) {
    const ref = { tipo: 'leito' as const, id: l.id };
    const setor = nomeSetor(d.setores ?? SETORES_PADRAO, l.setorId);
    if (
      l.status === 'higienizacao' &&
      minutos(l.desde) > 2 * HIGIENIZACAO_REF_MIN[l.higienizacao?.tipo ?? 'terminal']
    ) {
      add({
        chave: `higienizacao-${l.id}`,
        titulo: te.alertas.higienizacaoAtrasada(l.codigo),
        local: o.localLeito(setor, l.codigo),
        prioridade: 'baixa',
        desde: l.desde,
        referencia: ref,
      });
    }
    if (l.status === 'reservado' && minutos(l.desde) > RESERVA_DESTAQUE_H * 60) {
      add({
        chave: `reserva-${l.id}`,
        titulo: te.alertas.reservaLonga(formatarDuracao(minutos(l.desde)), l.codigo),
        local: o.localLeito(setor, l.codigo),
        prioridade: 'baixa',
        desde: l.desde,
        referencia: ref,
      });
    }
  }
  return alertas.sort(
    (a, b) =>
      PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade] ||
      a.desde.localeCompare(b.desde),
  );
}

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
      (l) => !estaVencido(l.validade, hoje) && diasParaVencer(l.validade, hoje) <= VENCENDO_DIAS,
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
