import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

/** Fase 45 — Aviso em linha dos convênios (carteirinha vencida, autorização, amostra TUSS). */
export function AvisoConvenio({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p
      id={id}
      className="flex items-start gap-2 rounded-lg border border-warning/40 px-3 py-2 text-[13.5px]"
    >
      <Info size={16} aria-hidden className="mt-0.5 shrink-0 text-warning" />
      <span>{children}</span>
    </p>
  );
}
