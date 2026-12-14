import { CalendarPlus } from 'lucide-react';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import { cn } from '../../utils/cn';

/** Fase 44 (BL-12.1): selo "Encaixe" da consulta marcada fora da grade (texto, não só cor). */
export function SeloEncaixe({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full border border-info/50 px-2 py-0.5 text-[12px] font-semibold text-info',
        className,
      )}
    >
      <CalendarPlus size={13} aria-hidden />
      {tle.seloEncaixe}
    </span>
  );
}
