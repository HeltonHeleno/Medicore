/**
 * Fase 27 (D26) — No modo API, este arquivo toma o lugar de `services/repositorio.ts`: os dados
 * ficam no servidor e o navegador só avisa as telas quando precisam recarregar.
 *
 * - Depois de cada gravação aceita pela API (desta aba), todas as coleções "mudaram".
 * - Fase 42 (BL-06.2): o canal de tempo real (`tempo-real.ts`) avisa a coleção que outra pessoa
 *   mudou, em segundos. Ligado enquanto alguma tela assina.
 * - Reserva (D26): sem o canal conectado, a cada 30 s, com a aba visível, as coleções dos módulos
 *   operacionais "mudaram" (a fila, o mapa, o estoque e o Painel continuam andando).
 * - Nada de dados no `localStorage` (só tema e preferências).
 */
import { NOMES_OPERACOES } from '../nomes-colecoes-operacoes';
import { aoConcluirGravacao } from './rede';
import { desligarTempoReal, estadoTempoReal, ligarTempoReal } from './tempo-real';

type Ouvinte = (colecoesAlteradas: ReadonlySet<string>) => void;

export const CADASTROS = [
  'pacientes',
  'medicos',
  'consultas',
  'atividades',
  'bloqueios',
  // Fase 44
  'lista_espera',
  // Fase 45
  'operadoras',
  'procedimentos_padrao',
  // Fase 46
  'lembretes',
] as const;
export const OPERACIONAIS: readonly string[] = Object.values(NOMES_OPERACOES);
export const INTERVALO_RECARGA_MS = 30_000;

const ouvintes = new Set<Ouvinte>();
let relogio: ReturnType<typeof setInterval> | null = null;

function avisar(alteradas: ReadonlySet<string>) {
  for (const o of ouvintes) o(alteradas);
}

const visivel = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/** Mesmo contrato do repositório local: o ouvinte recebe os nomes das coleções alteradas. */
export function assinar(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  if (!relogio) {
    relogio = setInterval(() => {
      if (visivel() && estadoTempoReal() !== 'conectado') avisar(new Set(OPERACIONAIS));
    }, INTERVALO_RECARGA_MS);
    ligarTempoReal((alteradas) =>
      avisar(alteradas === 'todas' ? new Set([...CADASTROS, ...OPERACIONAIS]) : alteradas),
    );
  }
  return () => {
    ouvintes.delete(ouvinte);
    if (ouvintes.size === 0 && relogio) {
      clearInterval(relogio);
      relogio = null;
      desligarTempoReal();
    }
  };
}

/** Gravação própria aceita: tudo recarrega (D26). */
export function notificarGravacao(): void {
  avisar(new Set([...CADASTROS, ...OPERACIONAIS]));
}

aoConcluirGravacao(notificarGravacao);
