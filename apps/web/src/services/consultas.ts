/**
 * Serviço de consultas (processos P9–P13). Revalida todas as regras de agenda
 * ao gravar, mesmo que a tela só ofereça horários livres (R-C5).
 */
import { alergiasDoPaciente } from '@medicore/dominio/utils/alergias-situacao';
import { parametro } from '@medicore/dominio/config/registro-parametros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { DadosAgendamento, EntradaAgendamento } from '@medicore/dominio/schemas/consulta';
import type {
  FiltrosContagemAgenda,
  Consulta,
  ConsultaDetalhada,
  EventoConsulta,
  FiltrosAgenda,
  HorarioAgenda,
  Medico,
  Paciente,
  StatusConsulta,
} from '@medicore/dominio/types';
import {
  estaAtrasada,
  gerarHorarios,
  intervaloDe,
  motivoForaDaDisponibilidade,
  podeTransitar,
  proximoDiaLivre,
  sobrepoe,
} from '@medicore/dominio/utils/agenda';
import { estaEmBloqueio, intervalosBloqueados } from '@medicore/dominio/utils/bloqueios';
import {
  contarPorDia,
  MENSAGEM_PERIODO_CONTAGEM,
  periodoDeContagemValido,
  type ContagemDia,
} from '@medicore/dominio/utils/contagem-agenda';
import {
  dataDoInstante,
  hojeNoFuso,
  instanteNoFuso,
  somarDias,
} from '@medicore/dominio/utils/datas';
import { encaixeEmBloqueio, encaixesDoDia } from '@medicore/dominio/utils/encaixe';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { registrarAtividade } from './atividades';
import { repoBloqueios, repoConsultas, repoMedicos, repoPacientes } from './colecoes';
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
  type CodigoConflito,
} from '@medicore/dominio/erros';
import { encerrarAtendidos } from './espera-saida';
import { executar } from './infra';
import { nomeDepartamento, nomeExibicaoMedico } from './medicos';
import { nomeExibicaoPaciente } from './pacientes';
import { transacao } from './repositorio';

const c = t.conflitos;

// ───────────────────────── auxiliares ─────────────────────────

const fimDe = (consulta: Pick<Consulta, 'inicio' | 'duracaoMin'>) =>
  new Date(intervaloDe(consulta.inicio, consulta.duracaoMin).fim).toISOString();

/** Monta a versão para exibição: nomes resolvidos, fim e "aguardando registro" (R-C7). */
export function detalhar(consulta: Consulta): ConsultaDetalhada {
  const paciente = repoPacientes.obter(consulta.pacienteId);
  const medico = repoMedicos.obter(consulta.medicoId);
  const fim = fimDe(consulta);
  return {
    ...consulta,
    pacienteNome: paciente ? nomeExibicaoPaciente(paciente) : '—',
    ...alergiasDoPaciente(paciente),
    medicoNome: medico ? nomeExibicaoMedico(medico) : '—',
    departamentoNome: nomeDepartamento(consulta.departamentoId),
    fim,
    atrasada: estaAtrasada(consulta.status, fim, agora()),
    // Fase 31 (31.3.2): selo "Em bloqueio" até ser reagendada ou cancelada.
    emBloqueio: estaEmBloqueio(consulta, repoBloqueios.todos(), agora()),
  };
}

function obterOuFalhar(id: string): Consulta {
  const consulta = repoConsultas.obter(id);
  if (!consulta) throw new ErroNaoEncontrado(t.erros.consultaNaoEncontrada);
  return consulta;
}

// Esquemas zod carregados sob demanda: o Painel e as listas só leem dados e não precisam
// baixar o zod (14.5). Só as gravações validam.
async function validar(entrada: EntradaAgendamento): Promise<DadosAgendamento> {
  const { esquemaAgendamento } = await import('@medicore/dominio/schemas/consulta');
  const r = esquemaAgendamento.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

const conflito = (codigo: CodigoConflito, mensagem: string, campo: string) =>
  new ErroConflito(codigo, mensagem, { campo });

/** Ocupação (consultas agendadas) de um médico ou paciente, sem a consulta indicada. */
function ocupacoes(filtro: (consulta: Consulta) => boolean, ignorarId?: string) {
  return repoConsultas
    .todos()
    .filter((x) => x.status === 'agendada' && x.id !== ignorarId && filtro(x))
    .map((x) => intervaloDe(x.inicio, x.duracaoMin));
}

function pacienteAtivo(id: string): Paciente {
  const paciente = repoPacientes.obter(id);
  if (!paciente) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
  if (!paciente.ativo) throw conflito('paciente_inativo', t.erros.pacienteInativo, 'pacienteId');
  return paciente;
}

function medicoAtivo(id: string): Medico {
  const medico = repoMedicos.obter(id);
  if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
  if (!medico.ativo) throw conflito('medico_inativo', t.erros.medicoInativo, 'medicoId');
  return medico;
}

/** R-C1 a R-C4 e R-C8 (R-C9 já foi validada pelo esquema). Devolve o início em ISO. */
function validarAgenda(
  dados: DadosAgendamento,
  medico: Medico,
  pacienteId: string,
  ignorarId?: string,
): string {
  const inicio = instanteNoFuso(dados.data, dados.hora).toISOString();
  const momento = agora();

  // R-C1
  if (
    new Date(inicio).getTime() <
    momento.getTime() - parametro('agenda.toleranciaPassadoMin') * 60000
  ) {
    throw conflito('horario_passado', c.horarioPassado, 'hora');
  }
  // R-C8
  if (dados.data > somarDias(hojeNoFuso(), parametro('agenda.antecedenciaMaxDias'))) {
    throw conflito(
      'antecedencia_maxima',
      c.antecedenciaMaxima(parametro('agenda.antecedenciaMaxDias')),
      'data',
    );
  }
  const bloqueios = intervalosBloqueados(repoBloqueios.todos(), medico.id);
  const intervalo = intervaloDe(inicio, dados.duracaoMin);
  if (dados.encaixe) {
    // Fase 44: fora da grade e sobre outra consulta pode; num bloqueio, não (R-EN1); R-EN2.
    if (encaixeEmBloqueio(inicio, dados.duracaoMin, bloqueios)) {
      throw conflito('agenda_bloqueada', c.bloqueio, 'hora');
    }
    const limite = parametro('agenda.encaixesPorDia');
    if (encaixesDoDia(repoConsultas.todos(), medico.id, dados.data, ignorarId) >= limite) {
      throw conflito('limite_encaixes', t.agenda.limiteEncaixes(limite), 'encaixe');
    }
  } else {
    // R-C2 / R-AG1 / A19 (bloqueios)
    const fora = motivoForaDaDisponibilidade(
      medico.disponibilidade,
      inicio,
      dados.duracaoMin,
      bloqueios,
    );
    if (fora === 'bloqueio') throw conflito('agenda_bloqueada', c.bloqueio, 'hora');
    if (fora) {
      throw conflito('fora_expediente', fora === 'pausa' ? c.pausa : c.foraExpediente, 'hora');
    }
    // R-C3 (A2): também não sobrepõe um encaixe.
    if (ocupacoes((x) => x.medicoId === medico.id, ignorarId).some((o) => sobrepoe(o, intervalo))) {
      throw conflito('medico_ocupado', c.medicoOcupado, 'hora');
    }
  }
  // R-C4 (A2)
  if (
    ocupacoes((x) => x.pacienteId === pacienteId, ignorarId).some((o) => sobrepoe(o, intervalo))
  ) {
    throw conflito('paciente_ocupado', c.pacienteOcupado, 'hora');
  }
  return inicio;
}

/** Fase 44: o encaixe gravado na consulta. */
const encaixeDe = (dados: DadosAgendamento) =>
  dados.encaixe && dados.justificativaEncaixe
    ? { justificativa: dados.justificativaEncaixe }
    : undefined;

const nomes = (consulta: Consulta) => {
  const d = detalhar(consulta);
  return { paciente: d.pacienteNome, medico: d.medicoNome };
};

/** R-S1, R-S2 e R-S3 para uma mudança de status. */
function transitar(consulta: Consulta, novo: StatusConsulta) {
  if (podeTransitar(consulta.status, novo, agora(), consulta.inicio)) return;
  const antesDoInicio = consulta.status === 'agendada' && novo !== 'cancelada';
  throw new ErroConflito(
    'transicao_invalida',
    antesDoInicio ? c.antesDoInicio : c.transicaoInvalida,
  );
}

function registrarStatus(id: string, novo: 'concluida' | 'faltou'): Consulta {
  const consulta = obterOuFalhar(id);
  transitar(consulta, novo);
  const evento: EventoConsulta = { tipo: novo, em: agora().toISOString() };
  const atualizada = repoConsultas.atualizar(id, {
    status: novo,
    eventos: [...consulta.eventos, evento],
  });
  const { paciente } = nomes(atualizada);
  if (novo === 'concluida') {
    registrarAtividade('consulta_concluida', t.textosAtividade.consultaConcluida(paciente), id);
  } else {
    registrarAtividade('consulta_faltou', t.textosAtividade.consultaFaltou(paciente), id);
  }
  return atualizada;
}

// ───────────────────────── leitura ─────────────────────────

/** Agenda: consultas em ordem de início, já detalhadas. */
export const listarConsultas = (filtros: FiltrosAgenda = {}): Promise<ConsultaDetalhada[]> =>
  executar(() =>
    repoConsultas
      .todos()
      .filter((x) => {
        const dia = dataDoInstante(x.inicio);
        if (filtros.data && dia !== filtros.data) return false;
        if (filtros.de && dia < filtros.de) return false;
        if (filtros.ate && dia > filtros.ate) return false;
        if (filtros.medicoId && x.medicoId !== filtros.medicoId) return false;
        if (filtros.pacienteId && x.pacienteId !== filtros.pacienteId) return false;
        if (filtros.departamentoId && x.departamentoId !== filtros.departamentoId) return false;
        if (filtros.status && x.status !== filtros.status) return false;
        return true;
      })
      .map(detalhar)
      .filter((x) => !filtros.pendentes || x.atrasada)
      .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id)),
  );

/** Fase 43 (BL-11.2): consultas por dia (visão do mês), de `de` a `ate` (até 42 dias). */
export const contarConsultasPorDia = (filtros: FiltrosContagemAgenda): Promise<ContagemDia[]> =>
  executar(() => {
    if (!periodoDeContagemValido(filtros.de, filtros.ate)) {
      throw new ErroValidacao({ ate: MENSAGEM_PERIODO_CONTAGEM });
    }
    return contarPorDia(
      repoConsultas
        .todos()
        .filter(
          (x) =>
            (!filtros.medicoId || x.medicoId === filtros.medicoId) &&
            (!filtros.departamentoId || x.departamentoId === filtros.departamentoId),
        ),
      filtros.de,
      filtros.ate,
    );
  });

export const obterConsulta = (id: string): Promise<ConsultaDetalhada> =>
  executar(() => detalhar(obterOuFalhar(id)));

function calcularHorarios(
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
): HorarioAgenda[] {
  const medico = repoMedicos.obter(medicoId);
  if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
  return gerarHorarios({
    disponibilidade: medico.disponibilidade,
    data,
    duracaoMin,
    ocupacoesMedico: ocupacoes((x) => x.medicoId === medicoId, ignorarConsultaId),
    ocupacoesPaciente: pacienteId
      ? ocupacoes((x) => x.pacienteId === pacienteId, ignorarConsultaId)
      : undefined,
    bloqueios: intervalosBloqueados(repoBloqueios.todos(), medicoId),
    agora: agora(),
  });
}

/** R-C5 / A19: grade do dia (janelas − bloqueios − consultas) com o motivo de cada indisponível. */
export const horariosLivres = (
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
): Promise<HorarioAgenda[]> =>
  executar(() => calcularHorarios(medicoId, data, duracaoMin, pacienteId, ignorarConsultaId));

/** A5: próximo dia, depois de `data`, com algum horário livre (respeitando R-C8). */
export const proximoDiaDisponivel = (
  medicoId: string,
  data: string,
  duracaoMin: number,
  pacienteId?: string,
  ignorarConsultaId?: string,
): Promise<string | null> =>
  executar(() => {
    const limite = somarDias(hojeNoFuso(), parametro('agenda.antecedenciaMaxDias'));
    return proximoDiaLivre(
      data,
      (dia) =>
        dia <= limite &&
        calcularHorarios(medicoId, dia, duracaoMin, pacienteId, ignorarConsultaId).some(
          (h) => h.livre,
        ),
    );
  });

// ───────────────────────── escrita ─────────────────────────

/** P9 */
export const agendarConsulta = async (entrada: EntradaAgendamento): Promise<ConsultaDetalhada> => {
  const dados = await validar(entrada);
  const convenios = await import('./convenios-regras');
  return executar(() =>
    transacao(() => {
      const paciente = pacienteAtivo(dados.pacienteId);
      const medico = medicoAtivo(dados.medicoId);
      const inicio = validarAgenda(dados, medico, paciente.id);
      const { procedimento, autorizacao } = convenios.procedimentoDaConsulta(paciente, dados);
      const momento = agora().toISOString();
      const consulta = repoConsultas.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        pacienteId: paciente.id,
        medicoId: medico.id,
        departamentoId: medico.departamentoId,
        inicio,
        duracaoMin: dados.duracaoMin,
        tipo: dados.tipo,
        status: 'agendada',
        ...(dados.motivo ? { motivo: dados.motivo } : {}),
        ...(dados.encaixe ? { encaixe: encaixeDe(dados) } : {}),
        ...(procedimento ? { procedimento } : {}),
        ...(autorizacao ? { autorizacao } : {}),
        eventos: [
          {
            tipo: 'agendada',
            em: momento,
            ...(dados.encaixe
              ? { detalhe: t.agenda.encaixeJustificado(dados.justificativaEncaixe!) }
              : {}),
          },
        ],
      });
      const n = nomes(consulta);
      registrarAtividade(
        dados.encaixe ? 'encaixe_agendado' : 'consulta_agendada',
        (dados.encaixe ? t.agenda.encaixeAgendado : t.textosAtividade.consultaAgendada)(
          n.paciente,
          n.medico,
        ),
        consulta.id,
      );
      // BL-12.4: os pedidos do paciente na lista de espera que esta consulta atende saem.
      encerrarAtendidos(consulta);
      return detalhar(consulta);
    }),
  );
};

/**
 * P10 / R-C6: muda data, hora, duração, tipo, motivo e, opcionalmente, o médico.
 * O paciente não muda. Conflitos ignoram a própria consulta.
 */
export const reagendarConsulta = async (
  id: string,
  entrada: EntradaAgendamento,
  versao: number,
): Promise<ConsultaDetalhada> => {
  const dados = await validar(entrada);
  const convenios = await import('./convenios-regras');
  return executar(() =>
    transacao(() => {
      const consulta = obterOuFalhar(id);
      if (consulta.status !== 'agendada') {
        throw new ErroConflito('transicao_invalida', c.transicaoInvalida);
      }
      if (consulta.versao !== versao) throw new ErroConcorrencia();
      const paciente = pacienteAtivo(consulta.pacienteId);
      const medico = medicoAtivo(dados.medicoId);
      const inicio = validarAgenda(dados, medico, consulta.pacienteId, id);
      const convenio = convenios.procedimentoDaConsulta(paciente, dados, consulta);
      const momento = agora().toISOString();
      const eventos =
        inicio !== consulta.inicio || medico.id !== consulta.medicoId
          ? [
              ...consulta.eventos,
              {
                tipo: 'reagendada' as const,
                em: momento,
                de: consulta.inicio,
                para: inicio,
                ...(dados.encaixe
                  ? { detalhe: t.agenda.encaixeJustificado(dados.justificativaEncaixe!) }
                  : {}),
              },
            ]
          : consulta.eventos;
      const atualizada = repoConsultas.atualizar(id, {
        medicoId: medico.id,
        departamentoId: medico.departamentoId,
        inicio,
        duracaoMin: dados.duracaoMin,
        tipo: dados.tipo,
        motivo: dados.motivo,
        encaixe: encaixeDe(dados),
        procedimento: convenio.procedimento,
        autorizacao: convenio.autorizacao,
        eventos,
      });
      const n = nomes(atualizada);
      registrarAtividade(
        'consulta_reagendada',
        t.textosAtividade.consultaReagendada(n.paciente, n.medico),
        id,
      );
      return detalhar(atualizada);
    }),
  );
};

/** P11: motivo obrigatório (5–300 caracteres). */
export const cancelarConsulta = async (
  id: string,
  motivo: string,
  versao: number,
): Promise<ConsultaDetalhada> => {
  const { esquemaCancelamento } = await import('@medicore/dominio/schemas/consulta');
  const r = esquemaCancelamento.safeParse({ motivo });
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return executar(() =>
    transacao(() => {
      const consulta = obterOuFalhar(id);
      transitar(consulta, 'cancelada');
      if (consulta.versao !== versao) throw new ErroConcorrencia();
      const atualizada = repoConsultas.atualizar(id, {
        status: 'cancelada',
        motivoCancelamento: r.data.motivo,
        eventos: [
          ...consulta.eventos,
          { tipo: 'cancelada', em: agora().toISOString(), detalhe: r.data.motivo },
        ],
      });
      registrarAtividade(
        'consulta_cancelada',
        t.textosAtividade.consultaCancelada(nomes(atualizada).paciente),
        id,
      );
      return detalhar(atualizada);
    }),
  );
};

/** P12 */
export const concluirConsulta = (id: string): Promise<ConsultaDetalhada> =>
  executar(() => transacao(() => detalhar(registrarStatus(id, 'concluida'))));

/** P12 */
export const marcarFalta = (id: string): Promise<ConsultaDetalhada> =>
  executar(() => transacao(() => detalhar(registrarStatus(id, 'faltou'))));

/** P13: registra várias de uma vez; se uma falhar, nenhuma é alterada. */
export const registrarEmLote = (ids: string[], acao: 'concluida' | 'faltou'): Promise<number> =>
  executar(() =>
    transacao(() => {
      for (const id of ids) registrarStatus(id, acao);
      return ids.length;
    }),
  );

/** Fim calculado (ISO), exportado para telas e seeds. */
export const fimDaConsulta = fimDe;
