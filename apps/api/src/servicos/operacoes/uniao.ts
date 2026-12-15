/**
 * Fase 32 (BL-13.4, R-ID2) — Prévia e união de cadastros no servidor. A regra é a do domínio
 * (`executarUniao`, a mesma do navegador); aqui só se diz como ler e mover os registros, sobre a
 * unidade de trabalho (`unidade.ts`): tudo numa transação `SERIALIZABLE`.
 */
import { ErroNaoEncontrado } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { DadosUniao } from '@medicore/dominio/schemas/paciente';
import type { Consulta, Paciente, PreviaUniao } from '@medicore/dominio/types';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { agora } from '@medicore/dominio/utils/relogio';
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
import { eq } from 'drizzle-orm';
import { consultas, pacientes, prescricoes } from '../../banco/esquema';
import {
  registrarAtividade,
  repoAtendimentos,
  repoConsultas,
  repoDispensacoes,
  repoInternacoes,
  repoPacientes,
  repoPrescricoes,
  repoSolicitacoes,
} from './repos';

function registros(pacienteId: string): RegistrosCompletos {
  const dele = <T extends { pacienteId?: string }>(lista: readonly T[]) =>
    lista.filter((x) => x.pacienteId === pacienteId);
  return {
    // Consultas e pacientes são lidos aos poucos (por paciente); as tabelas dos módulos, inteiras.
    consultas: repoConsultas.onde(
      `paciente:${pacienteId}`,
      () => eq(consultas.pacienteId, pacienteId),
      (c: Consulta) => c.pacienteId === pacienteId,
    ),
    internacoes: dele(repoInternacoes.todos()),
    atendimentos: dele(repoAtendimentos.todos()),
    dispensacoes: dele(repoDispensacoes.todos()),
    solicitacoes: dele(repoSolicitacoes.todos()),
    filhos: repoPacientes.onde(
      `mae:${pacienteId}`,
      () => eq(pacientes.maeId, pacienteId),
      (p: Paciente) => p.maeId === pacienteId,
    ),
    prescricoes: repoPrescricoes.onde(
      `paciente:${pacienteId}`,
      () => eq(prescricoes.pacienteId, pacienteId),
      (p) => p.pacienteId === pacienteId,
    ),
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
    atividade: (manter, outro) => {
      registrarAtividade(
        'pacientes_unidos',
        t.textosAtividade.pacientesUnidos(
          nomeExibicaoPaciente(outro),
          nomeExibicaoPaciente(manter),
        ),
        manter.id,
      );
    },
    momento: agora().toISOString(),
  };
}

function obter(id: string): Paciente {
  const p = repoPacientes.obter(id);
  if (!p) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
  return p;
}

/** O que a tela mostra antes de confirmar (rode com `ler`). */
export function previaUniao(manterId: string, outroId: string): PreviaUniao {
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
}

/** BL-13.4 (rode com `gravar`, nas áreas de internação e estoque). */
export function unirPacientes(manterId: string, dados: DadosUniao, versao: number): Paciente {
  try {
    return executarUniao(
      contexto(),
      manterId,
      dados.outroId,
      { manter: versao, outro: dados.versaoOutro },
      dados.escolhas,
    );
  } catch (e) {
    throw erroDaUniao(e);
  }
}
