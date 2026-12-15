/**
 * Coleções dos módulos operacionais (Fase 15). Ficam fora de `colecoes.ts` para não entrar
 * no pacote inicial: só os serviços dos módulos (carregados com as páginas) as importam.
 *
 * As 10 coleções são semeadas a partir da MESMA geração (`gerarDadosOperacionais`), feita uma
 * vez e guardada em memória até o próximo `resetar()`: assim nascem coerentes entre si (A16).
 */
import { gerarDadosOperacionais, type DadosOperacionais } from '@medicore/dominio/seeds/operacoes';
import type {
  Atendimento,
  Dispensacao,
  Internacao,
  Leito,
  Lote,
  Medicamento,
  Movimentacao,
  Prescricao,
  ResumoMensal,
  Setor,
  SolicitacaoLeito,
} from '@medicore/dominio/types';
import type { RetratoOperacoes } from '@medicore/dominio/utils/consistencia';
import { agora } from '@medicore/dominio/utils/relogio';
import { repoConsultas, repoMedicos, repoPacientes } from './colecoes';
import { NOMES_OPERACOES } from './nomes-colecoes-operacoes';
import { aoResetar, criarRepositorio } from './repositorio';

let cache: DadosOperacionais | null = null;
aoResetar(() => {
  cache = null;
});

function dados(): DadosOperacionais {
  if (!cache) {
    cache = gerarDadosOperacionais({
      pacientes: repoPacientes.todos(),
      medicos: repoMedicos.todos(),
      agora: agora(),
    });
  }
  return cache;
}

/** Cópia profunda: a semente não pode compartilhar objetos com o que foi gravado. */
const copia = <T>(lista: T[]): T[] => structuredClone(lista);

/** Fase 34: guardados antes dos leitos (a coleção nova nasce dos setores de partida). */
export const repoSetores = criarRepositorio<Setor>(NOMES_OPERACOES.setores, () =>
  copia(dados().setores),
);
export const repoLeitos = criarRepositorio<Leito>(NOMES_OPERACOES.leitos, () =>
  copia(dados().leitos),
);
export const repoInternacoes = criarRepositorio<Internacao>(NOMES_OPERACOES.internacoes, () =>
  copia(dados().internacoes),
);
export const repoSolicitacoes = criarRepositorio<SolicitacaoLeito>(
  NOMES_OPERACOES.solicitacoes,
  () => copia(dados().solicitacoes),
);
export const repoAtendimentos = criarRepositorio<Atendimento>(NOMES_OPERACOES.atendimentos, () =>
  copia(dados().atendimentos),
);
export const repoMedicamentos = criarRepositorio<Medicamento>(NOMES_OPERACOES.medicamentos, () =>
  copia(dados().medicamentos),
);
export const repoLotes = criarRepositorio<Lote>(NOMES_OPERACOES.lotes, () => copia(dados().lotes));
export const repoMovimentacoes = criarRepositorio<Movimentacao>(NOMES_OPERACOES.movimentacoes, () =>
  copia(dados().movimentacoes),
);
export const repoDispensacoes = criarRepositorio<Dispensacao>(NOMES_OPERACOES.dispensacoes, () =>
  copia(dados().dispensacoes),
);
export const repoResumos = criarRepositorio<ResumoMensal>(NOMES_OPERACOES.resumos, () =>
  copia(dados().resumos),
);

/** Fase 48 (BL-21): nasce vazia (nenhuma prescrição nos dados de exemplo). */
export const repoPrescricoes = criarRepositorio<Prescricao>(NOMES_OPERACOES.prescricoes, () => []);

export const REPOS_OPERACOES = [
  repoSetores,
  repoLeitos,
  repoInternacoes,
  repoSolicitacoes,
  repoAtendimentos,
  repoMedicamentos,
  repoLotes,
  repoMovimentacoes,
  repoDispensacoes,
  repoResumos,
  repoPrescricoes,
] as const;

/** Nomes das coleções (para `useColecao` saber quando recarregar). */
export const COLECOES = {
  leitos: [
    repoSetores.nome,
    repoLeitos.nome,
    repoInternacoes.nome,
    repoSolicitacoes.nome,
    repoAtendimentos.nome,
    repoPacientes.nome,
  ],
  emergencia: [
    repoAtendimentos.nome,
    repoSolicitacoes.nome,
    repoLeitos.nome,
    repoSetores.nome,
    repoPacientes.nome,
  ],
  farmacia: [repoMedicamentos.nome, repoLotes.nome, repoMovimentacoes.nome, repoDispensacoes.nome],
  /** Fase 48: a prescrição e o plano de cuidados. */
  prescricao: [
    repoPrescricoes.nome,
    repoInternacoes.nome,
    repoLeitos.nome,
    repoPacientes.nome,
    repoMedicamentos.nome,
  ],
} as const;

/** Semeia (se preciso) todas as coleções de uma vez, na mesma geração. */
export function garantirSemeadura(): void {
  for (const repo of REPOS_OPERACOES) repo.todos();
}

/** Retrato atual para a verificação de consistência (A17). */
export function retratoAtual(): RetratoOperacoes {
  return {
    leitos: repoLeitos.todos(),
    internacoes: repoInternacoes.todos(),
    solicitacoes: repoSolicitacoes.todos(),
    atendimentos: repoAtendimentos.todos(),
    lotes: repoLotes.todos(),
    movimentacoes: repoMovimentacoes.todos(),
    dispensacoes: repoDispensacoes.todos(),
    pacientes: repoPacientes.todos(),
    consultas: repoConsultas.todos(),
    setores: repoSetores.todos(),
  };
}
