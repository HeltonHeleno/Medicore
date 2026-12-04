import { AlertTriangle, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '@medicore/dominio/i18n/pt-BR';

/**
 * Alergias em destaque no cadastro, na consulta, na triagem, na internação e na farmácia.
 * Fase 33 (R-AL2 × R-F15): três situações diferentes — com alergias (em vermelho), "sem alergias
 * conhecidas" registrado (neutro) e "não informadas" (só quando `mostrarNaoInformadas`).
 */
export function AlertaAlergias({
  alergias,
  semAlergias,
  mostrarNaoInformadas,
  acao,
}: {
  alergias?: string;
  semAlergias?: boolean;
  mostrarNaoInformadas?: boolean;
  /** Ex.: o botão "Registrar alergia". */
  acao?: ReactNode;
}) {
  if (alergias) {
    return (
      <section
        aria-label={t.pacientes.alergiasTitulo}
        className="flex items-start gap-3 rounded-[var(--radius-card)] border border-danger/30 bg-danger-bg p-4 text-text"
      >
        <AlertTriangle size={20} aria-hidden className="mt-0.5 shrink-0 text-danger" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-semibold text-danger">{t.pacientes.alergiasTitulo}</h2>
          <p className="mt-0.5 text-[14px]">{alergias}</p>
        </div>
        {acao}
      </section>
    );
  }
  if (semAlergias) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-[14px] text-text-muted">
        <ShieldCheck size={16} aria-hidden className="shrink-0" />
        {t.pacientes.semAlergiasConhecidas}
        {acao}
      </p>
    );
  }
  if (mostrarNaoInformadas) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-warning">
        <AlertTriangle size={16} aria-hidden className="shrink-0" />
        {t.pacientes.alergiasNaoInformadas}
        {acao}
      </p>
    );
  }
  return acao ? <div>{acao}</div> : null;
}
