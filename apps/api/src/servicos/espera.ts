/**
 * Fase 44 (BL-12.2–12.4, D47) — Lista de espera no servidor. Mesmas regras de
 * `apps/web/src/services/espera.ts`, com as contas do domínio (`utils/espera`):
 *
 * - incluir: paciente e médico ativos, sem pedido repetido (R-LE1); sem médico, o departamento;
 * - retirar por pedido (desistiu, outro), e sair sozinho ao agendar (motivo "agendado", na mesma
 *   transação do agendamento: `encerrarAtendidos`);
 * - BL-12.3: os horários liberados e a sugestão A25 de quem chamar. Nada é agendado sozinho.
 */
import { DEPARTAMENTOS, nomeDepartamento } from '@medicore/dominio/config/departamentos';
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import type { DadosEspera, DadosSaidaEspera } from '@medicore/dominio/schemas/espera';
import type {
  BloqueioAgenda,
  Consulta,
  FiltrosEspera,
  ItemEspera,
  ItemEsperaDetalhado,
  Medico,
  Paciente,
  VagaComSugestoes,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { nomeExibicaoMedico, nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import {
  compararEspera,
  diasEsperando,
  pedidoRepetido,
  pedidosAtendidos,
  situacaoEspera,
  SUGESTOES_POR_VAGA,
  sugerirParaVaga,
  vagasLiberadas,
  venceEm,
} from '@medicore/dominio/utils/espera';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, eq, gt, gte, inArray, isNotNull, isNull, or, type SQL } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { bloqueiosAgenda, consultas, listaEspera, medicos, pacientes } from '../banco/esquema';
import { registrarAtividade } from './atividades';
import {
  atualizarRegistro,
  conferirVersao,
  emTransacao,
  type Executor,
  inserirRegistro,
  lerOuFalhar,
  lerUm,
  momento,
  travar,
} from './comum';

/** O banco guarda `null` para "qualquer médico"; o `deLinha` tiraria o campo. */
function deItem(linha: Record<string, unknown>): ItemEspera {
  const i = deLinha<ItemEspera>(listaEspera, linha);
  return { ...i, medicoId: i.medicoId ?? null };
}

function detalhar(
  i: ItemEspera,
  paciente: Pick<Paciente, 'nome' | 'nomeSocial'> | undefined,
  medico: Pick<Medico, 'nome' | 'tratamento'> | undefined,
): ItemEsperaDetalhado {
  const momentoAgora = agora();
  return {
    ...i,
    pacienteNome: paciente ? nomeExibicaoPaciente(paciente) : '—',
    ...(medico ? { medicoNome: nomeExibicaoMedico(medico) } : {}),
    departamentoNome: nomeDepartamento(i.departamentoId),
    situacao: situacaoEspera(i, momentoAgora),
    venceEm: venceEm(i),
    diasEsperando: diasEsperando(i, momentoAgora),
  };
}

/** Pedidos com os nomes do paciente e do médico, numa consulta só. */
async function buscar(tx: Executor, onde: SQL | undefined): Promise<ItemEsperaDetalhado[]> {
  const linhas = await tx
    .select({
      l: listaEspera,
      pNome: pacientes.nome,
      pNomeSocial: pacientes.nomeSocial,
      mNome: medicos.nome,
      mTratamento: medicos.tratamento,
    })
    .from(listaEspera)
    .leftJoin(pacientes, eq(pacientes.id, listaEspera.pacienteId))
    .leftJoin(medicos, eq(medicos.id, listaEspera.medicoId))
    .where(onde);
  return linhas.map((l) =>
    detalhar(
      deItem(l.l),
      l.pNome ? { nome: l.pNome, nomeSocial: l.pNomeSocial ?? undefined } : undefined,
      l.mNome ? { nome: l.mNome, tratamento: l.mTratamento as Medico['tratamento'] } : undefined,
    ),
  );
}

async function obterOuFalhar(tx: Executor, id: string, bloquear = false): Promise<ItemEspera> {
  return deItem(
    (await lerOuFalhar<ItemEspera>(tx, listaEspera, id, tle.conflitos.esperaNaoEncontrada, {
      bloquear,
    })) as unknown as Record<string, unknown>,
  );
}

async function detalharUm(tx: Executor, id: string): Promise<ItemEsperaDetalhado> {
  const [d] = await buscar(tx, eq(listaEspera.id, id));
  if (!d) throw new ErroNaoEncontrado(tle.conflitos.esperaNaoEncontrada);
  return d;
}

/** "Aguardando" e "vencida" ainda não saíram; a ordem é a da chamada (A25). */
const ordenar = (lista: ItemEsperaDetalhado[], filtros: FiltrosEspera) =>
  filtros.situacao === 'encerradas'
    ? lista.sort((a, b) => (b.saida?.em ?? '').localeCompare(a.saida?.em ?? ''))
    : lista.sort(compararEspera);

// ───────────────────────── leitura ─────────────────────────

/**
 * BL-12.2: a lista. Por médico, entram também os pedidos de "qualquer médico" do departamento
 * dele (são os que ele pode atender).
 */
export async function listarEspera(
  banco: Executor,
  filtros: FiltrosEspera = {},
): Promise<ItemEsperaDetalhado[]> {
  let porMedico: SQL | undefined;
  if (filtros.medicoId) {
    const m = await lerUm<Medico>(banco, medicos, filtros.medicoId);
    porMedico = or(
      eq(listaEspera.medicoId, filtros.medicoId),
      m
        ? and(isNull(listaEspera.medicoId), eq(listaEspera.departamentoId, m.departamentoId))
        : undefined,
    );
  }
  const situacao = filtros.situacao ?? 'aguardando';
  const lista = await buscar(
    banco,
    and(
      situacao === 'aguardando' ? isNull(listaEspera.saida) : undefined,
      situacao === 'encerradas' ? isNotNull(listaEspera.saida) : undefined,
      porMedico,
      filtros.departamentoId ? eq(listaEspera.departamentoId, filtros.departamentoId) : undefined,
      filtros.pacienteId ? eq(listaEspera.pacienteId, filtros.pacienteId) : undefined,
    ),
  );
  return ordenar(lista, { situacao });
}

export const obterEspera = (banco: Executor, id: string) => detalharUm(banco, id);

/**
 * BL-12.3: horários liberados com pacientes compatíveis (A25), das consultas de ontem em diante.
 * Com `consultaId`, só o horário que essa consulta liberou (a tela pergunta logo depois de
 * cancelar).
 */
export async function listarVagasLiberadas(
  banco: Executor,
  filtros: { consultaId?: string; medicoId?: string } = {},
): Promise<VagaComSugestoes[]> {
  const momentoAgora = agora();
  const desde = new Date(momentoAgora.getTime() - 86_400_000).toISOString();
  const [linhasConsultas, linhasBloqueios, linhasMedicos, pedidos] = await Promise.all([
    banco
      .select()
      .from(consultas)
      .where(
        and(
          gte(consultas.inicio, desde),
          inArray(consultas.status, ['agendada', 'cancelada']),
          filtros.medicoId ? eq(consultas.medicoId, filtros.medicoId) : undefined,
        ),
      ),
    banco.select().from(bloqueiosAgenda).where(gt(bloqueiosAgenda.fim, momento())),
    banco.select().from(medicos),
    buscar(banco, isNull(listaEspera.saida)),
  ]);
  if (pedidos.length === 0) return [];
  const lista = linhasConsultas.map((l) => deLinha<Consulta>(consultas, l));
  const doutores = linhasMedicos.map((l) => deLinha<Medico>(medicos, l));
  const porId = new Map(doutores.map((m) => [m.id, m]));
  const vagas = vagasLiberadas(lista, momentoAgora, {
    bloqueios: linhasBloqueios.map((l) => {
      const b = deLinha<BloqueioAgenda>(bloqueiosAgenda, l);
      return { ...b, medicoId: b.medicoId ?? null };
    }),
    ativos: new Set(doutores.filter((m) => m.ativo).map((m) => m.id)),
    disponibilidades: new Map(doutores.map((m) => [m.id, m.disponibilidade])),
  });
  const resultado: VagaComSugestoes[] = [];
  for (const v of vagas) {
    if (filtros.consultaId && v.consultaId !== filtros.consultaId) continue;
    const compativeis = sugerirParaVaga(pedidos, v, momentoAgora);
    if (compativeis.length === 0) continue;
    const { pacienteId: _origem, ...vaga } = v;
    const medico = porId.get(v.medicoId);
    resultado.push({
      ...vaga,
      medicoNome: medico ? nomeExibicaoMedico(medico) : '—',
      sugestoes: compativeis.slice(0, SUGESTOES_POR_VAGA),
      compativeis: compativeis.length,
    });
  }
  return resultado;
}

// ───────────────────────── escrita ─────────────────────────

/** BL-12.2: paciente e médico ativos; sem médico, um departamento conhecido; R-LE1. */
export function incluirEspera(banco: Banco, dados: DadosEspera): Promise<ItemEsperaDetalhado> {
  return emTransacao(banco, async (tx) => {
    await travar(tx, `espera:paciente:${dados.pacienteId}`);
    const paciente = await lerUm<Paciente>(tx, pacientes, dados.pacienteId, {
      bloquear: 'compartilhado',
    });
    if (!paciente) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
    if (!paciente.ativo) {
      throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo, { campo: 'pacienteId' });
    }
    let departamentoId = dados.departamentoId ?? '';
    let medico: Medico | undefined;
    if (dados.medicoId !== null) {
      medico = await lerUm<Medico>(tx, medicos, dados.medicoId, { bloquear: 'compartilhado' });
      if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
      if (!medico.ativo) {
        throw new ErroConflito('medico_inativo', t.erros.medicoInativo, { campo: 'medicoId' });
      }
      departamentoId = medico.departamentoId;
    } else if (!DEPARTAMENTOS.some((d) => d.id === departamentoId)) {
      throw new ErroValidacao({ departamentoId: t.validacao.selecione });
    }
    const doPaciente = (
      await tx
        .select()
        .from(listaEspera)
        .where(and(eq(listaEspera.pacienteId, paciente.id), isNull(listaEspera.saida)))
    ).map(deItem);
    const novo = { pacienteId: paciente.id, medicoId: dados.medicoId, departamentoId };
    if (pedidoRepetido(doPaciente, novo, agora())) {
      throw new ErroConflito('espera_repetida', tle.conflitos.esperaRepetida, {
        campo: dados.medicoId ? 'medicoId' : 'departamentoId',
      });
    }
    const agoraIso = momento();
    const item = deItem(
      await inserirRegistro<Record<string, unknown>>(tx, listaEspera, {
        id: gerarId(),
        criadoEm: agoraIso,
        atualizadoEm: agoraIso,
        versao: 1,
        ...novo,
        periodos: dados.periodos,
        prioridade: dados.prioridade,
        observacao: dados.observacao ?? null,
        ...autoria(),
      }),
    );
    await registrarAtividade(
      tx,
      'espera_incluida',
      tle.atividades.esperaIncluida(
        nomeExibicaoPaciente(paciente),
        medico ? nomeExibicaoMedico(medico) : nomeDepartamento(departamentoId),
      ),
      item.id,
    );
    return detalharUm(tx, item.id);
  });
}

/** BL-12.4: retirar por pedido. O registro fica, com a saída. */
export function retirarEspera(
  banco: Banco,
  id: string,
  dados: DadosSaidaEspera,
  versao: number,
): Promise<ItemEsperaDetalhado> {
  return emTransacao(banco, async (tx) => {
    const atual = await obterOuFalhar(tx, id, true);
    conferirVersao(atual, versao);
    if (atual.saida) throw new ErroConflito('espera_encerrada', tle.conflitos.esperaEncerrada);
    await atualizarRegistro(tx, listaEspera, atual, {
      saida: {
        motivo: dados.motivo,
        em: momento(),
        ...(dados.detalhe ? { detalhe: dados.detalhe } : {}),
        ...autoria(),
      },
    });
    const d = await detalharUm(tx, id);
    await registrarAtividade(
      tx,
      'espera_retirada',
      tle.atividades.esperaRetirada(d.pacienteNome, tle.motivosSaida[dados.motivo]),
      id,
    );
    return d;
  });
}

/**
 * BL-12.4: ao agendar, os pedidos do paciente que a consulta atende saem com o motivo
 * "agendado" (chamado de dentro da transação do agendamento).
 */
export async function encerrarAtendidos(
  tx: Executor,
  consulta: Pick<Consulta, 'id' | 'pacienteId' | 'medicoId' | 'departamentoId'>,
): Promise<void> {
  const doPaciente = (
    await tx
      .select()
      .from(listaEspera)
      .where(and(eq(listaEspera.pacienteId, consulta.pacienteId), isNull(listaEspera.saida)))
      .for('update')
  ).map(deItem);
  for (const item of pedidosAtendidos(doPaciente, consulta)) {
    await atualizarRegistro(tx, listaEspera, item, {
      saida: { motivo: 'agendado', em: momento(), consultaId: consulta.id, ...autoria() },
    });
  }
}
