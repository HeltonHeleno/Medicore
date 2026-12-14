/**
 * Fase 37 (BL-44.2) — As notificações do usuário, recarregadas quando as coleções de que elas
 * dependem mudam (nesta aba; no modo API, pelo canal de tempo real da Fase 42, BL-06.3) e a cada
 * 30 s nos dois modos (os prazos andam com o relógio, sem gravação nenhuma). Marcar como lida em
 * um lugar (sino ou página) atualiza o outro.
 *
 * Não usa `useColecao` de propósito: o sino carrega à parte do pacote inicial, e importar daqui
 * os módulos do pacote inicial os separaria em arquivos próprios (o pacote cresceria).
 */
import type { ListaNotificacoes } from '@medicore/dominio/types';
import { useCallback, useEffect, useState } from 'react';
import { NOMES_OPERACOES } from '../services/nomes-colecoes-operacoes';
import { listarNotificacoes } from '../services/notificacoes';
import { assinar } from '../services/repositorio';

const COLECOES = new Set<string>([
  ...Object.values(NOMES_OPERACOES),
  'consultas',
  'bloqueios',
  // Fase 44: horários liberados com a lista de espera.
  'lista_espera',
  'medicos',
]);
export const INTERVALO_SINO_MS = 30_000;

const recargas = new Set<() => void>();

/** Depois de marcar como lida ou mudar as preferências: todos os que mostram notificações. */
export const avisarMudancaNotificacoes = () => {
  for (const f of recargas) f();
};

export interface EstadoNotificacoes {
  data: ListaNotificacoes | null;
  carregando: boolean;
  erro: Error | null;
  recarregar: () => void;
}

export function useNotificacoes(): EstadoNotificacoes {
  const [data, setData] = useState<ListaNotificacoes | null>(null);
  const [erro, setErro] = useState<Error | null>(null);
  const [rodada, setRodada] = useState(0);
  const recarregar = useCallback(() => setRodada((n) => n + 1), []);

  useEffect(() => {
    let ativo = true;
    listarNotificacoes().then(
      (r) => {
        if (!ativo) return;
        setData(r);
        setErro(null);
      },
      (e: unknown) => {
        if (ativo) setErro(e instanceof Error ? e : new Error(String(e)));
      },
    );
    return () => {
      ativo = false;
    };
  }, [rodada]);

  useEffect(() => {
    recargas.add(recarregar);
    const parar = assinar((alteradas) => {
      if ([...alteradas].some((c) => COLECOES.has(c))) recarregar();
    });
    // Fase 42: com o canal, o repositório não avisa mais a cada 30 s; os prazos (espera acima do
    // tempo-alvo, observação longa) continuam chegando por este relógio, nos dois modos.
    const relogio = setInterval(() => {
      if (document.visibilityState !== 'hidden') recarregar();
    }, INTERVALO_SINO_MS);
    return () => {
      recargas.delete(recarregar);
      parar();
      clearInterval(relogio);
    };
  }, [recarregar]);

  return { data, carregando: data === null && erro === null, erro, recarregar };
}
