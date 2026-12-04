import { t } from '@medicore/dominio/i18n/pt-BR';
import type { Paciente, TipoIdentificacao } from '@medicore/dominio/types';
import { cn } from '../../utils/cn';

/**
 * Fase 32 (BL-13): selo do cadastro sem documento ("Recém-nascido", "Não identificado",
 * "Sem documento"). Quem tem CPF ou outro documento não ganha selo.
 */
export function SeloIdentificacao({
  identificacao,
  motivo,
  texto,
  className,
}: {
  /** Texto pronto (a lista já recebe o rótulo do servidor). */
  texto?: string;
  identificacao?: TipoIdentificacao;
  motivo?: NonNullable<Paciente['semDocumento']>['motivo'];
  className?: string;
}) {
  if (identificacao !== 'sem_documento') return null;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border border-warning/50 bg-card px-2 py-1 text-[12px] leading-none font-medium whitespace-nowrap text-text',
        className,
      )}
    >
      {texto ?? (motivo ? t.identificacao.motivos[motivo] : t.identificacao.tipos.sem_documento)}
    </span>
  );
}
