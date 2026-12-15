/**
 * Serviço da Emergência (processos E1–E10).
 * As ações seguem a matriz de ações por estado; o que não vale no estado atual dá E-16.
 *
 * Fase 26: cópia de `apps/web/src/services/emergencia.ts` (que continua em uso no navegador até a
 * Fase 27), rodando sobre a unidade de trabalho da API (`unidade.ts`, R-API3). Mudou só o que é do
 * servidor: as leituras de tabelas que crescem sempre (consultas, movimentações) e a versão atual no 412.
 */
import { alergiasDoPaciente } from '@medicore/dominio/utils/alergias-situacao';
import * as esquemas from '@medicore/dominio/schemas/emergencia';
import { to } from '@medicore/dominio/i18n/pt-BR/operacoes';
import { DESFECHO_PERMITIDO, desfechosPermitidos } from '@medicore/dominio/utils/operacoes';
import { JANELAS_CORRECAO_H, POR_PAGINA, RETENCAO_DIAS } from '@medicore/dominio/config/limites';
import { parametro } from '@medicore/dominio/config/registro-parametros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { te } from '@medicore/dominio/i18n/pt-BR/emergencia';
import type {
  EntradaChegada,
  EntradaDesfecho,
  EntradaPedirLeito,
  EntradaReavaliacao,
  EntradaTriagem,
} from '@medicore/dominio/schemas/emergencia';
import type {
  Atendimento,
  AtendimentoDetalhado,
  FilaEmergencia,
  FiltrosHistoricoEmergencia,
  LeitoAvaliado,
  Medico,
  Paciente,
  Paginado,
  StatusAtendimento,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { paginar } from '@medicore/dominio/utils/busca';
import { avaliarLeitos, perfilDoPaciente } from '@medicore/dominio/utils/compatibilidade-leito';
import { dataDoInstante, hojeNoFuso, idade } from '@medicore/dominio/utils/datas';
import {
  montarNaoIdentificado,
  prefixoNaoIdentificado,
  proximoNaoIdentificado,
} from '@medicore/dominio/utils/cadastros-sem-documento';
import { sql } from 'drizzle-orm';
import { pacientes as tabelaPacientes } from '../../banco/esquema';
import {
  acimaDoPrazo,
  calcularPrazo,
  numeroAtendimento,
  ordenarFila,
} from '@medicore/dominio/utils/fila';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { avaliarSinais } from '@medicore/dominio/utils/sinais-vitais';
import {
  dentroDaJanela,
  excessoMin,
  limiteDaJanela,
  minutosDesde,
} from '@medicore/dominio/utils/tempos';
import { registrarAtividade } from './repos';
import { repoPacientes } from './repos';
import { repoAtendimentos, repoLeitos, repoSetores, repoSolicitacoes } from './repos';
import { leitoAtivo, tipoSetor } from '@medicore/dominio/utils/estrutura';

/** Fase 34: o setor de observação é o do tipo `observacao` (não mais o id fixo). */
const ehObservacao = (setorId: string) => tipoSetor(repoSetores.todos(), setorId) === 'observacao';
import { executar } from './repos';
import { DEPARTAMENTO_EMERGENCIA } from '@medicore/dominio/config/setores';
import {
  atendimentoAberto,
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
  liberarParaHigienizacao,
  medicoAtivo,
  medicosAtivosPorDepartamento,
  momentoAtual,
  nomeMedico,
  obterOu,
  pacienteAtivo,
  registrarObito,
  situacaoDoPaciente,
  solicitacaoAberta,
  transicaoInvalida,
  validarCom,
} from './operacoes-comum';
import { rotuloCid } from '@medicore/dominio/utils/cid10';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { transacao } from './repos';

const ta = t.textosAtividade;

// ───────────────────────── leitura ─────────────────────────

/** Momento do chamado (fim da espera), se houver. */
const chamadoEm = (a: Atendimento) => a.eventos.find((e) => e.tipo === 'chamado')?.em;

export function detalharAtendimento(a: Atendimento): AtendimentoDetalhado {
  const p = a.pacienteId ? repoPacientes.obter(a.pacienteId) : undefined;
  const idadeAtual = p ? idade(p.dataNascimento) : a.provisorio?.idadeAproximada;
  const fimEspera = chamadoEm(a) ?? (a.status === 'encerrado' ? a.desfecho?.em : undefined);
  const aguardando = a.status === 'aguardando_atendimento' || a.status === 'aguardando_triagem';
  const momento = agora();
  // Sinais mais recentes: última triagem ou reavaliação.
  const registros = [
    ...a.triagens.map((x) => ({ em: x.em, sinais: x.sinais })),
    ...a.reavaliacoes.map((x) => ({ em: x.em, sinais: x.sinais })),
  ].sort((x, y) => x.em.localeCompare(y.em));
  const ultimos = registros[registros.length - 1]?.sinais;
  const podeReabrir =
    a.status === 'encerrado' &&
    !a.arquivado &&
    a.desfecho &&
    a.desfecho.tipo !== 'internacao' &&
    dentroDaJanela(a.desfecho.registradoEm, JANELAS_CORRECAO_H.atendimento);
  return {
    ...a,
    nomeExibicao: p ? nomeExibicaoPaciente(p) : (a.provisorio?.descricao ?? '—'),
    idade: idadeAtual,
    ...alergiasDoPaciente(p),
    medicoNome: a.medicoId ? nomeMedico(a.medicoId) : undefined,
    leitoObservacaoCodigo: a.leitoObservacaoId ? codigoLeito(a.leitoObservacaoId) : undefined,
    esperaMin: minutosDesde(a.chegadaEm, fimEspera ?? momento),
    acimaDoPrazo: aguardando && acimaDoPrazo(a.prazo, momento),
    excessoMin: aguardando && a.prazo ? excessoMin(a.prazo, momento) : 0,
    alertasSinais: ultimos ? avaliarSinais(ultimos, idadeAtual).alertas : [],
    ...(podeReabrir
      ? { reabrirAte: limiteDaJanela(a.desfecho!.registradoEm, JANELAS_CORRECAO_H.atendimento) }
      : {}),
  };
}

/** E8: grupos por status; "aguardando atendimento" na ordem de A7. */
export const listarFila = (): FilaEmergencia =>
  executar(() => {
    const abertos = repoAtendimentos.todos().filter(atendimentoAberto);
    const porChegada = (status: StatusAtendimento) =>
      abertos
        .filter((a) => a.status === status)
        .sort((x, y) => x.chegadaEm.localeCompare(y.chegadaEm))
        .map(detalharAtendimento);
    return {
      aguardandoAtendimento: ordenarFila(
        abertos.filter((a) => a.status === 'aguardando_atendimento'),
      ).map(detalharAtendimento),
      aguardandoTriagem: porChegada('aguardando_triagem'),
      emAtendimento: porChegada('em_atendimento'),
      emObservacao: porChegada('em_observacao'),
      aguardandoLeito: porChegada('aguardando_leito'),
    };
  });

export const obterAtendimento = (id: string): AtendimentoDetalhado =>
  executar(() =>
    detalharAtendimento(obterOu(repoAtendimentos.obter(id), t.erros.atendimentoNaoEncontrado)),
  );

/** Encerrados dos últimos 7 dias (D15), do mais recente para o mais antigo. */
export const listarHistorico = (
  filtros: FiltrosHistoricoEmergencia = {},
): Paginado<AtendimentoDetalhado> =>
  executar(() => {
    const limite = agora().getTime() - RETENCAO_DIAS.atendimentos * 86_400_000;
    const lista = repoAtendimentos
      .todos()
      .filter(
        (a) =>
          a.status === 'encerrado' &&
          new Date(a.chegadaEm).getTime() >= limite &&
          (!filtros.data || dataDoInstante(a.chegadaEm) === filtros.data) &&
          (!filtros.risco || a.risco === filtros.risco) &&
          (!filtros.desfecho || a.desfecho?.tipo === filtros.desfecho),
      )
      .sort((x, y) => y.chegadaEm.localeCompare(x.chegadaEm))
      .map(detalharAtendimento);
    return paginar(lista, filtros.pagina, filtros.porPagina ?? POR_PAGINA);
  });

// ───────────────────────── escrita ─────────────────────────

function atendimentoEm(
  id: string,
  versao: number,
  status?: readonly StatusAtendimento[],
): Atendimento {
  const a = obterOu(repoAtendimentos.obter(id), t.erros.atendimentoNaoEncontrado);
  if (!atendimentoAberto(a)) throw transicaoInvalida(te.regras.atendimentoEncerrado);
  if (status && !status.includes(a.status))
    throw transicaoInvalida(te.regras.transicao(te.status[a.status]));
  conferirVersao(a, versao);
  return a;
}

const evento = (
  tipo: Atendimento['eventos'][number]['tipo'],
  extra: Partial<Atendimento['eventos'][number]> = {},
) => ({
  tipo,
  em: momentoAtual(),
  ...autoria(),
  ...extra,
});

/** E1 */
export const registrarChegada = (entrada: EntradaChegada): Atendimento => {
  const { esquemaChegada } = esquemas;
  const dados = validarCom(esquemaChegada, entrada);
  return executar(() =>
    transacao(() => {
      if (dados.pacienteId) {
        const paciente = pacienteAtivo(dados.pacienteId);
        const erro = erroSituacao(paciente, situacaoDoPaciente(paciente.id), {
          internacao: true,
          atendimento: true,
        });
        if (erro) throw erro;
      }
      const momento = momentoAtual();
      const imediata = dados.emergenciaImediata ?? false;
      const numero = numeroAtendimento(repoAtendimentos.todos(), dados.chegadaEm);
      const atendimento = repoAtendimentos.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        numero,
        ...(dados.pacienteId
          ? { pacienteId: dados.pacienteId }
          : {
              provisorio: {
                descricao: dados.provisorio!.descricao,
                sexo: dados.provisorio!.sexo,
                ...(dados.provisorio!.idadeAproximada !== undefined
                  ? { idadeAproximada: dados.provisorio!.idadeAproximada }
                  : {}),
              },
            }),
        chegadaEm: dados.chegadaEm,
        modoChegada: dados.modoChegada,
        queixa: dados.queixa,
        ...(imediata
          ? {
              risco: 'vermelho' as const,
              prazo: calcularPrazo({}, { risco: 'vermelho', em: dados.chegadaEm }),
            }
          : {}),
        triagens: [],
        reavaliacoes: [],
        status: imediata ? 'aguardando_atendimento' : 'aguardando_triagem',
        eventos: [
          {
            tipo: 'chegada',
            em: dados.chegadaEm,
            ...autoria(),
            ...(imediata ? { para: 'vermelho' } : {}),
          },
        ],
      });
      if (imediata)
        registrarAtividade('emergencia_vermelho', ta.emergenciaVermelho(numero), atendimento.id);
      return atendimento;
    }),
  );
};

/** E2: triagem e retriagem (R-E3, R-E6). */
export const triar = (id: string, entrada: EntradaTriagem, versao: number): Atendimento => {
  const { esquemaTriagem } = esquemas;
  const atual = obterOu(repoAtendimentos.obter(id), t.erros.atendimentoNaoEncontrado);
  const dados = validarCom(esquemaTriagem(atual.risco), entrada);
  return executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao);
      // A cor pode ter mudado entre a validação e a gravação (outra aba): confere de novo.
      validarCom(esquemaTriagem(a.risco), entrada);
      const em = momentoAtual();
      const triagem = {
        em,
        profissional: dados.profissional,
        risco: dados.risco,
        sinais: dados.sinais,
        ...autoria(),
        ...(dados.pesoKg !== undefined ? { pesoKg: dados.pesoKg } : {}),
        ...(dados.observacao ? { observacao: dados.observacao } : {}),
        ...(dados.justificativa ? { justificativa: dados.justificativa } : {}),
      };
      const prazo = calcularPrazo({ risco: a.risco, prazo: a.prazo }, { risco: dados.risco, em });
      if (a.solicitacaoId) {
        const s = repoSolicitacoes.obter(a.solicitacaoId);
        if (s && solicitacaoAberta(s))
          repoSolicitacoes.atualizar(s.id, { prioridade: dados.risco });
      }
      if (dados.risco === 'vermelho' && a.risco !== 'vermelho') {
        registrarAtividade('emergencia_vermelho', ta.emergenciaVermelho(a.numero), a.id);
      }
      return repoAtendimentos.atualizar(id, {
        triagens: [...a.triagens, triagem],
        risco: dados.risco,
        prazo,
        status: a.status === 'aguardando_triagem' ? 'aguardando_atendimento' : a.status,
        eventos: [...a.eventos, evento('triagem', { de: a.risco, para: dados.risco })],
      });
    }),
  );
};

/** E10: sinais vitais sem mudar a cor nem o prazo (R-E16). */
export const reavaliar = (id: string, entrada: EntradaReavaliacao, versao: number): Atendimento => {
  const { esquemaReavaliacao } = esquemas;
  const dados = validarCom(esquemaReavaliacao, entrada);
  return executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao);
      const em = momentoAtual();
      return repoAtendimentos.atualizar(id, {
        reavaliacoes: [
          ...a.reavaliacoes,
          {
            em,
            sinais: dados.sinais,
            ...autoria(),
            ...(dados.observacao ? { observacao: dados.observacao } : {}),
          },
        ],
        eventos: [...a.eventos, evento('reavaliacao')],
      });
    }),
  );
};

/** E3 (R-E7). Fase 50: com a sala, a chamada aparece na TV (BL-31.2). */
export const chamar = (id: string, medicoId: string, versao: number, sala?: string): Atendimento =>
  executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao, ['aguardando_atendimento']);
      medicoAtivo(medicoId);
      const em = momentoAtual();
      return repoAtendimentos.atualizar(id, {
        status: 'em_atendimento',
        medicoId,
        eventos: [
          ...a.eventos,
          evento('chamado', {
            medicoId,
            excessoMin: a.prazo ? excessoMin(a.prazo, em) : 0,
            // Fase 50 (BL-31.2): a sala vai para a TV da sala de espera.
            ...(sala ? { sala } : {}),
          }),
        ],
      });
    }),
  );

/** E4 (R-E12): só leitos do setor Observação, com perfil compatível. */
export const colocarEmObservacao = (id: string, leitoId: string, versao: number): Atendimento =>
  executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao, ['em_atendimento']);
      const leito = obterOu(repoLeitos.obter(leitoId), t.erros.leitoNaoEncontrado);
      if (!ehObservacao(leito.setorId)) throw erroCampo('leitoId', te.regras.leitoNaoObservacao);
      // Retomado com o leito mantido: volta ao mesmo leito sem trocar.
      if (a.leitoObservacaoId && a.leitoObservacaoId !== leitoId) {
        const anterior = repoLeitos.obter(a.leitoObservacaoId);
        if (anterior?.status === 'ocupado' && anterior.atendimentoId === a.id)
          liberarParaHigienizacao(anterior.id);
      }
      if (!(leito.status === 'ocupado' && leito.atendimentoId === a.id)) {
        if (leito.status !== 'livre')
          throw conflito('leito_indisponivel', to.leitoIndisponivel, 'leitoId');
        const p = a.pacienteId ? repoPacientes.obter(a.pacienteId) : undefined;
        const anos = p ? idade(p.dataNascimento) : a.provisorio?.idadeAproximada;
        if (anos !== undefined && perfilDoPaciente(anos) !== leito.perfil) {
          throw erroCampo('leitoId', to.leitoPerfilIncompativel);
        }
        repoLeitos.atualizar(leito.id, {
          status: 'ocupado',
          atendimentoId: a.id,
          higienizacao: undefined,
          desde: momentoAtual(),
        });
      }
      return repoAtendimentos.atualizar(id, {
        status: 'em_observacao',
        leitoObservacaoId: leito.id,
        eventos: [...a.eventos, evento('observacao', { para: leito.codigo })],
      });
    }),
  );

/** E4 "Retomar atendimento": o paciente continua no leito de observação. */
export const retomarAtendimento = (id: string, versao: number): Atendimento =>
  executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao, ['em_observacao']);
      return repoAtendimentos.atualizar(id, {
        status: 'em_atendimento',
        eventos: [...a.eventos, evento('retomado')],
      });
    }),
  );

/** E6: desfecho "internação" — pede leito e fica aguardando (R-E8, R-E9). */
export const solicitarLeito = (
  id: string,
  entrada: EntradaPedirLeito,
  versao: number,
): Atendimento => {
  const { esquemaPedirLeito } = esquemas;
  const dados = validarCom(esquemaPedirLeito, entrada);
  return executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao, ['em_atendimento', 'em_observacao']);
      conferirSetorDesejado(dados.setorDesejado);
      if (!a.pacienteId) throw erroCampo('pacienteId', te.regras.exigeCadastro);
      const paciente = pacienteAtivo(a.pacienteId);
      const sit = situacaoDoPaciente(paciente.id);
      const erro = erroSituacao(paciente, sit, { internacao: true, solicitacao: true });
      if (erro) throw erro;
      // R-CID1: o pedido de leito é o desfecho "internação" — o CID principal é obrigatório.
      const diagnostico = diagnosticoDe(dados.diagnostico, paciente.sexo, true)!;
      const momento = momentoAtual();
      const sol = repoSolicitacoes.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        origem: 'emergencia',
        atendimentoId: a.id,
        pacienteId: paciente.id,
        setorDesejado: dados.setorDesejado,
        precaucao: dados.precaucao,
        motivo: dados.motivo,
        diagnostico,
        prioridade: a.risco ?? 'amarelo',
        status: 'pendente',
        ...autoria(),
      });
      return repoAtendimentos.atualizar(id, {
        status: 'aguardando_leito',
        statusAntesDoLeito: a.status,
        solicitacaoId: sol.id,
        diagnostico,
        eventos: [
          ...a.eventos,
          // Fase 35: o CID fica no histórico (o diagnóstico do atendimento pode mudar depois).
          evento('leito_solicitado', {
            para: dados.setorDesejado,
            detalhe: rotuloCid(diagnostico.principal),
          }),
        ],
      });
    }),
  );
};

/** Matriz de ações (E5): no domínio, para valer igual no navegador e no servidor. */
export { desfechosPermitidos };

export interface ResultadoEncerramento {
  atendimento: Atendimento;
  consultasCanceladas: number;
}

/** E5: alta, transferência, óbito ou evasão (R-E8, R-E11, R-E15, R-X7). */
export const encerrar = (
  id: string,
  entrada: EntradaDesfecho,
  versao: number,
): ResultadoEncerramento => {
  const { esquemaDesfecho } = esquemas;
  const dados = validarCom(esquemaDesfecho, entrada);
  // Fase 35: a evasão não leva CID.
  const comCid = dados.tipo !== 'evasao' && !!dados.diagnostico?.principal;
  return executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao);
      const sexo = a.pacienteId ? repoPacientes.obter(a.pacienteId)?.sexo : a.provisorio?.sexo;
      const diagnostico = comCid ? diagnosticoDe(dados.diagnostico, sexo) : undefined;
      if (!DESFECHO_PERMITIDO[dados.tipo].includes(a.status))
        throw transicaoInvalida(te.regras.desfechoNaoPermitido);
      if (
        dados.tipo === 'evasao' &&
        minutosDesde(a.chegadaEm) < parametro('emergencia.evasaoMin')
      ) {
        throw erroCampo('tipo', te.regras.evasaoCedo(parametro('emergencia.evasaoMin')));
      }
      const momento = momentoAtual();
      if (a.solicitacaoId) {
        const s = repoSolicitacoes.obter(a.solicitacaoId);
        if (s && solicitacaoAberta(s)) {
          cancelarSolicitacaoInterna(
            s,
            to.motivoAtendimentoEncerrado(te.desfechos[dados.tipo]),
            false,
          );
        }
      }
      if (a.leitoObservacaoId) {
        const obs = repoLeitos.obter(a.leitoObservacaoId);
        if (obs?.status === 'ocupado' && obs.atendimentoId === a.id)
          liberarParaHigienizacao(obs.id);
      }
      const atendimento = repoAtendimentos.atualizar(id, {
        status: 'encerrado',
        solicitacaoId: undefined,
        statusAntesDoLeito: undefined,
        ...(diagnostico ? { diagnostico } : {}),
        desfecho: {
          tipo: dados.tipo,
          em: dados.em,
          registradoEm: momento,
          statusAnterior:
            a.status === 'aguardando_leito' ? (a.statusAntesDoLeito ?? 'em_atendimento') : a.status,
          ...(dados.tipo === 'transferencia' && dados.hospitalDestino
            ? { hospitalDestino: dados.hospitalDestino }
            : {}),
          ...(dados.observacao ? { observacao: dados.observacao } : {}),
        },
        eventos: [
          ...a.eventos,
          evento('desfecho', {
            para: dados.tipo,
            ...(diagnostico ? { detalhe: rotuloCid(diagnostico.principal) } : {}),
          }),
        ],
      });
      registrarAtividade(
        'emergencia_desfecho',
        ta.emergenciaDesfecho(a.numero, te.desfechos[dados.tipo]),
        a.id,
      );
      const consultasCanceladas =
        dados.tipo === 'obito' && a.pacienteId
          ? registrarObito(a.pacienteId, dados.em, { tipo: 'atendimento', id: a.id })
          : 0;
      return { atendimento, consultasCanceladas };
    }),
  );
};

/**
 * E9 / R-E14: reabrir até 2 h depois (exceto desfecho internação). Se o leito de observação
 * já foi ocupado, a tela escolhe outro e manda em `novoLeitoObservacaoId`.
 */
export const reabrir = (
  id: string,
  motivo: string,
  versao: number,
  novoLeitoObservacaoId?: string,
): { atendimento: Atendimento; obitoDesfeito: boolean } => {
  const { esquemaReabrir } = esquemas;
  const dados = validarCom(esquemaReabrir, { motivo });
  return executar(() =>
    transacao(() => {
      const a = obterOu(repoAtendimentos.obter(id), t.erros.atendimentoNaoEncontrado);
      if (a.status !== 'encerrado' || !a.desfecho || a.arquivado) throw transicaoInvalida();
      if (a.desfecho.tipo === 'internacao') throw transicaoInvalida(te.regras.reabrirInternacao);
      conferirVersao(a, versao);
      conferirJanela(a.desfecho.registradoEm, JANELAS_CORRECAO_H.atendimento);
      const obito = a.desfecho.tipo === 'obito';
      if (obito && a.pacienteId) desfazerObito(a.pacienteId);
      if (a.pacienteId) {
        const paciente = obterOu(repoPacientes.obter(a.pacienteId), t.erros.pacienteNaoEncontrado);
        const erro = erroSituacao(paciente, situacaoDoPaciente(paciente.id), {
          internacao: true,
          atendimento: true,
        });
        if (erro) throw erro;
      }
      const momento = momentoAtual();
      let leitoObservacaoId = a.leitoObservacaoId;
      // Volta ao leito de observação, se o paciente estava nele.
      const usavaLeito =
        !!a.leitoObservacaoId &&
        (a.desfecho.statusAnterior === 'em_observacao' ||
          a.desfecho.statusAnterior === 'em_atendimento');
      if (usavaLeito) {
        const alvoId = novoLeitoObservacaoId ?? a.leitoObservacaoId!;
        const leito = obterOu(repoLeitos.obter(alvoId), t.erros.leitoNaoEncontrado);
        if (!ehObservacao(leito.setorId)) throw erroCampo('leitoId', te.regras.leitoNaoObservacao);
        if (leito.status !== 'livre' && leito.status !== 'higienizacao') {
          throw conflito('leito_indisponivel', te.regras.leitoObservacaoOcupado, 'leitoId');
        }
        repoLeitos.atualizar(leito.id, {
          status: 'ocupado',
          atendimentoId: a.id,
          higienizacao: undefined,
          desde: momento,
        });
        leitoObservacaoId = leito.id;
      }
      const atendimento = repoAtendimentos.atualizar(id, {
        status: a.desfecho.statusAnterior,
        desfecho: undefined,
        leitoObservacaoId: usavaLeito ? leitoObservacaoId : undefined,
        eventos: [...a.eventos, evento('reaberto', { detalhe: dados.motivo })],
      });
      registrarAtividade('atendimento_reaberto', ta.atendimentoReaberto(a.numero), a.id);
      return { atendimento, obitoDesfeito: obito };
    }),
  );
};

/** E7: liga o atendimento provisório a um cadastro (R-E10). */
export const vincularPaciente = (id: string, pacienteId: string, versao: number): Atendimento =>
  executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao);
      if (a.pacienteId) throw transicaoInvalida(te.regras.jaVinculado);
      const paciente = pacienteAtivo(pacienteId);
      const erro = erroSituacao(paciente, situacaoDoPaciente(paciente.id), {
        internacao: true,
        atendimento: true,
      });
      if (erro) throw erro;
      return repoAtendimentos.atualizar(id, {
        pacienteId,
        eventos: [
          ...a.eventos,
          evento('vinculado', {
            detalhe: a.provisorio?.descricao,
            para: nomeExibicaoPaciente(paciente),
          }),
        ],
      });
    }),
  );

/**
 * Fase 32 (BL-13.3): cria o cadastro "Não identificado" a partir da identificação provisória
 * e o liga ao atendimento, na mesma transação (o E7 de um cadastro novo).
 */
export const cadastrarNaoIdentificado = (
  id: string,
  versao: number,
): { atendimento: Atendimento; paciente: Paciente } =>
  executar(() =>
    transacao(() => {
      const a = atendimentoEm(id, versao);
      if (a.pacienteId) throw transicaoInvalida(te.regras.jaVinculado);
      const momento = agora().toISOString();
      // Só os nomes no padrão (o nome não é cifrado): a tabela inteira não precisa ser lida.
      const prefixo = prefixoNaoIdentificado();
      const nomes = repoPacientes
        .onde(
          'nao-identificados',
          () => sql`${tabelaPacientes.nome} like ${`${prefixo}%`}`,
          (p) => p.nome.startsWith(prefixo),
        )
        .map((p) => p.nome);
      const paciente = repoPacientes.inserir({
        ...montarNaoIdentificado(a, proximoNaoIdentificado(nomes), hojeNoFuso()),
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
      });
      registrarAtividade(
        'paciente_cadastrado',
        t.textosAtividade.pacienteCadastrado(paciente.nome),
        paciente.id,
      );
      const atendimento = repoAtendimentos.atualizar(id, {
        pacienteId: paciente.id,
        eventos: [
          ...a.eventos,
          evento('vinculado', { detalhe: a.provisorio?.descricao, para: paciente.nome }),
        ],
      });
      return { atendimento, paciente };
    }),
  );

/**
 * E4: leitos do setor Observação avaliados para o atendimento (perfil pela idade do
 * cadastro ou pela aproximada; sem idade, adulto). Serve também para escolher outro leito
 * ao reabrir (E9), quando o original foi ocupado.
 */
export const leitosParaObservacao = (id: string): LeitoAvaliado[] =>
  executar(() => {
    const a = obterOu(repoAtendimentos.obter(id), t.erros.atendimentoNaoEncontrado);
    const p = a.pacienteId ? repoPacientes.obter(a.pacienteId) : undefined;
    const anos = p ? idade(p.dataNascimento) : a.provisorio?.idadeAproximada;
    const obs = repoLeitos.todos().filter((l) => leitoAtivo(l) && ehObservacao(l.setorId));
    // O leito que já é dele (retomado) conta como livre.
    const comoLivre = obs.map((l) =>
      l.status === 'ocupado' && l.atendimentoId === a.id ? { ...l, status: 'livre' as const } : l,
    );
    return avaliarLeitos(comoLivre, {
      perfil: anos === undefined ? 'adulto' : perfilDoPaciente(anos),
      precaucao: 'padrao',
    }).map((x) => ({ ...x, leito: obs.find((l) => l.id === x.leito.id)! }));
  });

/** R-E7: médicos ativos para chamar, os da Emergência primeiro. */
export const medicosParaChamar = (): Medico[] =>
  executar(() => medicosAtivosPorDepartamento(DEPARTAMENTO_EMERGENCIA));
