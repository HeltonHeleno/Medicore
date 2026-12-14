/**
 * Fase 45 (BL-14, D48) — Convênios e procedimentos no modo navegador. Mesmas regras de
 * `apps/api/src/servicos/convenios.ts`, com as contas do domínio (`utils/convenios`,
 * `utils/tuss`): registro na ANS único (R-CV1), planos sem nome repetido (R-CV2), códigos
 * conferidos na tabela TUSS em vigor (aqui, sempre a amostra).
 */
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { DadosOperadora, DadosPadroes, DadosPlano } from '@medicore/dominio/schemas/convenio';
import type {
  ConsultaDetalhada,
  EntradaOperadora,
  EntradaPlano,
  Operadora,
  OperadoraDetalhada,
  PadroesProcedimento,
  ProcedimentoTuss,
  VersaoTuss,
} from '@medicore/dominio/types';
import { TIPOS_CONSULTA } from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { normalizar } from '@medicore/dominio/utils/busca';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { buscarTuss } from '@medicore/dominio/utils/tuss';
import { tabelaTuss } from '@medicore/dominio/utils/tuss-registro';
import { registrarAtividade } from './atividades';
import { repoConsultas, repoOperadoras, repoPacientes, repoPadroes } from './colecoes';
import { detalhar as detalharConsulta } from './consultas';
import { padroesLocais } from './convenios-regras';
import { executar } from './infra';
import { transacao } from './repositorio';

const foraDaTabela = (codigos: readonly string[]): string[] =>
  codigos.filter((c) => !tabelaTuss().porCodigo.has(c));

function contarPacientes(): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const p of repoPacientes.todos()) {
    const id = p.convenio.tipo === 'convenio' ? p.convenio.operadoraId : undefined;
    if (id) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  }
  return contagem;
}

const detalhar = (o: Operadora, contagem = contarPacientes()): OperadoraDetalhada => ({
  ...o,
  pacientes: contagem.get(o.id) ?? 0,
});

function obterOuFalhar(id: string): Operadora {
  const o = repoOperadoras.obter(id);
  if (!o) throw new ErroNaoEncontrado(tcv.conflitos.operadoraNaoEncontrada);
  return o;
}

// Esquemas carregados sob demanda (14.5).
async function validarOperadora(entrada: EntradaOperadora): Promise<DadosOperadora> {
  const { esquemaOperadora } = await import('@medicore/dominio/schemas/convenio');
  const r = esquemaOperadora.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

async function validarPlano(entrada: EntradaPlano): Promise<DadosPlano> {
  const { esquemaPlano } = await import('@medicore/dominio/schemas/convenio');
  const r = esquemaPlano.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

// ───────────────────────── operadoras (BL-14.1) ─────────────────────────

/** As operadoras, ativas primeiro, por nome. */
export const listarOperadoras = (): Promise<OperadoraDetalhada[]> =>
  executar(() => {
    const contagem = contarPacientes();
    return repoOperadoras
      .todos()
      .map((o) => detalhar(o, contagem))
      .sort((a, b) => Number(b.ativa) - Number(a.ativa) || a.nome.localeCompare(b.nome, 'pt-BR'));
  });

export const obterOperadora = (id: string): Promise<OperadoraDetalhada> =>
  executar(() => detalhar(obterOuFalhar(id)));

/** R-CV1: o registro na ANS é único. */
function garantirRegistroUnico(registro: string, ignorarId?: string) {
  if (repoOperadoras.todos().some((o) => o.registroAns === registro && o.id !== ignorarId)) {
    throw new ErroConflito('registro_ans_repetido', tcv.conflitos.registroRepetido, {
      campo: 'registroAns',
    });
  }
}

export const criarOperadora = async (entrada: EntradaOperadora): Promise<OperadoraDetalhada> => {
  const dados = await validarOperadora(entrada);
  return executar(() =>
    transacao(() => {
      garantirRegistroUnico(dados.registroAns);
      const momento = agora().toISOString();
      const o = repoOperadoras.inserir({
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
        nome: dados.nome,
        registroAns: dados.registroAns,
        ativa: true,
        planos: [],
      });
      return detalhar(o);
    }),
  );
};

function mudar(
  id: string,
  versao: number,
  fn: (atual: Operadora) => Partial<Operadora>,
): Promise<OperadoraDetalhada> {
  return executar(() =>
    transacao(() => {
      const atual = obterOuFalhar(id);
      if (atual.versao !== versao) throw new ErroConcorrencia(atual.versao);
      return detalhar(repoOperadoras.atualizar(id, fn(atual)));
    }),
  );
}

export const editarOperadora = async (
  id: string,
  entrada: EntradaOperadora,
  versao: number,
): Promise<OperadoraDetalhada> => {
  const dados = await validarOperadora(entrada);
  return mudar(id, versao, () => {
    garantirRegistroUnico(dados.registroAns, id);
    return { nome: dados.nome, registroAns: dados.registroAns };
  });
};

export const desativarOperadora = (id: string, versao: number) =>
  mudar(id, versao, () => ({ ativa: false }));

export const reativarOperadora = (id: string, versao: number) =>
  mudar(id, versao, () => ({ ativa: true }));

/** BL-14.1 e BL-14.4: cria (`planoId` nulo) ou edita um plano; R-CV2; códigos na tabela. */
export const salvarPlano = async (
  operadoraId: string,
  planoId: string | null,
  entrada: EntradaPlano,
  versao: number,
): Promise<OperadoraDetalhada> => {
  const dados = await validarPlano(entrada);
  return mudar(operadoraId, versao, (atual) => {
    const ruins = foraDaTabela(dados.exigemAutorizacao);
    if (ruins.length > 0) {
      throw new ErroValidacao({
        exigemAutorizacao: tcv.conflitos.codigosInvalidos(ruins.join(', ')),
      });
    }
    if (planoId && !atual.planos.some((p) => p.id === planoId)) {
      throw new ErroNaoEncontrado(tcv.conflitos.planoNaoEncontrado);
    }
    const nome = normalizar(dados.nome);
    if (atual.planos.some((p) => p.id !== planoId && normalizar(p.nome) === nome)) {
      throw new ErroConflito('plano_repetido', tcv.conflitos.planoRepetido, { campo: 'nome' });
    }
    const plano = {
      id: planoId ?? gerarId(),
      nome: dados.nome,
      ativo: dados.ativo ?? true,
      exigemAutorizacao: dados.exigemAutorizacao,
    };
    return {
      planos: planoId
        ? atual.planos.map((p) => (p.id === planoId ? plano : p))
        : [...atual.planos, plano],
    };
  });
};

// ───────────────────────── procedimentos (BL-14.3) ─────────────────────────

export const buscarProcedimentos = (busca: string): Promise<ProcedimentoTuss[]> =>
  executar(() => buscarTuss(tabelaTuss(), busca));

export const versaoTuss = (): Promise<VersaoTuss> =>
  executar(() => {
    const tabela = tabelaTuss();
    return { versao: tabela.versao, origem: tabela.origem, codigos: tabela.codigos.length };
  });

export const obterPadroes = (): Promise<PadroesProcedimento> => executar(() => padroesLocais());

export const salvarPadroes = async (padroes: PadroesProcedimento): Promise<PadroesProcedimento> => {
  const { esquemaPadroes } = await import('@medicore/dominio/schemas/convenio');
  const r = esquemaPadroes.safeParse(padroes);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  const dados: DadosPadroes = r.data;
  return executar(() =>
    transacao(() => {
      const erros: Record<string, string> = {};
      for (const tipo of TIPOS_CONSULTA) {
        const codigo = dados[tipo];
        if (codigo && foraDaTabela([codigo]).length > 0) erros[tipo] = tcv.procedimentoDesconhecido;
      }
      if (Object.keys(erros).length > 0) throw new ErroValidacao(erros);
      for (const tipo of TIPOS_CONSULTA) {
        const atual = repoPadroes.obter(tipo);
        if (!atual) repoPadroes.inserir({ id: tipo, codigo: dados[tipo] });
        else if (atual.codigo !== dados[tipo]) repoPadroes.atualizar(tipo, { codigo: dados[tipo] });
      }
      return padroesLocais();
    }),
  );
};

// ───────────────────────── autorização (BL-14.4) ─────────────────────────

/** O número da autorização, quando a consulta aguarda. */
export const informarAutorizacao = async (
  consultaId: string,
  numero: string,
  versao: number,
): Promise<ConsultaDetalhada> => {
  const { esquemaAutorizacao } = await import('@medicore/dominio/schemas/convenio');
  const r = esquemaAutorizacao.safeParse({ numero });
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return executar(() =>
    transacao(() => {
      const consulta = repoConsultas.obter(consultaId);
      if (!consulta) throw new ErroNaoEncontrado(t.erros.consultaNaoEncontrada);
      if (consulta.versao !== versao) throw new ErroConcorrencia(consulta.versao);
      if (consulta.status !== 'agendada' || !consulta.autorizacao) {
        throw new ErroConflito('autorizacao_nao_exigida', tcv.conflitos.autorizacaoNaoExigida);
      }
      const atualizada = repoConsultas.atualizar(consultaId, {
        autorizacao: {
          ...consulta.autorizacao,
          numero: r.data.numero,
          informadaEm: agora().toISOString(),
          autor: autoria().autor,
        },
      });
      const d = detalharConsulta(atualizada);
      registrarAtividade(
        'autorizacao_informada',
        tcv.atividades.autorizacaoInformada(d.pacienteNome),
        consultaId,
      );
      return d;
    }),
  );
};
