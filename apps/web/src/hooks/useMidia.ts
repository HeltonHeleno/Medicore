import { useEffect, useState } from 'react';

/**
 * Fase 43 — A media query vale agora? (Ex.: `(max-width: 767px)` para a lista do dia no celular.)
 * Sem `matchMedia` (testes), vale `false`.
 */
export function useMidia(consulta: string): boolean {
  const ler = () =>
    (typeof window !== 'undefined' && window.matchMedia?.(consulta).matches) || false;
  const [vale, setVale] = useState(ler);
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const aoMudar = () => setVale(mq.matches);
    aoMudar();
    mq.addEventListener('change', aoMudar);
    return () => mq.removeEventListener('change', aoMudar);
  }, [consulta]);
  return vale;
}

export const CELULAR = '(max-width: 767px)';
