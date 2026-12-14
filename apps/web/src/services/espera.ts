/**
 * Fase 44 (BL-12.2–12.4, D47) — Lista de espera no modo navegador. Mesmas regras de
 * `apps/api/src/servicos/espera.ts`, com as contas do domínio (`utils/espera`): ninguém é
 * agendado sozinho; o sistema só mostra quem chamar quando um horário é liberado (A25).
 */
import { DEPARTAMENTOS, nomeDepartamento } from '@medicore/dominio/config/departamentos';
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import type {
  DadosEspera,
  DadosSaidaEspera,
  EntradaFormEspera,
  EntradaFormSaidaEspera,
} from '@medicore/dominio/schemas/espera';
import type {
  FiltrosEspera,
  ItemEspera,
  ItemEsperaDetalhado,
  VagaComSugestoes,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { nomeExibicaoMedico } from '@medicore/dominio/utils/cadastros';
import {
  atendePedido,
  compararEspera,
  diasEsperando,
  pedidoRepetido,
  situacaoEspera,
  SUGESTOES_POR_VAGA,
  sugerirParaVaga,
  vagasLiberadas,
  venceEm,
} from '@medicore/dominio/utils/espera';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { registrarAtividade } from './atividades';
import { repoBloqueios, repoConsultas, repoEspera, repoMedicos, repoPacientes } from './colecoes';
import { executar } from './infra';
import { nomeExibicaoPaciente } from './pacientes';
import { transacao } from './repositorio';

function detalhar(i: ItemEspera): ItemEsperaDetalhado {
  const momento = agora();
  const paciente = repoPacientes.obter(i.pacienteId);
  const medico = i.medicoId ? repoMedicos.obter(i.medicoId) : undefined;
  return {
    ...i,
    pacienteNome: paciente ? nomeExibicaoPaciente(paciente) : '—',
    ...(medico ? { medicoNome: nomeExibicaoMedico(medico) } : {}),
    departamentoNome: nomeDepartamento(i.departamentoId),
    situacao: situacaoEspera(i, momento),
    venceEm: venceEm(i),
    diasEsperando: diasEsperando(i, momento),
  };
}

function obterOuFalhar(id: string): ItemEspera {
  const i = repoEspera.obter(id);
  if (!i) throw new ErroNaoEncontrado(tle.conflitos.esperaNaoEncontrada);
  return i;
}

// Esquemas carregados sob demanda (as listas não baixam o zod, 14.5).
async function validar(entrada: EntradaFormEspera): Promise<DadosEspera> {
  const { esquemaEspera } = await import('@medicore/dominio/schemas/espera');
  const r = esquemaEspera.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

async function validarSaida(entrada: EntradaFormSaidaEspera): Promise<DadosSaidaEspera> {
  const { esquemaSaidaEspera } = await import('@medicore/dominio/schemas/espera');
  const r = esquemaSaidaEspera.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

// ───────────────────────── leitura ─────────────────────────

/**
 * BL-12.2: a lista. Por médico, entram também os pedidos de "qualquer médico" do departamento
 * dele (são os que ele pode atender).
 */
export const listarEspera = (filtros: FiltrosEspera = {}): Promise<ItemEsperaDetalhado[]> =>
  executar(() => {
    const situacao = filtros.situacao ?? 'aguardando';
    const medico = filtros.medicoId ? repoMedicos.obter(filtros.medicoId) : undefined;
    const lista = repoEspera
      .todos()
      .filter(
        (i) =>
          (situacao === 'todas' || (situacao === 'aguardando' ? !i.saida : Boolean(i.saida))) &&
          (!filtros.medicoId ||
            i.medicoId === filtros.medicoId ||
            (medico !== undefined && atendePedido(i, medico.id, medico.departamentoId))) &&
          (!filtros.departamentoId || i.departamentoId === filtros.departamentoId) &&
          (!filtros.pacienteId || i.pacienteId === filtros.pacienteId),
      )
      .map(detalhar);
    return situacao === 'encerradas'
      ? lista.sort((a, b) => (b.saida?.em ?? '').localeCompare(a.saida?.em ?? ''))
      : lista.sort(compararEspera);
  });

export const obterEspera = (id: string): Promise<ItemEsperaDetalhado> =>
  executar(() => detalhar(obterOuFalhar(id)));

/** BL-12.3: horários liberados com pacientes compatíveis (A25). */
export const listarVagasLiberadas = (
  filtros: { consultaId?: string; medicoId?: string } = {},
): Promise<VagaComSugestoes[]> =>
  executar(() => {
    const momento = agora();
    const pedidos = repoEspera
      .todos()
      .filter((i) => !i.saida)
      .map(detalhar);
    if (pedidos.length === 0) return [];
    const medicos = repoMedicos.todos();
    const porId = new Map(medicos.map((m) => [m.id, m]));
    const vagas = vagasLiberadas(
      repoConsultas.todos().filter((c) => !filtros.medicoId || c.medicoId === filtros.medicoId),
      momento,
      {
        bloqueios: repoBloqueios.todos(),
        ativos: new Set(medicos.filter((m) => m.ativo).map((m) => m.id)),
        disponibilidades: new Map(medicos.map((m) => [m.id, m.disponibilidade])),
      },
    );
    const resultado: VagaComSugestoes[] = [];
    for (const v of vagas) {
      if (filtros.consultaId && v.consultaId !== filtros.consultaId) continue;
      const compativeis = sugerirParaVaga(pedidos, v, momento);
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
  });

// ───────────────────────── escrita ─────────────────────────

/** BL-12.2: paciente e médico ativos; sem médico, um departamento conhecido; R-LE1. */
export const incluirEspera = async (entrada: EntradaFormEspera): Promise<ItemEsperaDetalhado> => {
  const dados = await validar(entrada);
  return executar(() =>
    transacao(() => {
      const paciente = repoPacientes.obter(dados.pacienteId);
      if (!paciente) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
      if (!paciente.ativo) {
        throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo, {
          campo: 'pacienteId',
        });
      }
      let departamentoId = dados.departamentoId ?? '';
      const medico = dados.medicoId ? repoMedicos.obter(dados.medicoId) : undefined;
      if (dados.medicoId !== null) {
        if (!medico) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
        if (!medico.ativo) {
          throw new ErroConflito('medico_inativo', t.erros.medicoInativo, { campo: 'medicoId' });
        }
        departamentoId = medico.departamentoId;
      } else if (!DEPARTAMENTOS.some((d) => d.id === departamentoId)) {
        throw new ErroValidacao({ departamentoId: t.validacao.selecione });
      }
      const novo = { pacienteId: paciente.id, medicoId: dados.medicoId, departamentoId };
      if (pedidoRepetido(repoEspera.todos(), novo, agora())) {
        throw new ErroConflito('espera_repetida', tle.conflitos.esperaRepetida, {
          campo: dados.medicoId ? 'medicoId' : 'departamentoId',
        });
      }
      const momento = agora().toISOString();
      const item = repoEspera.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        ...novo,
        periodos: dados.periodos,
        prioridade: dados.prioridade,
        ...(dados.observacao ? { observacao: dados.observacao } : {}),
        ...autoria(),
      });
      registrarAtividade(
        'espera_incluida',
        tle.atividades.esperaIncluida(
          nomeExibicaoPaciente(paciente),
          medico ? nomeExibicaoMedico(medico) : nomeDepartamento(departamentoId),
        ),
        item.id,
      );
      return detalhar(item);
    }),
  );
};

/** BL-12.4: retirar por pedido. O registro fica, com a saída. */
export const retirarEspera = async (
  id: string,
  entrada: EntradaFormSaidaEspera,
  versao: number,
): Promise<ItemEsperaDetalhado> => {
  const dados = await validarSaida(entrada);
  return executar(() =>
    transacao(() => {
      const atual = obterOuFalhar(id);
      if (atual.versao !== versao) throw new ErroConcorrencia(atual.versao);
      if (atual.saida) throw new ErroConflito('espera_encerrada', tle.conflitos.esperaEncerrada);
      const item = repoEspera.atualizar(id, {
        saida: {
          motivo: dados.motivo,
          em: agora().toISOString(),
          ...(dados.detalhe ? { detalhe: dados.detalhe } : {}),
          ...autoria(),
        },
      });
      const d = detalhar(item);
      registrarAtividade(
        'espera_retirada',
        tle.atividades.esperaRetirada(d.pacienteNome, tle.motivosSaida[dados.motivo]),
        id,
      );
      return d;
    }),
  );
};
