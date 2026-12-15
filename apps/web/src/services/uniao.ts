/**
 * Fase 32 (BL-13.4, R-ID2) — Prévia e união de dois cadastros do mesmo paciente (modo
 * navegador). A regra é a do domínio (`executarUniao`); aqui só se diz como ler e mover os
 * registros. Carregado sob demanda pela tela de união.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { EntradaUniao } from '@medicore/dominio/schemas/paciente';
import type { Paciente, PreviaUniao } from '@medicore/dominio/types';
import { ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import {
  CAMPOS_UNIAO,
  campoDiverge,
  conflitosDaUniao,
  escolhasPadrao,
  executarUniao,
  resumoDaUniao,
  type ContextoUniao,
  type RegistrosCompletos,
} from '@medicore/dominio/utils/uniao';
import { erroDaUniao } from '@medicore/dominio/utils/uniao-erros';
import { agora } from '@medicore/dominio/utils/relogio';
import { registrarAtividade } from './atividades';
import { repoConsultas, repoPacientes } from './colecoes';
import {
  repoAtendimentos,
  repoDispensacoes,
  repoInternacoes,
  repoPrescricoes,
  repoSolicitacoes,
} from './colecoes-operacoes';
import { executar } from './infra';
import { transacao } from './repositorio';

function registros(pacienteId: string): RegistrosCompletos {
  const dele = <T extends { pacienteId?: string }>(lista: readonly T[]) =>
    lista.filter((x) => x.pacienteId === pacienteId);
  return {
    consultas: dele(repoConsultas.todos()),
    internacoes: dele(repoInternacoes.todos()),
    atendimentos: dele(repoAtendimentos.todos()),
    dispensacoes: dele(repoDispensacoes.todos()),
    solicitacoes: dele(repoSolicitacoes.todos()),
    filhos: repoPacientes.todos().filter((p) => p.maeId === pacienteId),
    prescricoes: dele(repoPrescricoes.todos()),
  };
}

const REPOS = {
  consultas: repoConsultas,
  internacoes: repoInternacoes,
  atendimentos: repoAtendimentos,
  dispensacoes: repoDispensacoes,
  solicitacoes: repoSolicitacoes,
  prescricoes: repoPrescricoes,
} as const;

function contexto(): ContextoUniao {
  return {
    pacientes: repoPacientes,
    registros,
    mover: (tipo, id, para) => {
      if (tipo === 'filhos') repoPacientes.atualizar(id, { maeId: para });
      else (REPOS[tipo] as typeof repoConsultas).atualizar(id, { pacienteId: para });
    },
    atividade: (manter, outro) =>
      registrarAtividade(
        'pacientes_unidos',
        t.textosAtividade.pacientesUnidos(
          nomeExibicaoPaciente(outro),
          nomeExibicaoPaciente(manter),
        ),
        manter.id,
      ),
    momento: agora().toISOString(),
  };
}

function obter(id: string): Paciente {
  const p = repoPacientes.obter(id);
  if (!p) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
  return p;
}

/** O que a tela mostra antes de confirmar: os dois cadastros, as diferenças e o que passa. */
export const previaUniao = (manterId: string, outroId: string): Promise<PreviaUniao> =>
  executar(() => {
    const manter = obter(manterId);
    const outro = obter(outroId);
    return {
      manter,
      outro,
      divergentes: CAMPOS_UNIAO.filter((c) => campoDiverge(manter, outro, c)),
      padrao: escolhasPadrao(manter, outro),
      resumo: resumoDaUniao(registros(outroId)),
      conflitos: conflitosDaUniao(registros(manterId), registros(outroId)),
    };
  });

/** BL-13.4: une `entrada.outroId` a `manterId` (versões das duas telas, R-G1). */
export const unirPacientes = async (
  manterId: string,
  entrada: EntradaUniao,
  versao: number,
): Promise<Paciente> => {
  const { esquemaUniao } = await import('@medicore/dominio/schemas/paciente');
  const r = esquemaUniao.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return executar(() =>
    transacao(() => {
      try {
        return executarUniao(
          contexto(),
          manterId,
          r.data.outroId,
          { manter: versao, outro: r.data.versaoOutro },
          r.data.escolhas,
        );
      } catch (e) {
        throw erroDaUniao(e);
      }
    }),
  );
};
