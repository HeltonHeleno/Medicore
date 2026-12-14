import { FileClock } from 'lucide-react';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { cn } from '../../utils/cn';

/** Fase 45 (BL-14.4): selo "Aguardando autorização" (texto, não só cor). */
export function SeloAutorizacao({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full border border-warning/50 px-2 py-0.5 text-[12px] font-semibold text-warning',
        className,
      )}
    >
      <FileClock size={13} aria-hidden />
      {tcv.aguardando}
    </span>
  );
}
