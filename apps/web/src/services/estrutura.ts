/**
 * Fase 34 (BL-30, D39) — Estrutura hospitalar no modo navegador: setores, quartos e leitos.
 * As regras são as do domínio (`utils/estrutura.ts`), as mesmas da API; aqui só a leitura e a
 * gravação das coleções. Carregado sob demanda pela tela da estrutura e pelas listas de setores.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import type {
  EntradaDesativar,
  EntradaLeito,
  EntradaLeitosNovos,
  EntradaSetor,
} from '@medicore/dominio/schemas/estrutura';
import type { Estrutura, Leito, Setor } from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import {
  criarLeitos as criarLeitosDominio,
  criarSetor as criarSetorDominio,
  desativarLeito as desativarLeitoDominio,
  desativarSetor as desativarSetorDominio,
  editarLeito as editarLeitoDominio,
  editarSetor as editarSetorDominio,
  leitoDaEstrutura,
  leitoFoiUsado,
  reativarLeito as reativarLeitoDominio,
  reativarSetor as reativarSetorDominio,
  setoresOrdenados,
  type ContextoEstrutura,
} from '@medicore/dominio/utils/estrutura';
import { erroDaEstrutura } from '@medicore/dominio/utils/estrutura-erros';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { registrarAtividade } from './atividades';
import { repoAtendimentos, repoInternacoes, repoLeitos, repoSetores } from './colecoes-operacoes';
import { executar } from './infra';
import { conferirVersao, obterOu, validarCom } from './operacoes-comum';
import { transacao } from './repositorio';

const esquemas = () => import('@medicore/dominio/schemas/estrutura');

const contexto = (): ContextoEstrutura => ({
  gerarId,
  momento: agora().toISOString(),
  autoria: autoria(),
});

/** Roda a regra do domínio numa transação; a falha vira o erro que a tela entende. */
const gravar = <T>(operacao: () => T): Promise<T> =>
  executar(() =>
    transacao(() => {
      try {
        return operacao();
      } catch (e) {
        throw erroDaEstrutura(e);
      }
    }),
  );

const setorNaVersao = (id: string, versao: number): Setor => {
  const s = obterOu(repoSetores.obter(id), tes.erros.naoEncontrado);
  conferirVersao(s, versao);
  return s;
};
const leitoNaVersao = (id: string, versao: number): Leito => {
  const l = obterOu(repoLeitos.obter(id), t.erros.leitoNaoEncontrado);
  conferirVersao(l, versao);
  return l;
};

// ───────────────────────── leitura ─────────────────────────

/** Todos os setores, na ordem do mapa (os desativados também: as telas filtram). */
export const listarSetores = (): Promise<Setor[]> =>
  executar(() => setoresOrdenados(repoSetores.todos()));

/** A tela da estrutura: setores e leitos (com os desativados) e o "já usado" de cada leito. */
export const obterEstrutura = (): Promise<Estrutura> =>
  executar(() => {
    const usados = { internacoes: repoInternacoes.todos(), atendimentos: repoAtendimentos.todos() };
    return {
      setores: setoresOrdenados(repoSetores.todos()),
      leitos: repoLeitos
        .todos()
        .slice()
        .sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }))
        .map((l) => leitoDaEstrutura(l, leitoFoiUsado(l, usados))),
    };
  });

// ───────────────────────── setores (BL-30.1, 30.3, 30.4) ─────────────────────────

export const criarSetor = async (entrada: EntradaSetor): Promise<Setor> => {
  const dados = validarCom((await esquemas()).esquemaSetor, entrada);
  return gravar(() => {
    const s = repoSetores.inserir(criarSetorDominio(repoSetores.todos(), dados, contexto()));
    registrarAtividade('estrutura_alterada', tes.atividades.setorCriado(s.nome), s.id);
    return s;
  });
};

export const editarSetor = async (
  id: string,
  entrada: EntradaSetor,
  versao: number,
): Promise<Setor> => {
  const dados = validarCom((await esquemas()).esquemaSetor, entrada);
  return gravar(() => {
    const s = setorNaVersao(id, versao);
    const doSetor = repoLeitos.todos().filter((l) => l.setorId === id).length;
    return repoSetores.atualizar(id, editarSetorDominio(repoSetores.todos(), s, dados, doSetor));
  });
};

export const desativarSetor = async (
  id: string,
  entrada: EntradaDesativar,
  versao: number,
): Promise<Setor> => {
  const { motivo } = validarCom((await esquemas()).esquemaDesativar, entrada);
  return gravar(() => {
    const s = setorNaVersao(id, versao);
    const r = repoSetores.atualizar(
      id,
      desativarSetorDominio(s, repoLeitos.todos(), motivo, contexto()),
    );
    registrarAtividade('estrutura_alterada', tes.atividades.setorDesativado(s.nome), s.id);
    return r;
  });
};

export const reativarSetor = (id: string, versao: number): Promise<Setor> =>
  gravar(() => {
    const s = setorNaVersao(id, versao);
    const r = repoSetores.atualizar(id, reativarSetorDominio(s));
    registrarAtividade('estrutura_alterada', tes.atividades.setorReativado(s.nome), s.id);
    return r;
  });

// ───────────────────────── leitos (BL-30.2 a 30.4) ─────────────────────────

/** BL-30.2: um quarto com N leitos de uma vez. */
export const criarLeitos = async (entrada: EntradaLeitosNovos): Promise<Leito[]> => {
  const dados = validarCom((await esquemas()).esquemaLeitosNovos, entrada);
  return gravar(() => {
    const setor = obterOu(repoSetores.obter(dados.setorId), tes.erros.naoEncontrado);
    const novos = criarLeitosDominio(setor, repoLeitos.todos(), dados, contexto()).map((l) =>
      repoLeitos.inserir(l),
    );
    registrarAtividade(
      'estrutura_alterada',
      tes.atividades.leitosCriados(novos.length, setor.nome),
      setor.id,
    );
    return novos;
  });
};

export const editarLeito = async (
  id: string,
  entrada: EntradaLeito,
  versao: number,
): Promise<Leito> => {
  const dados = validarCom((await esquemas()).esquemaLeito, entrada);
  return gravar(() => {
    const l = leitoNaVersao(id, versao);
    const usado = leitoFoiUsado(l, {
      internacoes: repoInternacoes.todos(),
      atendimentos: repoAtendimentos.todos(),
    });
    return repoLeitos.atualizar(id, editarLeitoDominio(l, repoLeitos.todos(), dados, usado));
  });
};

export const desativarLeito = async (
  id: string,
  entrada: EntradaDesativar,
  versao: number,
): Promise<Leito> => {
  const { motivo } = validarCom((await esquemas()).esquemaDesativar, entrada);
  return gravar(() => {
    const l = leitoNaVersao(id, versao);
    const r = repoLeitos.atualizar(id, desativarLeitoDominio(l, motivo, contexto()));
    registrarAtividade('leito_desativado', tes.atividades.leitoDesativado(l.codigo, motivo), l.id);
    return r;
  });
};

export const reativarLeito = (id: string, versao: number): Promise<Leito> =>
  gravar(() => {
    const l = leitoNaVersao(id, versao);
    const setor = obterOu(repoSetores.obter(l.setorId), tes.erros.naoEncontrado);
    const r = repoLeitos.atualizar(id, reativarLeitoDominio(l, setor, contexto()));
    registrarAtividade('estrutura_alterada', tes.atividades.leitoReativado(l.codigo), l.id);
    return r;
  });
