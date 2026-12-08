/**
 * Fase 38 (BL-50, D43, R-CF2) — Parâmetros do sistema no modo navegador: os mudados e o histórico
 * ficam em `medicore:meta`; o registro do domínio recebe os valores ao abrir o app e ao salvar. No
 * modo API, `services/api/parametros.ts` (o servidor confere e grava; o app só lê).
 */
import {
  CHAVES_PARAMETRO,
  conferirParametros,
  ehChaveParametro,
  registrarParametros,
  valoresEmVigor,
  type ChaveParametro,
  type ValoresParametros,
} from '@medicore/dominio/config/parametros';
import { ErroConcorrencia, ErroValidacao } from '@medicore/dominio/erros';
import { mensagemDaFalha, tcf } from '@medicore/dominio/i18n/pt-BR/configuracoes';
import type {
  AlteracaoParametros,
  MudancaParametro,
  ParametrosEmVigor,
} from '@medicore/dominio/types';
import { agora } from '@medicore/dominio/utils/relogio';
import { executar } from './infra';
import { gravarMeta, lerMeta } from './repositorio';

const CAMPO = 'parametros';
/** O histórico guarda as últimas 200 mudanças (como a API mostra). */
const HISTORICO_MAX = 200;

interface Guardado {
  valores: ValoresParametros;
  atualizadoEm: string | null;
  historico: MudancaParametro[];
}

const guardado = (): Guardado => {
  const g = lerMeta<Partial<Guardado>>(CAMPO);
  return {
    valores: g?.valores ?? {},
    atualizadoEm: g?.atualizadoEm ?? null,
    historico: g?.historico ?? [],
  };
};

const emVigor = (): ParametrosEmVigor => ({
  valores: valoresEmVigor(),
  atualizadoEm: guardado().atualizadoEm,
});

/** Ao abrir o app (e depois de salvar): os valores guardados passam a valer. */
export async function carregarParametros(): Promise<void> {
  registrarParametros(guardado().valores);
}

/** BL-50.1 */
export const obterParametros = (): Promise<ParametrosEmVigor> =>
  executar(() => {
    registrarParametros(guardado().valores);
    return emVigor();
  });

/** BL-50.2: confere (R-CF1), recusa se outra aba mudou antes (R-G1) e grava com o histórico. */
export const alterarParametros = (entrada: AlteracaoParametros): Promise<ParametrosEmVigor> =>
  executar(() => {
    const g = guardado();
    registrarParametros(g.valores);
    const atuais = valoresEmVigor();
    const novos: ValoresParametros = {};
    for (const m of entrada.mudancas) {
      if (!ehChaveParametro(m.chave)) throw new ErroValidacao({ [m.chave]: tcf.desconhecido });
      if (atuais[m.chave] !== m.de) throw new ErroConcorrencia();
      if (m.para !== m.de) novos[m.chave] = m.para;
    }
    const falhas = Object.entries(conferirParametros(novos, atuais));
    if (falhas.length) {
      throw new ErroValidacao(
        Object.fromEntries(falhas.map(([c, f]) => [c, mensagemDaFalha(c as ChaveParametro, f)])),
      );
    }
    const mudadas = Object.entries(novos) as [ChaveParametro, number][];
    if (!mudadas.length) return emVigor();
    const em = agora().toISOString();
    const historico: MudancaParametro[] = mudadas.map(([chave, para], i) => ({
      id: `${em}-${i}-${chave}`,
      chave,
      de: atuais[chave],
      para,
      em,
      usuarioNome: tcf.historico.semLogin,
    }));
    const valores = Object.fromEntries(
      CHAVES_PARAMETRO.filter((c) => c in g.valores || c in novos).map((c) => [
        c,
        novos[c] ?? g.valores[c],
      ]),
    );
    gravarMeta(CAMPO, {
      valores,
      atualizadoEm: em,
      historico: [...historico.reverse(), ...g.historico].slice(0, HISTORICO_MAX),
    } satisfies Guardado);
    registrarParametros(valores);
    return emVigor();
  });

/** BL-50.3: a mais recente primeiro. */
export const historicoParametros = (chave?: string): Promise<{ itens: MudancaParametro[] }> =>
  executar(() => ({
    itens: guardado().historico.filter((h) => !chave || h.chave === chave),
  }));
