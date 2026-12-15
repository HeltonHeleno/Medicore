import { CircleCheck } from 'lucide-react';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { cn } from '../../utils/cn';

/** Fase 46 (BL-15.3): selo "Confirmada pelo paciente" (texto, não só cor). */
export function SeloConfirmada({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full border border-primary/50 px-2 py-0.5 text-[12px] font-semibold text-primary',
        className,
      )}
    >
      <CircleCheck size={13} aria-hidden />
      {tlb.confirmada}
    </span>
  );
}
