/**
 * Fase 37 (BL-44, D42) — Notificações do sino no modo navegador: calculadas na hora a partir das
 * coleções daqui, com a mesma função da API. Sem login, a pessoa vê todos os grupos; o que foi lido
 * e o que foi desligado ficam em `medicore:meta`. No modo API, `services/api/notificacoes.ts`.
 */
import type {
  EntradaLidas,
  GrupoNotificacao,
  ListaNotificacoes,
  Paciente,
  PreferenciasNotificacao,
} from '@medicore/dominio/types';
import { gerarNotificacoes, notificacoesDoUsuario } from '@medicore/dominio/utils/notificacoes';
import { GRUPOS_NOTIFICACAO } from '@medicore/dominio/types/notificacao';
import { agora } from '@medicore/dominio/utils/relogio';
import { repoBloqueios, repoConsultas, repoEspera, repoMedicos, repoPacientes } from './colecoes';
import {
  repoAtendimentos,
  repoInternacoes,
  repoLeitos,
  repoLotes,
  repoMedicamentos,
  repoPrescricoes,
  repoSetores,
  repoSolicitacoes,
} from './colecoes-operacoes';
import { executar } from './infra';
import { gravarMeta, lerMeta } from './repositorio';

const CAMPO = 'notificacoes';

interface Guardado {
  lidas: string[];
  desligados: GrupoNotificacao[];
}

const guardado = (): Guardado => {
  const g = lerMeta<Partial<Guardado>>(CAMPO);
  return { lidas: g?.lidas ?? [], desligados: g?.desligados ?? [] };
};

/** Sem login: todos os grupos. */
const GRUPOS = [...GRUPOS_NOTIFICACAO];

function calcular(): ListaNotificacoes {
  const atendimentos = repoAtendimentos.todos();
  const pacientes = new Map<string, Paciente>();
  for (const a of atendimentos) {
    if (a.status === 'encerrado' || !a.pacienteId) continue;
    const p = repoPacientes.obter(a.pacienteId);
    if (p) pacientes.set(p.id, p);
  }
  const todas = gerarNotificacoes(
    {
      atendimentos,
      pacientes,
      leitos: repoLeitos.todos(),
      setores: repoSetores.todos(),
      solicitacoes: repoSolicitacoes.todos(),
      medicamentos: repoMedicamentos.todos(),
      lotes: repoLotes.todos(),
      bloqueios: repoBloqueios.todos(),
      // Fase 44: as canceladas entram para os horários liberados (lista de espera).
      consultas: repoConsultas
        .todos()
        .filter((c) => c.status === 'agendada' || c.status === 'cancelada'),
      medicos: repoMedicos.todos(),
      espera: repoEspera.todos().filter((i) => !i.saida),
      // Fase 48 (A12): doses atrasadas.
      prescricoes: repoPrescricoes.todos().filter((p) => p.situacao === 'ativa'),
      internacoes: repoInternacoes.todos(),
    },
    GRUPOS,
    agora(),
  );
  const g = guardado();
  return notificacoesDoUsuario(todas, {
    grupos: GRUPOS,
    desligados: g.desligados,
    lidas: new Set(g.lidas),
  });
}

/** BL-44.2 */
export const listarNotificacoes = (): Promise<ListaNotificacoes> => executar(calcular);

/** BL-44.3: as leituras de situações resolvidas saem (se voltarem, voltam não lidas). */
export const marcarLidas = (entrada: EntradaLidas): Promise<ListaNotificacoes> =>
  executar(() => {
    const visiveis = calcular().itens.map((n) => n.chave);
    const g = guardado();
    const pedidas =
      'todas' in entrada ? visiveis : entrada.chaves.filter((c) => visiveis.includes(c));
    const lidas = [...new Set([...g.lidas, ...pedidas])].filter((c) => visiveis.includes(c));
    gravarMeta(CAMPO, { ...g, lidas });
    return calcular();
  });

/** BL-44.4 */
export const obterPreferencias = (): Promise<PreferenciasNotificacao> =>
  executar(() => ({ desligados: guardado().desligados }));

export const salvarPreferencias = (p: PreferenciasNotificacao): Promise<PreferenciasNotificacao> =>
  executar(() => {
    const desligados = [...new Set(p.desligados)].filter((g) => GRUPOS.includes(g));
    gravarMeta(CAMPO, { ...guardado(), desligados });
    return { desligados };
  });
