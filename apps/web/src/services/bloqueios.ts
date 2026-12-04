/**
 * Fase 31 (D36, BL-10.2–10.4) — Bloqueios de agenda no modo navegador. Nunca cancelam nada
 * (R-AG2): as consultas agendadas que caem num bloqueio aparecem em "Consultas a reagendar" até
 * alguém reagendar (P10) ou cancelar (P11) cada uma. Desfazer ou encurtar o bloqueio as devolve
 * ao normal, porque "atingida" é calculado, não gravado.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { DadosBloqueio, EntradaFormBloqueio } from '@medicore/dominio/schemas/bloqueio';
import type {
  BloqueioAgenda,
  BloqueioDetalhado,
  ConsultaDetalhada,
  FiltrosBloqueios,
  ResultadoBloqueio,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import {
  bloqueioVigente,
  consultasAtingidas,
  periodoDoBloqueio,
} from '@medicore/dominio/utils/bloqueios';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { nomeExibicaoMedico } from '@medicore/dominio/utils/cadastros';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import { registrarAtividade } from './atividades';
import { repoBloqueios, repoConsultas, repoMedicos } from './colecoes';
import { detalhar } from './consultas';
import { executar } from './infra';
import { transacao } from './repositorio';

const quem = (medicoId: string | null): string => {
  if (medicoId === null) return tbl.hospitalTodo;
  const m = repoMedicos.obter(medicoId);
  return m ? nomeExibicaoMedico(m) : '—';
};

const atingidasPor = (b: Pick<BloqueioAgenda, 'medicoId' | 'inicio' | 'fim'>) =>
  consultasAtingidas(repoConsultas.todos(), b, agora());

function detalharBloqueio(b: BloqueioAgenda): BloqueioDetalhado {
  return {
    ...b,
    ...(b.medicoId ? { medicoNome: quem(b.medicoId) } : {}),
    consultasAtingidas: atingidasPor(b).length,
  };
}

function obterOuFalhar(id: string): BloqueioAgenda {
  const b = repoBloqueios.obter(id);
  if (!b) throw new ErroNaoEncontrado(t.erros.bloqueioNaoEncontrado);
  return b;
}

// Esquema carregado sob demanda (as listas não baixam o zod, 14.5).
async function validar(entrada: EntradaFormBloqueio): Promise<DadosBloqueio> {
  const { esquemaBloqueio } = await import('@medicore/dominio/schemas/bloqueio');
  const r = esquemaBloqueio.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

/** Período, médico existente e ativo, e fim depois de agora (E-01). */
function conferir(dados: DadosBloqueio): { inicio: string; fim: string } {
  const periodo = periodoDoBloqueio(dados);
  if (!bloqueioVigente(periodo, agora())) {
    throw new ErroValidacao({ [dados.horaAte ? 'horaAte' : 'ate']: t.validacao.bloqueioNoPassado });
  }
  if (dados.medicoId !== null) {
    const m = repoMedicos.obter(dados.medicoId);
    if (!m) throw new ErroNaoEncontrado(t.erros.medicoNaoEncontrado);
    if (!m.ativo) {
      throw new ErroConflito('medico_inativo', t.erros.medicoInativo, { campo: 'medicoId' });
    }
  }
  return periodo;
}

const camposDe = (dados: DadosBloqueio) => ({
  medicoId: dados.medicoId,
  motivo: dados.motivo,
  observacao: dados.observacao,
});

// ───────────────────────── leitura ─────────────────────────

/** Bloqueios em ordem de início; por padrão, só os que ainda não terminaram. */
export const listarBloqueios = (filtros: FiltrosBloqueios = {}): Promise<BloqueioDetalhado[]> =>
  executar(() => {
    const momento = agora();
    return repoBloqueios
      .todos()
      .filter(
        (b) =>
          (filtros.vigentes === false || bloqueioVigente(b, momento)) &&
          (!filtros.medicoId || b.medicoId === null || b.medicoId === filtros.medicoId),
      )
      .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id))
      .map(detalharBloqueio);
  });

export const obterBloqueio = (id: string): Promise<BloqueioDetalhado> =>
  executar(() => detalharBloqueio(obterOuFalhar(id)));

/** BL-10.2 passo 1: quantas consultas o bloqueio atingiria, antes de confirmar. */
export const previaBloqueio = async (entrada: EntradaFormBloqueio): Promise<number> => {
  const dados = await validar(entrada);
  return executar(() => atingidasPor({ medicoId: dados.medicoId, ...conferir(dados) }).length);
};

/** BL-10.3: consultas agendadas, ainda por acontecer, dentro de algum bloqueio (ou de um só). */
export const listarConsultasAtingidas = (
  filtros: { bloqueioId?: string; medicoId?: string } = {},
): Promise<ConsultaDetalhada[]> =>
  executar(() => {
    const bloqueios = filtros.bloqueioId
      ? [obterOuFalhar(filtros.bloqueioId)]
      : repoBloqueios.todos();
    const ids = new Set(bloqueios.flatMap((b) => atingidasPor(b).map((c) => c.id)));
    return repoConsultas
      .todos()
      .filter((c) => ids.has(c.id) && (!filtros.medicoId || c.medicoId === filtros.medicoId))
      .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id))
      .map(detalhar);
  });

// ───────────────────────── escrita ─────────────────────────

/** BL-10.2: grava o bloqueio; nada é cancelado (R-AG2). */
export const bloquearAgenda = async (entrada: EntradaFormBloqueio): Promise<ResultadoBloqueio> => {
  const dados = await validar(entrada);
  return executar(() =>
    transacao(() => {
      const periodo = conferir(dados);
      const momento = agora().toISOString();
      const bloqueio = repoBloqueios.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        ...camposDe(dados),
        ...periodo,
        ...autoria(),
      });
      const atingidas = atingidasPor(bloqueio).length;
      registrarAtividade(
        'agenda_bloqueada',
        tbl.atividades.agendaBloqueada(
          quem(bloqueio.medicoId),
          descreverPeriodo(bloqueio),
          atingidas,
        ),
        bloqueio.id,
      );
      return { bloqueio, consultasAtingidas: atingidas };
    }),
  );
};

/** BL-10.4: encurtar (ou corrigir) o bloqueio. As consultas que saem dele voltam ao normal. */
export const editarBloqueio = async (
  id: string,
  entrada: EntradaFormBloqueio,
  versao: number,
): Promise<ResultadoBloqueio> => {
  const dados = await validar(entrada);
  return executar(() =>
    transacao(() => {
      const atual = obterOuFalhar(id);
      if (atual.versao !== versao) throw new ErroConcorrencia(atual.versao);
      const periodo = conferir(dados);
      const bloqueio = repoBloqueios.atualizar(id, { ...camposDe(dados), ...periodo });
      return { bloqueio, consultasAtingidas: atingidasPor(bloqueio).length };
    }),
  );
};

/** BL-10.4: desfazer. O registro sai, a atividade (e, no modo API, a auditoria) fica. */
export const excluirBloqueio = (id: string, versao: number, motivo?: string): Promise<void> =>
  executar(() =>
    transacao(() => {
      const atual = obterOuFalhar(id);
      if (atual.versao !== versao) throw new ErroConcorrencia(atual.versao);
      repoBloqueios.remover(id);
      registrarAtividade(
        'bloqueio_desfeito',
        tbl.atividades.bloqueioDesfeito(
          quem(atual.medicoId),
          descreverPeriodo(atual),
          motivo?.trim() || undefined,
        ),
        id,
      );
    }),
  );
