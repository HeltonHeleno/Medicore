/**
 * Serviço da Gestão de leitos (processos L1–L9).
 * Toda gravação revalida as regras dentro da transação, com releitura das coleções (M34).
 */
import { to } from '@medicore/dominio/i18n/pt-BR/operacoes';
import { JANELAS_CORRECAO_H, POR_PAGINA } from '@medicore/dominio/config/limites';
import { higienizacaoRefMin, parametro } from '@medicore/dominio/config/registro-parametros';
import {
  departamentoDoSetor,
  ehSetorInternacao,
  leitoAtivo,
  nomeSetor,
  tipoSetor,
} from '@medicore/dominio/utils/estrutura';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { te } from '@medicore/dominio/i18n/pt-BR/emergencia';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';
import type {
  EntradaAlta,
  EntradaBloqueioLeito,
  EntradaEdicaoInternacao,
  EntradaInternacao,
  EntradaSolicitacaoEletiva,
  EntradaTransferencia,
} from '@medicore/dominio/schemas/internacao';
import type {
  Diagnostico,
  EventoInternacao,
  Consulta,
  FiltrosInternacoes,
  FiltrosLeitos,
  Internacao,
  InternacaoDetalhada,
  Leito,
  LeitoAvaliado,
  LeitoDetalhado,
  Medico,
  Paciente,
  Paginado,
  Precaucao,
  SetorId,
  SolicitacaoDetalhada,
  SolicitacaoLeito,
} from '@medicore/dominio/types';
import { alergiasDoPaciente, situacaoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { autorAtual } from '@medicore/dominio/utils/autor';
import { filtrarPorTermo, paginar } from '@medicore/dominio/utils/busca';
import {
  avaliarLeitos,
  motivosIncompatibilidade,
  perfilDoPaciente,
} from '@medicore/dominio/utils/compatibilidade-leito';
import { dataDoInstante, hojeNoFuso, idade, somarDias } from '@medicore/dominio/utils/datas';
import { gerarId } from '@medicore/dominio/utils/id';
import { encerrarPrescricoesDaAlta, reabrirPrescricoesDaAlta } from './prescricao';
import { pesoRisco } from '@medicore/dominio/utils/fila';
import { agora } from '@medicore/dominio/utils/relogio';
import {
  diaDeInternacao,
  dentroDaJanela,
  limiteDaJanela,
  minutosDesde,
  permanencia,
} from '@medicore/dominio/utils/tempos';
import { registrarAtividade } from './atividades';
import { repoConsultas, repoPacientes } from './colecoes';
import {
  repoAtendimentos,
  repoInternacoes,
  repoLeitos,
  repoSetores,
  repoSolicitacoes,
} from './colecoes-operacoes';
import { executar } from './infra';
import {
  cancelarSolicitacaoInterna,
  codigoLeito,
  conferirJanela,
  conferirSetorDesejado,
  diagnosticoDe,
  conferirVersao,
  conflito,
  desfazerObito,
  erroCampo,
  erroSituacao,
  rotuloDiagnostico,
  liberarParaHigienizacao,
  medicoAtivo,
  medicosAtivosPorDepartamento,
  momentoAtual,
  nomeMedico,
  nomePaciente,
  obterOu,
  pacienteAtivo,
  registrarObito,
  situacaoDoPaciente,
  solicitacaoAberta,
  transicaoInvalida,
  validarCom,
} from './operacoes-comum';
import { garantirTabelaCid } from './cid10';
import { nomeExibicaoPaciente } from './pacientes';
import { transacao } from './repositorio';

const ta = t.textosAtividade;
const esquemas = () => import('@medicore/dominio/schemas/internacao');

// ───────────────────────── leitura: leitos ─────────────────────────

/** Leito pronto para o mapa: ocupante, reserva e destaques de tempo (R-L9, R-L13, R-L14). */
function detalharLeito(l: Leito): LeitoDetalhado {
  const minutosNoStatus = minutosDesde(l.desde);
  const tipo = tipoSetor(setores(), l.setorId);
  const d: LeitoDetalhado = {
    ...l,
    setorNome: nomeDoSetor(l.setorId),
    ...(tipo ? { setorTipo: tipo } : {}),
    minutosNoStatus,
  };
  const hoje = hojeNoFuso();

  if (l.status === 'ocupado') {
    const int = l.internacaoId ? repoInternacoes.obter(l.internacaoId) : undefined;
    const ate = l.atendimentoId ? repoAtendimentos.obter(l.atendimentoId) : undefined;
    const pacienteId = int?.pacienteId ?? ate?.pacienteId;
    const p = pacienteId ? repoPacientes.obter(pacienteId) : undefined;
    d.ocupante = {
      pacienteId,
      nome: p ? nomeExibicaoPaciente(p) : (ate?.provisorio?.descricao ?? '—'),
      idade: p ? idade(p.dataNascimento) : ate?.provisorio?.idadeAproximada,
      internacaoId: int?.id,
      atendimentoId: ate?.id,
      atendimentoNumero: ate?.numero,
      diaInternacao: int ? diaDeInternacao(int.inicio) : undefined,
      temAlergia: p ? situacaoAlergias(p).temAlergia : false,
      alergiasNaoInformadas: p ? situacaoAlergias(p).naoInformadas : true,
      precaucao: int?.precaucao,
      previsaoAlta: int?.previsaoAlta,
      previsaoAltaVencida: Boolean(int?.previsaoAlta && int.previsaoAlta < hoje),
    };
  }
  if (l.status === 'reservado' && l.solicitacaoId) {
    const s = repoSolicitacoes.obter(l.solicitacaoId);
    if (s) {
      d.reserva = {
        solicitacaoId: s.id,
        pacienteNome: nomePaciente(s.pacienteId),
        prioridade: s.prioridade,
        desde: s.reservadaEm ?? l.desde,
      };
    }
    d.reservaLonga = minutosNoStatus > parametro('leitos.reservaDestaqueH') * 60;
  }
  if (l.status === 'higienizacao') {
    const ref = higienizacaoRefMin(l.higienizacao?.tipo ?? 'terminal');
    if (minutosNoStatus > 2 * ref) d.higienizacaoAtrasada = 'alerta';
    else if (minutosNoStatus > ref) d.higienizacaoAtrasada = 'destaque';
  }
  if (l.status === 'bloqueado' && l.bloqueio?.previsaoLiberacao) {
    d.liberacaoVencida = l.bloqueio.previsaoLiberacao < hoje;
  }
  return d;
}

/** Fase 34: a ordem e os nomes vêm dos setores cadastrados. */
const setores = () => repoSetores.todos();
const nomeDoSetor = (id: string) => nomeSetor(setores(), id);
function porSetorECodigo(): (a: Leito, b: Leito) => number {
  const ordem = new Map(setores().map((x) => [x.id, x.ordem]));
  const o = (id: string) => ordem.get(id) ?? 999;
  return (a, b) => o(a.setorId) - o(b.setorId) || a.codigo.localeCompare(b.codigo);
}

export const listarLeitos = (filtros: FiltrosLeitos = {}): Promise<LeitoDetalhado[]> =>
  executar(() =>
    repoLeitos
      .todos()
      .filter(
        (l) =>
          // Fase 34 (R-ES2): o leito desativado sai do mapa.
          leitoAtivo(l) &&
          (!filtros.setorId || l.setorId === filtros.setorId) &&
          (!filtros.status || l.status === filtros.status) &&
          (!filtros.perfil || l.perfil === filtros.perfil) &&
          (!filtros.soIsolamento || l.isolamento),
      )
      .sort(porSetorECodigo())
      .map(detalharLeito),
  );

export const obterLeito = (id: string): Promise<LeitoDetalhado> =>
  executar(() => detalharLeito(obterOu(repoLeitos.obter(id), t.erros.leitoNaoEncontrado)));

/** M24: leitos ocupados por pacientes cujo nome (ou nome social) bate com a busca. */
export const buscarPacienteNoMapa = (termo: string): Promise<LeitoDetalhado[]> =>
  executar(() => {
    const ocupados = repoLeitos
      .todos()
      .filter((l) => l.status === 'ocupado')
      .map(detalharLeito);
    // Como na lista de pacientes: acha pelo nome civil ou social, mas mostra só o de exibição (R-X5).
    const nomeCivil = (l: LeitoDetalhado) =>
      l.ocupante?.pacienteId ? repoPacientes.obter(l.ocupante.pacienteId)?.nome : undefined;
    return filtrarPorTermo(ocupados, termo, {
      textos: (l) => [l.ocupante?.nome, nomeCivil(l)],
    }).sort(porSetorECodigo());
  });

/** Histórico de ocupação do leito nos últimos N dias (17.10). */
export const historicoLeito = (id: string, dias = 30): Promise<InternacaoDetalhada[]> =>
  executar(() => {
    const limite = agora().getTime() - dias * 86_400_000;
    return repoInternacoes
      .todos()
      .filter(
        (i) =>
          (i.leitoId === id ||
            i.eventos.some((e) => e.tipo === 'transferida' && e.de === codigoLeito(id))) &&
          new Date(i.alta?.em ?? agora()).getTime() >= limite,
      )
      .sort((a, b) => b.inicio.localeCompare(a.inicio))
      .map(detalharInternacao);
  });

export interface CriterioCompatibilidade {
  pacienteId: string;
  precaucao: Precaucao;
  setorDesejado?: SetorId;
  solicitacaoId?: string;
  /** Observação (E4) usa só o setor Observação; a internação, só os de internação. */
  setor?: 'internacao' | 'observacao';
}

/** A11: leitos avaliados para um paciente (o sugerido primeiro). */
export function avaliarParaPaciente(
  c: CriterioCompatibilidade,
  ignorarLeitoId?: string,
): LeitoAvaliado[] {
  const paciente = obterOu(repoPacientes.obter(c.pacienteId), t.erros.pacienteNaoEncontrado);
  const tipo = c.setor ?? 'internacao';
  const leitos = repoLeitos.todos().filter(
    (l) =>
      l.id !== ignorarLeitoId &&
      // Fase 34 (R-ES2): o desativado nem aparece como opção.
      leitoAtivo(l) &&
      (tipo === 'observacao'
        ? tipoSetor(setores(), l.setorId) === 'observacao'
        : ehSetorInternacao(setores(), l.setorId)),
  );
  return avaliarLeitos(leitos, {
    perfil: perfilDoPaciente(idade(paciente.dataNascimento)),
    precaucao: c.precaucao,
    setorDesejado: c.setorDesejado,
    solicitacaoId: c.solicitacaoId,
  });
}

export const leitosCompativeis = (c: CriterioCompatibilidade, ignorarLeitoId?: string) =>
  executar(() => avaliarParaPaciente(c, ignorarLeitoId));

// ───────────────────────── leitura: internações ─────────────────────────

function detalharInternacao(i: Internacao): InternacaoDetalhada {
  const p = repoPacientes.obter(i.pacienteId);
  const leito = repoLeitos.obter(i.leitoId);
  const hoje = hojeNoFuso();
  const ativa = i.status === 'ativa';
  return {
    ...i,
    pacienteNome: p ? nomeExibicaoPaciente(p) : '—',
    pacienteIdade: p ? idade(p.dataNascimento) : undefined,
    ...alergiasDoPaciente(p),
    leitoCodigo: leito?.codigo ?? '—',
    setorId: leito?.setorId ?? '',
    setorNome: leito ? nomeDoSetor(leito.setorId) : '—',
    medicoNome: nomeMedico(i.medicoResponsavelId),
    permanenciaDias: permanencia(i.inicio, i.alta?.em),
    previsaoAltaVencida: ativa && Boolean(i.previsaoAlta && i.previsaoAlta < hoje),
    previsaoAltaHoje: ativa && i.previsaoAlta === hoje,
    ...(i.alta && dentroDaJanela(i.alta.registradaEm, JANELAS_CORRECAO_H.alta)
      ? { desfazerAltaAte: limiteDaJanela(i.alta.registradaEm, JANELAS_CORRECAO_H.alta) }
      : {}),
  };
}

export const listarInternacoes = (
  filtros: FiltrosInternacoes = {},
): Promise<Paginado<InternacaoDetalhada>> =>
  executar(() => {
    const status = filtros.status ?? 'ativa';
    const hoje = hojeNoFuso();
    let lista = repoInternacoes
      .todos()
      .filter((i) => i.status === status)
      .map(detalharInternacao)
      .filter(
        (i) =>
          (!filtros.setorId || i.setorId === filtros.setorId) &&
          (!filtros.medicoId || i.medicoResponsavelId === filtros.medicoId) &&
          (filtros.altaPrevista !== 'hoje' || i.previsaoAlta === hoje) &&
          (filtros.altaPrevista !== 'vencida' || i.previsaoAltaVencida),
      );
    lista = filtrarPorTermo(lista, filtros.busca, {
      textos: (i) => [i.pacienteNome, i.leitoCodigo],
    });
    lista.sort((a, b) =>
      status === 'ativa'
        ? a.leitoCodigo.localeCompare(b.leitoCodigo)
        : (b.alta?.em ?? '').localeCompare(a.alta?.em ?? ''),
    );
    return paginar(lista, filtros.pagina, filtros.porPagina ?? POR_PAGINA);
  });

export const obterInternacao = (id: string): Promise<InternacaoDetalhada> =>
  executar(() =>
    detalharInternacao(obterOu(repoInternacoes.obter(id), t.erros.internacaoNaoEncontrada)),
  );

/** R-X8: consultas agendadas durante a internação (até a previsão de alta ou 7 dias). */
export function consultasNaInternacao(i: Internacao): Consulta[] {
  const hoje = hojeNoFuso();
  const ate = i.previsaoAlta && i.previsaoAlta > hoje ? i.previsaoAlta : somarDias(hoje, 7);
  return repoConsultas
    .todos()
    .filter(
      (c) =>
        c.pacienteId === i.pacienteId &&
        c.status === 'agendada' &&
        new Date(c.inicio).getTime() >= agora().getTime() &&
        dataDoInstante(c.inicio) <= ate,
    )
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export const consultasDuranteInternacao = (internacaoId: string): Promise<Consulta[]> =>
  executar(() =>
    consultasNaInternacao(
      obterOu(repoInternacoes.obter(internacaoId), t.erros.internacaoNaoEncontrada),
    ),
  );

// ───────────────────────── leitura: solicitações ─────────────────────────

function detalharSolicitacao(s: SolicitacaoLeito): SolicitacaoDetalhada {
  const esperaMin = minutosDesde(s.criadoEm);
  return {
    ...s,
    pacienteNome: nomePaciente(s.pacienteId),
    atendimentoNumero: s.atendimentoId
      ? repoAtendimentos.obter(s.atendimentoId)?.numero
      : undefined,
    leitoReservadoCodigo: s.leitoReservadoId ? codigoLeito(s.leitoReservadoId) : undefined,
    esperaMin,
    reservaLonga:
      s.status === 'reservada' &&
      !!s.reservadaEm &&
      minutosDesde(s.reservadaEm) > parametro('leitos.reservaDestaqueH') * 60,
    esperaLonga:
      s.origem === 'emergencia' && esperaMin > parametro('leitos.aguardandoLeitoAlertaH') * 60,
  };
}

/** L6 / L9: pedidos em aberto, por prioridade e depois espera (ou data prevista). */
export const listarSolicitacoes = (): Promise<SolicitacaoDetalhada[]> =>
  executar(() =>
    repoSolicitacoes
      .todos()
      .filter(solicitacaoAberta)
      .sort(
        (a, b) =>
          pesoRisco(a.prioridade) - pesoRisco(b.prioridade) ||
          (a.dataPrevista ?? dataDoInstante(a.criadoEm)).localeCompare(
            b.dataPrevista ?? dataDoInstante(b.criadoEm),
          ) ||
          a.criadoEm.localeCompare(b.criadoEm),
      )
      .map(detalharSolicitacao),
  );

export const obterSolicitacao = (id: string): Promise<SolicitacaoDetalhada> =>
  executar(() =>
    detalharSolicitacao(obterOu(repoSolicitacoes.obter(id), tl.regras.solicitacaoFechada)),
  );

// ───────────────────────── escrita ─────────────────────────

function internacaoAtiva(id: string, versao?: number): Internacao {
  const i = obterOu(repoInternacoes.obter(id), t.erros.internacaoNaoEncontrada);
  if (i.status !== 'ativa') throw transicaoInvalida(tl.regras.internacaoEncerrada);
  if (versao !== undefined) conferirVersao(i, versao);
  return i;
}

/** R-L2, R-L5, R-L6: confere o leito para o paciente; a exceção exige justificativa. */
function conferirLeito(
  leito: Leito,
  paciente: Paciente,
  precaucao: Precaucao,
  opcoes: { solicitacaoId?: string; justificativa?: string; campo: string },
) {
  if (!ehSetorInternacao(setores(), leito.setorId))
    throw erroCampo(opcoes.campo, tl.regras.observacaoSoEmergencia);
  const motivos = motivosIncompatibilidade(leito, {
    perfil: perfilDoPaciente(idade(paciente.dataNascimento)),
    precaucao,
    solicitacaoId: opcoes.solicitacaoId,
  });
  if (motivos.includes('situacao')) {
    throw conflito('leito_indisponivel', to.leitoIndisponivel, opcoes.campo);
  }
  if (!opcoes.justificativa) {
    if (motivos.includes('perfil')) throw erroCampo('justificativa', tl.regras.perfilIncompativel);
    if (motivos.includes('isolamento')) throw erroCampo('justificativa', tl.regras.semIsolamento);
  }
}

/** L1 (eletiva ou transferência externa) e L6 (pelo pedido de leito). */
export const internar = async (entrada: EntradaInternacao): Promise<Internacao> => {
  const { esquemaInternacao } = await esquemas();
  const dados = validarCom(esquemaInternacao, entrada);
  if (dados.diagnostico?.principal) await garantirTabelaCid();
  return executar(() =>
    transacao(() => {
      const paciente = pacienteAtivo(dados.pacienteId);
      medicoAtivo(dados.medicoResponsavelId, 'medicoResponsavelId');
      const diagnosticoInformado = diagnosticoDe(dados.diagnostico, paciente.sexo);
      const sol = dados.solicitacaoId ? repoSolicitacoes.obter(dados.solicitacaoId) : undefined;
      if (
        dados.solicitacaoId &&
        (!sol || !solicitacaoAberta(sol) || sol.pacienteId !== paciente.id)
      ) {
        throw transicaoInvalida(tl.regras.solicitacaoFechada);
      }
      const situacao = situacaoDoPaciente(paciente.id);
      const erro = erroSituacao(paciente, situacao, { internacao: true });
      if (erro) throw erro;
      // R-X1: paciente em atendimento só é internado pelo pedido do próprio atendimento.
      if (situacao.atendimento && sol?.atendimentoId !== situacao.atendimento.id) {
        throw erroSituacao(paciente, situacao, { atendimento: true })!;
      }
      if (dados.origem === 'emergencia' && !sol?.atendimentoId) {
        throw erroCampo('origem', tl.regras.emAtendimentoUsePedido);
      }

      const leito = obterOu(repoLeitos.obter(dados.leitoId), t.erros.leitoNaoEncontrado);
      conferirLeito(leito, paciente, dados.precaucao, {
        solicitacaoId: sol?.id,
        justificativa: dados.justificativa,
        campo: 'leitoId',
      });

      const momento = momentoAtual();
      const autor = autorAtual();
      const origem = sol?.atendimentoId ? 'emergencia' : dados.origem;
      // Fase 35: sem CID na internação, vale o do pedido de leito (a hipótese da emergência).
      const diagnostico = diagnosticoInformado ?? sol?.diagnostico;
      const internacao = repoInternacoes.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        pacienteId: paciente.id,
        leitoId: leito.id,
        medicoResponsavelId: dados.medicoResponsavelId,
        origem,
        ...(origem === 'transferencia_externa' && dados.hospitalOrigem
          ? { hospitalOrigem: dados.hospitalOrigem }
          : {}),
        ...(sol ? { solicitacaoId: sol.id } : {}),
        ...(sol?.atendimentoId ? { atendimentoId: sol.atendimentoId } : {}),
        motivo: dados.motivo,
        ...(diagnostico ? { diagnostico } : {}),
        precaucao: dados.precaucao,
        inicio: dados.inicio,
        ...(dados.previsaoAlta ? { previsaoAlta: dados.previsaoAlta } : {}),
        status: 'ativa',
        eventos: [
          {
            tipo: 'internada',
            em: dados.inicio,
            autor,
            para: leito.codigo,
            ...(dados.justificativa ? { justificativa: dados.justificativa } : {}),
          },
        ],
      });
      repoLeitos.atualizar(leito.id, {
        status: 'ocupado',
        internacaoId: internacao.id,
        atendimentoId: undefined,
        solicitacaoId: undefined,
        higienizacao: undefined,
        bloqueio: undefined,
        desde: momento,
      });

      if (sol) {
        // A reserva era de outro leito: libera.
        if (sol.leitoReservadoId && sol.leitoReservadoId !== leito.id) {
          const reservado = repoLeitos.obter(sol.leitoReservadoId);
          if (reservado?.status === 'reservado' && reservado.solicitacaoId === sol.id) {
            repoLeitos.atualizar(reservado.id, {
              status: 'livre',
              solicitacaoId: undefined,
              desde: momento,
            });
          }
        }
        repoSolicitacoes.atualizar(sol.id, {
          status: 'atendida',
          internacaoId: internacao.id,
          leitoReservadoId: undefined,
        });
        const a = sol.atendimentoId ? repoAtendimentos.obter(sol.atendimentoId) : undefined;
        if (a) {
          if (a.leitoObservacaoId) {
            const obs = repoLeitos.obter(a.leitoObservacaoId);
            if (obs?.status === 'ocupado' && obs.atendimentoId === a.id)
              liberarParaHigienizacao(obs.id);
          }
          repoAtendimentos.atualizar(a.id, {
            status: 'encerrado',
            solicitacaoId: sol.id,
            statusAntesDoLeito: undefined,
            desfecho: {
              tipo: 'internacao',
              em: dados.inicio,
              internacaoId: internacao.id,
              registradoEm: momento,
              statusAnterior: a.statusAntesDoLeito ?? 'em_atendimento',
            },
            eventos: [...a.eventos, { tipo: 'desfecho', em: momento, autor, para: 'internacao' }],
          });
          registrarAtividade(
            'emergencia_desfecho',
            ta.emergenciaDesfecho(a.numero, te.desfechos.internacao),
            a.id,
          );
        }
      }

      registrarAtividade(
        'paciente_internado',
        ta.pacienteInternado(nomeExibicaoPaciente(paciente), leito.codigo),
        internacao.id,
      );
      return internacao;
    }),
  );
};

/** L2 */
export const transferir = async (
  id: string,
  entrada: EntradaTransferencia,
  versao: number,
): Promise<Internacao> => {
  const { esquemaTransferencia } = await esquemas();
  const dados = validarCom(esquemaTransferencia, entrada);
  return executar(() =>
    transacao(() => {
      const int = internacaoAtiva(id, versao);
      if (dados.leitoDestinoId === int.leitoId)
        throw erroCampo('leitoDestinoId', tl.regras.mesmoLeito);
      const paciente = obterOu(repoPacientes.obter(int.pacienteId), t.erros.pacienteNaoEncontrado);
      const destino = obterOu(repoLeitos.obter(dados.leitoDestinoId), t.erros.leitoNaoEncontrado);
      conferirLeito(destino, paciente, int.precaucao, {
        justificativa: dados.justificativa,
        campo: 'leitoDestinoId',
      });
      const origem = obterOu(repoLeitos.obter(int.leitoId), t.erros.leitoNaoEncontrado);
      const momento = momentoAtual();
      liberarParaHigienizacao(origem.id, int.precaucao);
      repoLeitos.atualizar(destino.id, {
        status: 'ocupado',
        internacaoId: int.id,
        higienizacao: undefined,
        desde: momento,
      });
      const atualizada = repoInternacoes.atualizar(int.id, {
        leitoId: destino.id,
        eventos: [
          ...int.eventos,
          {
            tipo: 'transferida',
            em: momento,
            autor: autorAtual(),
            de: origem.codigo,
            para: destino.codigo,
            motivo: dados.motivo,
            ...(dados.justificativa ? { justificativa: dados.justificativa } : {}),
          },
        ],
      });
      registrarAtividade(
        'paciente_transferido',
        ta.pacienteTransferido(nomeExibicaoPaciente(paciente), origem.codigo, destino.codigo),
        int.id,
      );
      return atualizada;
    }),
  );
};

export interface ResultadoAlta {
  internacao: Internacao;
  /** R-X7: consultas futuras canceladas pelo óbito. */
  consultasCanceladas: number;
  leitoCodigo: string;
}

/** L3 (com o óbito, R-X7). */
export const darAlta = async (
  id: string,
  entrada: EntradaAlta,
  versao: number,
): Promise<ResultadoAlta> => {
  const { esquemaAlta } = await esquemas();
  const dados = validarCom(esquemaAlta, entrada);
  await garantirTabelaCid();
  return executar(() =>
    transacao(() => {
      const int = internacaoAtiva(id, versao);
      // R-CID1: o CID principal é obrigatório na alta.
      const diagnostico = diagnosticoDe(dados.diagnostico, sexoDoPaciente(int.pacienteId), true)!;
      // Os campos de data e hora têm precisão de minuto: compara no mesmo nível, para que uma
      // alta registrada no mesmo minuto da internação (início com segundos) seja aceita.
      const minuto = (iso: string) => Math.floor(new Date(iso).getTime() / 60_000);
      if (minuto(dados.em) < minuto(int.inicio)) {
        throw erroCampo('em', tl.regras.altaAntesInicio);
      }
      const momento = momentoAtual();
      const leito = liberarParaHigienizacao(int.leitoId, int.precaucao);
      const internacao = repoInternacoes.atualizar(int.id, {
        status: 'encerrada',
        diagnostico,
        alta: {
          tipo: dados.tipo,
          em: dados.em,
          registradaEm: momento,
          ...(dados.tipo === 'transferencia' && dados.hospitalDestino
            ? { hospitalDestino: dados.hospitalDestino }
            : {}),
          ...(dados.observacao ? { observacao: dados.observacao } : {}),
        },
        eventos: [
          ...int.eventos,
          ...eventoDiagnostico(int.diagnostico, diagnostico, momento),
          { tipo: 'alta', em: momento, autor: autorAtual(), para: dados.tipo },
        ],
      });
      registrarAtividade(
        'alta_registrada',
        ta.altaRegistrada(nomePaciente(int.pacienteId), tl.tiposAlta[dados.tipo]),
        int.id,
      );
      // Fase 48 (BL-21): a alta encerra a prescrição.
      encerrarPrescricoesDaAlta(int.id, dados.tipo, momento);
      const consultasCanceladas =
        dados.tipo === 'obito'
          ? registrarObito(int.pacienteId, dados.em, { tipo: 'internacao', id: int.id })
          : 0;
      return { internacao, consultasCanceladas, leitoCodigo: leito.codigo };
    }),
  );
};

/** L8 / R-L12: até 6 h, com motivo, e só se o leito original estiver livre ou em higienização. */
export const desfazerAlta = async (
  id: string,
  motivo: string,
  versao: number,
): Promise<{ internacao: Internacao; obitoDesfeito: boolean }> => {
  const { esquemaMotivo } = await esquemas();
  const dados = validarCom(esquemaMotivo, { motivo });
  return executar(() =>
    transacao(() => {
      const int = obterOu(repoInternacoes.obter(id), t.erros.internacaoNaoEncontrada);
      if (int.status !== 'encerrada' || !int.alta || int.arquivado)
        throw transicaoInvalida(tl.regras.internacaoAtiva);
      conferirVersao(int, versao);
      conferirJanela(int.alta.registradaEm, JANELAS_CORRECAO_H.alta);
      const leito = obterOu(repoLeitos.obter(int.leitoId), t.erros.leitoNaoEncontrado);
      if (leito.status !== 'higienizacao' && leito.status !== 'livre') {
        throw conflito('leito_indisponivel', tl.regras.leitoOriginalOcupado, 'leitoId');
      }
      const obito = int.alta.tipo === 'obito';
      if (obito) desfazerObito(int.pacienteId);
      reabrirPrescricoesDaAlta(int.id, int.alta.registradaEm);
      const paciente = obterOu(repoPacientes.obter(int.pacienteId), t.erros.pacienteNaoEncontrado);
      const erro = erroSituacao(paciente, situacaoDoPaciente(paciente.id), {
        internacao: true,
        atendimento: true,
      });
      if (erro) throw erro;
      const momento = momentoAtual();
      repoLeitos.atualizar(leito.id, {
        status: 'ocupado',
        internacaoId: int.id,
        higienizacao: undefined,
        desde: momento,
      });
      const internacao = repoInternacoes.atualizar(int.id, {
        status: 'ativa',
        alta: undefined,
        eventos: [
          ...int.eventos,
          { tipo: 'alta_desfeita', em: momento, autor: autorAtual(), motivo: dados.motivo },
        ],
      });
      registrarAtividade(
        'alta_desfeita',
        ta.altaDesfeita(nomeExibicaoPaciente(paciente), dados.motivo),
        int.id,
      );
      return { internacao, obitoDesfeito: obito };
    }),
  );
};

export interface ResultadoLote {
  concluidos: string[];
  /** Leitos que mudaram de situação (E-16) e foram pulados. */
  ignorados: string[];
}

/** L4: concluir a higienização de um ou vários leitos (numa transação; os que mudaram são pulados). */
export const concluirHigienizacao = (
  itens: { id: string; versao: number }[],
): Promise<ResultadoLote> =>
  executar(() =>
    transacao(() => {
      const r: ResultadoLote = { concluidos: [], ignorados: [] };
      const momento = momentoAtual();
      for (const { id, versao } of itens) {
        const l = repoLeitos.obter(id);
        if (!l || l.status !== 'higienizacao' || l.versao !== versao) {
          r.ignorados.push(id);
          continue;
        }
        repoLeitos.atualizar(id, { status: 'livre', higienizacao: undefined, desde: momento });
        r.concluidos.push(id);
      }
      return r;
    }),
  );

/** L4 "Desfazer" (10 s): volta para higienização mantendo o início original. */
export const reverterHigienizacao = (
  id: string,
  versao: number,
  anterior: { desde: string; tipo: 'terminal' | 'isolamento' },
): Promise<Leito> =>
  executar(() =>
    transacao(() => {
      const l = obterOu(repoLeitos.obter(id), t.erros.leitoNaoEncontrado);
      if (l.status !== 'livre') throw transicaoInvalida();
      conferirVersao(l, versao);
      return repoLeitos.atualizar(id, {
        status: 'higienizacao',
        desde: anterior.desde,
        higienizacao: { tipo: anterior.tipo },
      });
    }),
  );

/** L5 / R-L4 */
export const bloquear = async (
  id: string,
  entrada: EntradaBloqueioLeito,
  versao: number,
): Promise<Leito> => {
  const { esquemaBloqueioLeito } = await esquemas();
  const dados = validarCom(esquemaBloqueioLeito, entrada);
  return executar(() =>
    transacao(() => {
      const l = obterOu(repoLeitos.obter(id), t.erros.leitoNaoEncontrado);
      if (l.status !== 'livre' && l.status !== 'higienizacao')
        throw transicaoInvalida(tl.regras.bloquearSoLivre);
      conferirVersao(l, versao);
      const momento = momentoAtual();
      const leito = repoLeitos.atualizar(id, {
        status: 'bloqueado',
        higienizacao: undefined,
        desde: momento,
        bloqueio: {
          motivo: dados.motivo,
          ...(dados.previsaoLiberacao ? { previsaoLiberacao: dados.previsaoLiberacao } : {}),
          em: momento,
          autor: autorAtual(),
        },
      });
      registrarAtividade('leito_bloqueado', ta.leitoBloqueado(l.codigo, dados.motivo), id);
      return leito;
    }),
  );
};

export const desbloquear = (id: string, versao: number): Promise<Leito> =>
  executar(() =>
    transacao(() => {
      const l = obterOu(repoLeitos.obter(id), t.erros.leitoNaoEncontrado);
      if (l.status !== 'bloqueado') throw transicaoInvalida();
      conferirVersao(l, versao);
      const leito = repoLeitos.atualizar(id, {
        status: 'livre',
        bloqueio: undefined,
        desde: momentoAtual(),
      });
      registrarAtividade('leito_desbloqueado', ta.leitoDesbloqueado(l.codigo), id);
      return leito;
    }),
  );

/** L7: um evento por campo alterado. */
export const editarInternacao = async (
  id: string,
  entrada: EntradaEdicaoInternacao,
  versao: number,
): Promise<Internacao> => {
  const { esquemaEdicaoInternacao } = await esquemas();
  const dados = validarCom(esquemaEdicaoInternacao, entrada);
  if (dados.diagnostico?.principal) await garantirTabelaCid();
  return executar(() =>
    transacao(() => {
      const int = internacaoAtiva(id, versao);
      // Fase 35: sem CID na edição, continua o que estava.
      const diagnostico =
        diagnosticoDe(dados.diagnostico, sexoDoPaciente(int.pacienteId)) ?? int.diagnostico;
      if (dados.medicoResponsavelId !== int.medicoResponsavelId) {
        medicoAtivo(dados.medicoResponsavelId, 'medicoResponsavelId');
      }
      if (dados.previsaoAlta && dados.previsaoAlta < dataDoInstante(int.inicio)) {
        throw erroCampo('previsaoAlta', tl.regras.previsaoAntesInicio);
      }
      const leito = repoLeitos.obter(int.leitoId);
      if (
        dados.precaucao !== int.precaucao &&
        dados.precaucao !== 'padrao' &&
        !leito?.isolamento &&
        !dados.justificativa
      ) {
        throw erroCampo('justificativa', tl.regras.precaucaoSemIsolamento);
      }
      const em = momentoAtual();
      const autor = autorAtual();
      const eventos = [...int.eventos];
      if (dados.medicoResponsavelId !== int.medicoResponsavelId) {
        eventos.push({
          tipo: 'responsavel_alterado',
          em,
          autor,
          de: nomeMedico(int.medicoResponsavelId),
          para: nomeMedico(dados.medicoResponsavelId),
        });
      }
      if ((dados.previsaoAlta ?? '') !== (int.previsaoAlta ?? '')) {
        eventos.push({
          tipo: 'previsao_alterada',
          em,
          autor,
          de: int.previsaoAlta,
          para: dados.previsaoAlta,
        });
      }
      if (dados.precaucao !== int.precaucao) {
        eventos.push({
          tipo: 'precaucao_alterada',
          em,
          autor,
          de: int.precaucao,
          para: dados.precaucao,
          ...(dados.justificativa ? { justificativa: dados.justificativa } : {}),
        });
      }
      if (dados.motivo !== int.motivo) {
        eventos.push({ tipo: 'motivo_alterado', em, autor, de: int.motivo, para: dados.motivo });
      }
      eventos.push(...eventoDiagnostico(int.diagnostico, diagnostico, em));
      return repoInternacoes.atualizar(id, {
        medicoResponsavelId: dados.medicoResponsavelId,
        previsaoAlta: dados.previsaoAlta,
        precaucao: dados.precaucao,
        motivo: dados.motivo,
        diagnostico,
        eventos,
      });
    }),
  );
};

/** Fase 35: o paciente da internação (para a restrição de sexo do CID). */
const sexoDoPaciente = (pacienteId: string) => repoPacientes.obter(pacienteId)?.sexo;

/** Fase 35: o evento "CID alterado" quando o diagnóstico muda (de/para = os rótulos). */
function eventoDiagnostico(
  antes: Diagnostico | undefined,
  depois: Diagnostico | undefined,
  em: string,
): EventoInternacao[] {
  const de = rotuloDiagnostico(antes);
  const para = rotuloDiagnostico(depois);
  if (de === para || !para) return [];
  return [{ tipo: 'diagnostico_alterado', em, autor: autorAtual(), ...(de ? { de } : {}), para }];
}

/** L9: pedido de leito para internação eletiva (prioridade verde; amarelo com justificativa). */
export const solicitarLeitoEletivo = async (
  entrada: EntradaSolicitacaoEletiva,
): Promise<SolicitacaoLeito> => {
  const { esquemaSolicitacaoEletiva } = await esquemas();
  const dados = validarCom(esquemaSolicitacaoEletiva, entrada);
  if (dados.diagnostico?.principal) await garantirTabelaCid();
  return executar(() =>
    transacao(() => {
      conferirSetorDesejado(dados.setorDesejado);
      const paciente = pacienteAtivo(dados.pacienteId);
      const diagnostico = diagnosticoDe(dados.diagnostico, paciente.sexo);
      const erro = erroSituacao(paciente, situacaoDoPaciente(paciente.id), {
        internacao: true,
        atendimento: true,
        solicitacao: true,
      });
      if (erro) throw erro;
      const momento = momentoAtual();
      return repoSolicitacoes.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        origem: 'eletiva',
        pacienteId: paciente.id,
        setorDesejado: dados.setorDesejado,
        precaucao: dados.precaucao,
        motivo: dados.motivo,
        ...(diagnostico ? { diagnostico } : {}),
        dataPrevista: dados.dataPrevista,
        prioridade: dados.prioridade ?? 'verde',
        ...(dados.justificativaPrioridade
          ? { justificativaPrioridade: dados.justificativaPrioridade }
          : {}),
        status: 'pendente',
        autor: autorAtual(),
      });
    }),
  );
};

function solicitacaoEmAberto(id: string, versao: number): SolicitacaoLeito {
  const s = obterOu(repoSolicitacoes.obter(id), tl.regras.solicitacaoFechada);
  if (!solicitacaoAberta(s)) throw transicaoInvalida(tl.regras.solicitacaoFechada);
  conferirVersao(s, versao);
  return s;
}

/** L6 "Reservar": o leito fica reservado para o pedido (R-L9). */
export const reservarLeito = (
  solicitacaoId: string,
  leitoId: string,
  versao: number,
): Promise<SolicitacaoLeito> =>
  executar(() =>
    transacao(() => {
      const s = solicitacaoEmAberto(solicitacaoId, versao);
      const paciente = obterOu(repoPacientes.obter(s.pacienteId), t.erros.pacienteNaoEncontrado);
      const leito = obterOu(repoLeitos.obter(leitoId), t.erros.leitoNaoEncontrado);
      if (leito.id !== s.leitoReservadoId) {
        if (!ehSetorInternacao(setores(), leito.setorId))
          throw erroCampo('leitoId', tl.regras.observacaoSoEmergencia);
        const motivos = motivosIncompatibilidade(leito, {
          perfil: perfilDoPaciente(idade(paciente.dataNascimento)),
          precaucao: s.precaucao,
        });
        if (motivos.includes('situacao')) {
          throw conflito('leito_indisponivel', to.leitoIndisponivel, 'leitoId');
        }
        if (motivos.includes('perfil')) throw erroCampo('leitoId', tl.regras.perfilIncompativel);
        if (motivos.includes('isolamento')) throw erroCampo('leitoId', tl.regras.semIsolamento);
      }
      const momento = momentoAtual();
      if (s.leitoReservadoId && s.leitoReservadoId !== leito.id) {
        repoLeitos.atualizar(s.leitoReservadoId, {
          status: 'livre',
          solicitacaoId: undefined,
          desde: momento,
        });
      }
      repoLeitos.atualizar(leito.id, { status: 'reservado', solicitacaoId: s.id, desde: momento });
      return repoSolicitacoes.atualizar(s.id, {
        status: 'reservada',
        leitoReservadoId: leito.id,
        reservadaEm: momento,
      });
    }),
  );

/** L6: cancelar só a reserva (o pedido volta a pendente). */
export const cancelarReserva = (solicitacaoId: string, versao: number): Promise<SolicitacaoLeito> =>
  executar(() =>
    transacao(() => {
      const s = solicitacaoEmAberto(solicitacaoId, versao);
      if (s.status !== 'reservada' || !s.leitoReservadoId) throw transicaoInvalida();
      repoLeitos.atualizar(s.leitoReservadoId, {
        status: 'livre',
        solicitacaoId: undefined,
        desde: momentoAtual(),
      });
      return repoSolicitacoes.atualizar(s.id, {
        status: 'pendente',
        leitoReservadoId: undefined,
        reservadaEm: undefined,
      });
    }),
  );

/** L6 "Cancelar": libera a reserva e devolve o atendimento ao status anterior (R-E15). */
export const cancelarSolicitacao = async (
  id: string,
  motivo: string,
  versao: number,
): Promise<SolicitacaoLeito> => {
  const { esquemaMotivo } = await esquemas();
  const dados = validarCom(esquemaMotivo, { motivo });
  return executar(() =>
    transacao(() =>
      cancelarSolicitacaoInterna(solicitacaoEmAberto(id, versao), dados.motivo, true),
    ),
  );
};

/** L1 passo 6: médicos ativos para responsável, os do departamento ligado ao setor primeiro. */
export const medicosResponsaveis = (setorId?: string): Promise<Medico[]> =>
  executar(() => medicosAtivosPorDepartamento(departamentoDoSetor(setores(), setorId)));
