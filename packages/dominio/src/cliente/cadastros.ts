/**
 * Fase 25 — Cliente HTTP dos cadastros e da agenda, com **as mesmas assinaturas** dos serviços
 * do navegador (`apps/web/src/services/pacientes.ts`, `medicos.ts`, `consultas.ts`…).
 *
 * - Nos testes da API (25.T.1), o transporte é o `inject` do Fastify: os testes de serviço do
 *   navegador rodam, com as mesmas asserções, contra a API e o banco.
 * - Na Fase 27, o transporte passa a ser o `fetch`, e os serviços do navegador chamam este
 *   cliente (BL-01.7).
 *
 * Os erros voltam como as classes de sempre (`erroDeResposta`).
 */
import type {
  EntradaAlergia,
  EntradaInativarAlergia,
  EntradaRevisaoAlergias,
} from '../schemas/alergia';
import type { EntradaFormBloqueio } from '../schemas/bloqueio';
import type { EntradaAgendamento } from '../schemas/consulta';
import type { EntradaFormEspera, EntradaFormSaidaEspera } from '../schemas/espera';
import type { EntradaMedico } from '../schemas/medico';
import type { EntradaPaciente, EntradaRecemNascido, EntradaUniao } from '../schemas/paciente';
import type { PendenciaModulo } from '../erros';
import type { DepartamentoBase } from '../config/departamentos';
import type { ContagemDia } from '../utils/contagem-agenda';
import type {
  Atividade,
  BloqueioDetalhado,
  Consulta,
  ConsultaDetalhada,
  Disponibilidade,
  FiltrosAgenda,
  FiltrosBloqueios,
  FiltrosContagemAgenda,
  FiltrosMedicos,
  FiltrosPacientes,
  HorarioAgenda,
  Medico,
  MedicoResumo,
  DocumentoPaciente,
  DuplicadoSugerido,
  Paciente,
  PreviaUniao,
  PacienteResumo,
  Paginado,
  ResultadoBloqueio,
  UF,
  EntradaOperadora,
  EntradaPlano,
  Lembrete,
  LembretePublico,
  OperadoraDetalhada,
  PadroesProcedimento,
  ProcedimentoTuss,
  VersaoTuss,
  FiltrosEspera,
  ItemEsperaDetalhado,
  VagaComSugestoes,
} from '../types';
import { erroDeResposta } from '../contrato/erros';

export interface RequisicaoApi {
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE';
  caminho: string;
  consulta?: Record<string, string | number | boolean | undefined>;
  corpo?: unknown;
  /** Vai no `If-Match` (R-API1). */
  versao?: number;
}

export interface RespostaApi {
  status: number;
  corpo: unknown;
}

/** Quem leva a requisição até a API (`fetch` no navegador, `inject` nos testes). */
export type TransporteApi = (requisicao: RequisicaoApi) => Promise<RespostaApi>;

export function criarChamada(transporte: TransporteApi) {
  return async function chamar<T>(requisicao: RequisicaoApi): Promise<T> {
    const consulta = Object.fromEntries(
      Object.entries(requisicao.consulta ?? {}).filter(([, v]) => v !== undefined && v !== ''),
    );
    const r = await transporte({ ...requisicao, consulta });
    // Status 0: a requisição nem chegou ao servidor (E-22). Fase 28: antes passava como sucesso.
    if (r.status === 0 || r.status >= 400) throw erroDeResposta(r.status, r.corpo);
    return r.corpo as T;
  };
}

const enc = encodeURIComponent;

export function criarClienteCadastros(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);

  // ─────────── pacientes ───────────
  const pacienteComCpf = (cpf: string, ignorarId?: string) =>
    chamar<{ id: string; nomeExibicao: string } | null>({
      metodo: 'GET',
      caminho: `/pacientes/cpf/${enc(cpf)}`,
      consulta: { ignorarId },
    });

  const pacientes = {
    listarPacientes: (filtros: FiltrosPacientes = {}) =>
      chamar<Paginado<PacienteResumo>>({
        metodo: 'GET',
        caminho: '/pacientes',
        consulta: { ...filtros },
      }),
    obterPaciente: (id: string) =>
      chamar<Paciente>({ metodo: 'GET', caminho: `/pacientes/${enc(id)}` }),
    pacienteComCpf,
    // Fase 32 (BL-13)
    pacienteComDocumento: (doc: Pick<DocumentoPaciente, 'tipo' | 'numero'>, ignorarId?: string) =>
      chamar<{ id: string; nomeExibicao: string } | null>({
        metodo: 'GET',
        caminho: `/pacientes/documento/${enc(doc.tipo)}/${enc(doc.numero)}`,
        consulta: { ignorarId },
      }),
    duplicadosDoPaciente: (id: string) =>
      chamar<DuplicadoSugerido[]>({ metodo: 'GET', caminho: `/pacientes/${enc(id)}/duplicados` }),
    cadastrarRecemNascido: (maeId: string, entrada: EntradaRecemNascido) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(maeId)}/recem-nascido`,
        corpo: entrada,
      }),
    previaUniao: (manterId: string, outroId: string) =>
      chamar<PreviaUniao>({
        metodo: 'GET',
        caminho: `/pacientes/${enc(manterId)}/uniao/${enc(outroId)}`,
      }),
    unirPacientes: (manterId: string, entrada: EntradaUniao, versao: number) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(manterId)}/uniao`,
        corpo: entrada,
        versao,
      }),
    // Fase 33 (BL-18): alergias estruturadas (versão do paciente, R-G1).
    registrarAlergia: (pacienteId: string, entrada: EntradaAlergia, versao: number) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(pacienteId)}/alergias`,
        corpo: entrada,
        versao,
      }),
    inativarAlergia: (
      pacienteId: string,
      alergiaId: string,
      entrada: EntradaInativarAlergia,
      versao: number,
    ) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(pacienteId)}/alergias/${enc(alergiaId)}/inativar`,
        corpo: entrada,
        versao,
      }),
    marcarSemAlergias: (pacienteId: string, versao: number) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(pacienteId)}/sem-alergias`,
        corpo: {},
        versao,
      }),
    revisarAlergias: (pacienteId: string, entrada: EntradaRevisaoAlergias, versao: number) =>
      chamar<Paciente>({
        metodo: 'POST',
        caminho: `/pacientes/${enc(pacienteId)}/alergias/revisar`,
        corpo: entrada,
        versao,
      }),
    pacientesComAlergiasARevisar: () =>
      chamar<{ id: string; nomeExibicao: string; texto: string }[]>({
        metodo: 'GET',
        caminho: '/pacientes/alergias-a-revisar',
      }),
    cpfDisponivel: async (cpf: string, ignorarId?: string) =>
      (await pacienteComCpf(cpf, ignorarId)) === null,
    pacienteTemConsultas: async (id: string) =>
      (
        await chamar<{ temConsultas: boolean }>({
          metodo: 'GET',
          caminho: `/pacientes/${enc(id)}/tem-consultas`,
        })
      ).temConsultas,
    consultasFuturasDoPaciente: (id: string) =>
      chamar<Consulta[]>({ metodo: 'GET', caminho: `/pacientes/${enc(id)}/consultas-futuras` }),
    pendenciasDoPaciente: (id: string) =>
      chamar<PendenciaModulo[]>({ metodo: 'GET', caminho: `/pacientes/${enc(id)}/pendencias` }),
    criarPaciente: (entrada: EntradaPaciente) =>
      chamar<Paciente>({ metodo: 'POST', caminho: '/pacientes', corpo: entrada }),
    atualizarPaciente: (id: string, entrada: EntradaPaciente, versao: number) =>
      chamar<Paciente>({ metodo: 'PUT', caminho: `/pacientes/${enc(id)}`, corpo: entrada, versao }),
    inativarPaciente: async (id: string, motivo?: string) =>
      (
        await chamar<{ consultasCanceladas: number }>({
          metodo: 'POST',
          caminho: `/pacientes/${enc(id)}/inativar`,
          corpo: { motivo },
        })
      ).consultasCanceladas,
    reativarPaciente: (id: string) =>
      chamar<Paciente>({ metodo: 'POST', caminho: `/pacientes/${enc(id)}/reativar` }),
    excluirPaciente: async (id: string) => {
      await chamar<null>({ metodo: 'DELETE', caminho: `/pacientes/${enc(id)}` });
    },
  };

  // ─────────── médicos ───────────
  const medicoComCrm = (numero: string, uf: UF, ignorarId?: string) =>
    chamar<{ id: string; nomeExibicao: string } | null>({
      metodo: 'GET',
      caminho: `/medicos/crm/${enc(uf)}/${enc(numero)}`,
      consulta: { ignorarId },
    });

  const medicos = {
    listarDepartamentos: () =>
      chamar<DepartamentoBase[]>({ metodo: 'GET', caminho: '/departamentos' }),
    listarMedicos: (filtros: FiltrosMedicos = {}) =>
      chamar<Paginado<MedicoResumo>>({
        metodo: 'GET',
        caminho: '/medicos',
        consulta: { ...filtros },
      }),
    obterMedico: (id: string) => chamar<Medico>({ metodo: 'GET', caminho: `/medicos/${enc(id)}` }),
    medicoComCrm,
    crmDisponivel: async (numero: string, uf: UF, ignorarId?: string) =>
      (await medicoComCrm(numero, uf, ignorarId)) === null,
    consultasFuturasDoMedico: (id: string) =>
      chamar<Consulta[]>({ metodo: 'GET', caminho: `/medicos/${enc(id)}/consultas-futuras` }),
    consultasAfetadas: (id: string, nova: Disponibilidade) =>
      chamar<Consulta[]>({
        metodo: 'POST',
        caminho: `/medicos/${enc(id)}/consultas-afetadas`,
        corpo: nova,
      }),
    pendenciasDoMedico: (id: string) =>
      chamar<PendenciaModulo[]>({ metodo: 'GET', caminho: `/medicos/${enc(id)}/pendencias` }),
    criarMedico: (entrada: EntradaMedico) =>
      chamar<Medico>({ metodo: 'POST', caminho: '/medicos', corpo: entrada }),
    atualizarMedico: (id: string, entrada: EntradaMedico, versao: number) =>
      chamar<{ medico: Medico; consultasForaDoHorario: number }>({
        metodo: 'PUT',
        caminho: `/medicos/${enc(id)}`,
        corpo: entrada,
        versao,
      }),
    inativarMedico: (id: string, motivo?: string) =>
      chamar<Medico>({
        metodo: 'POST',
        caminho: `/medicos/${enc(id)}/inativar`,
        corpo: { motivo },
      }),
    reativarMedico: (id: string) =>
      chamar<Medico>({ metodo: 'POST', caminho: `/medicos/${enc(id)}/reativar` }),
  };

  // ─────────── agenda ───────────
  const grade = (
    medicoId: string,
    data: string,
    duracaoMin: number,
    pacienteId?: string,
    ignorarConsultaId?: string,
  ) => ({ medicoId, data, duracaoMin, pacienteId, ignorarConsultaId });

  const consultas = {
    listarConsultas: (filtros: FiltrosAgenda = {}) =>
      chamar<ConsultaDetalhada[]>({
        metodo: 'GET',
        caminho: '/consultas',
        consulta: { ...filtros },
      }),
    /** Fase 43 (BL-11.2): consultas por dia, para a visão do mês. */
    contarConsultasPorDia: (filtros: FiltrosContagemAgenda) =>
      chamar<ContagemDia[]>({
        metodo: 'GET',
        caminho: '/consultas/contagem',
        consulta: { ...filtros },
      }),
    obterConsulta: (id: string) =>
      chamar<ConsultaDetalhada>({ metodo: 'GET', caminho: `/consultas/${enc(id)}` }),
    horariosLivres: (...args: Parameters<typeof grade>) =>
      chamar<HorarioAgenda[]>({
        metodo: 'GET',
        caminho: '/agenda/horarios',
        consulta: grade(...args),
      }),
    proximoDiaDisponivel: async (...args: Parameters<typeof grade>) =>
      (
        await chamar<{ data: string | null }>({
          metodo: 'GET',
          caminho: '/agenda/proximo-dia',
          consulta: grade(...args),
        })
      ).data,
    agendarConsulta: (entrada: EntradaAgendamento) =>
      chamar<ConsultaDetalhada>({ metodo: 'POST', caminho: '/consultas', corpo: entrada }),
    reagendarConsulta: (id: string, entrada: EntradaAgendamento, versao: number) =>
      chamar<ConsultaDetalhada>({
        metodo: 'PUT',
        caminho: `/consultas/${enc(id)}`,
        corpo: entrada,
        versao,
      }),
    cancelarConsulta: (id: string, motivo: string, versao: number) =>
      chamar<ConsultaDetalhada>({
        metodo: 'POST',
        caminho: `/consultas/${enc(id)}/cancelar`,
        corpo: { motivo },
        versao,
      }),
    concluirConsulta: (id: string) =>
      chamar<ConsultaDetalhada>({ metodo: 'POST', caminho: `/consultas/${enc(id)}/concluir` }),
    marcarFalta: (id: string) =>
      chamar<ConsultaDetalhada>({ metodo: 'POST', caminho: `/consultas/${enc(id)}/faltou` }),
    registrarEmLote: async (ids: string[], acao: 'concluida' | 'faltou') =>
      (
        await chamar<{ total: number }>({
          metodo: 'POST',
          caminho: '/consultas/lote',
          corpo: { ids, acao },
        })
      ).total,
  };

  // ─────────── bloqueios de agenda (Fase 31) ───────────
  const bloqueios = {
    listarBloqueios: (filtros: FiltrosBloqueios = {}) =>
      chamar<BloqueioDetalhado[]>({
        metodo: 'GET',
        caminho: '/bloqueios',
        consulta: { ...filtros },
      }),
    obterBloqueio: (id: string) =>
      chamar<BloqueioDetalhado>({ metodo: 'GET', caminho: `/bloqueios/${enc(id)}` }),
    previaBloqueio: async (entrada: EntradaFormBloqueio) =>
      (
        await chamar<{ consultasAtingidas: number }>({
          metodo: 'POST',
          caminho: '/bloqueios/previa',
          corpo: entrada,
        })
      ).consultasAtingidas,
    listarConsultasAtingidas: (filtros: { bloqueioId?: string; medicoId?: string } = {}) =>
      chamar<ConsultaDetalhada[]>({
        metodo: 'GET',
        caminho: '/agenda/atingidas',
        consulta: { ...filtros },
      }),
    bloquearAgenda: (entrada: EntradaFormBloqueio) =>
      chamar<ResultadoBloqueio>({ metodo: 'POST', caminho: '/bloqueios', corpo: entrada }),
    editarBloqueio: (id: string, entrada: EntradaFormBloqueio, versao: number) =>
      chamar<ResultadoBloqueio>({
        metodo: 'PUT',
        caminho: `/bloqueios/${enc(id)}`,
        corpo: entrada,
        versao,
      }),
    excluirBloqueio: async (id: string, versao: number, motivo?: string) => {
      await chamar<null>({
        metodo: 'POST',
        caminho: `/bloqueios/${enc(id)}/desfazer`,
        corpo: motivo ? { motivo } : {},
        versao,
      });
    },
  };

  // ─────────── lista de espera (Fase 44) ───────────
  const espera = {
    listarEspera: (filtros: FiltrosEspera = {}) =>
      chamar<ItemEsperaDetalhado[]>({
        metodo: 'GET',
        caminho: '/espera',
        consulta: { ...filtros },
      }),
    obterEspera: (id: string) =>
      chamar<ItemEsperaDetalhado>({ metodo: 'GET', caminho: `/espera/${enc(id)}` }),
    incluirEspera: (entrada: EntradaFormEspera) =>
      chamar<ItemEsperaDetalhado>({ metodo: 'POST', caminho: '/espera', corpo: entrada }),
    retirarEspera: (id: string, entrada: EntradaFormSaidaEspera, versao: number) =>
      chamar<ItemEsperaDetalhado>({
        metodo: 'POST',
        caminho: `/espera/${enc(id)}/retirar`,
        corpo: entrada,
        versao,
      }),
    listarVagasLiberadas: (filtros: { consultaId?: string; medicoId?: string } = {}) =>
      chamar<VagaComSugestoes[]>({
        metodo: 'GET',
        caminho: '/espera/vagas',
        consulta: { ...filtros },
      }),
  };

  // ─────────── convênios e procedimentos (Fase 45) ───────────
  const convenios = {
    listarOperadoras: () => chamar<OperadoraDetalhada[]>({ metodo: 'GET', caminho: '/convenios' }),
    obterOperadora: (id: string) =>
      chamar<OperadoraDetalhada>({ metodo: 'GET', caminho: `/convenios/${enc(id)}` }),
    criarOperadora: (entrada: EntradaOperadora) =>
      chamar<OperadoraDetalhada>({ metodo: 'POST', caminho: '/convenios', corpo: entrada }),
    editarOperadora: (id: string, entrada: EntradaOperadora, versao: number) =>
      chamar<OperadoraDetalhada>({
        metodo: 'PUT',
        caminho: `/convenios/${enc(id)}`,
        corpo: entrada,
        versao,
      }),
    desativarOperadora: (id: string, versao: number) =>
      chamar<OperadoraDetalhada>({
        metodo: 'POST',
        caminho: `/convenios/${enc(id)}/desativar`,
        versao,
      }),
    reativarOperadora: (id: string, versao: number) =>
      chamar<OperadoraDetalhada>({
        metodo: 'POST',
        caminho: `/convenios/${enc(id)}/reativar`,
        versao,
      }),
    salvarPlano: (
      operadoraId: string,
      planoId: string | null,
      entrada: EntradaPlano,
      versao: number,
    ) =>
      chamar<OperadoraDetalhada>({
        metodo: planoId ? 'PUT' : 'POST',
        caminho: planoId
          ? `/convenios/${enc(operadoraId)}/planos/${enc(planoId)}`
          : `/convenios/${enc(operadoraId)}/planos`,
        corpo: entrada,
        versao,
      }),
    buscarProcedimentos: (busca: string) =>
      chamar<ProcedimentoTuss[]>({
        metodo: 'GET',
        caminho: '/procedimentos',
        consulta: { busca },
      }),
    versaoTuss: () => chamar<VersaoTuss>({ metodo: 'GET', caminho: '/procedimentos/versao' }),
    obterPadroes: () =>
      chamar<PadroesProcedimento>({ metodo: 'GET', caminho: '/procedimentos/padroes' }),
    salvarPadroes: (padroes: PadroesProcedimento) =>
      chamar<PadroesProcedimento>({
        metodo: 'PUT',
        caminho: '/procedimentos/padroes',
        corpo: padroes,
      }),
    informarAutorizacao: (consultaId: string, numero: string, versao: number) =>
      chamar<ConsultaDetalhada>({
        metodo: 'POST',
        caminho: `/consultas/${enc(consultaId)}/autorizacao`,
        corpo: { numero },
        versao,
      }),
  };

  // ─────────── lembretes (Fase 46) ───────────
  const lembretes = {
    listarLembretes: (consultaId: string) =>
      chamar<Lembrete[]>({ metodo: 'GET', caminho: `/consultas/${enc(consultaId)}/lembretes` }),
    obterLembretePublico: (token: string) =>
      chamar<LembretePublico>({ metodo: 'GET', caminho: `/lembrete/${enc(token)}` }),
    responderLembrete: (token: string, acao: 'confirmar' | 'cancelar' | 'sair') =>
      chamar<LembretePublico>({
        metodo: 'POST',
        caminho: `/lembrete/${enc(token)}/resposta`,
        corpo: { acao },
      }),
  };

  // ─────────── Painel ───────────
  const painel = {
    listarAtividades: ({ limite = 10 }: { limite?: number } = {}) =>
      chamar<Atividade[]>({ metodo: 'GET', caminho: '/atividades', consulta: { limite } }),
    indicadoresPainel: () =>
      chamar<{ pacientesAtivos: number; medicosPlantao: number }>({
        metodo: 'GET',
        caminho: '/indicadores/cadastros',
      }),
  };

  return {
    ...pacientes,
    ...medicos,
    ...consultas,
    ...bloqueios,
    ...espera,
    ...convenios,
    ...lembretes,
    ...painel,
  };
}

export type ClienteCadastros = ReturnType<typeof criarClienteCadastros>;
