/**
 * /relatorios (Fase 36, BL-40) — O catálogo: um cartão por relatório que o perfil pode ver (D41: a
 * Farmácia vê só o da farmácia).
 */
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import { PERMISSAO_DO_TIPO } from '@medicore/dominio/relatorios/comum';
import { TIPOS_RELATORIO, type TipoRelatorio } from '@medicore/dominio/types/relatorio';
import {
  BedDouble,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Pill,
  Siren,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { usePode } from '../../hooks/useSessao';

const ICONES: Record<TipoRelatorio, LucideIcon> = {
  leitos: BedDouble,
  emergencia: Siren,
  farmacia: Pill,
  agenda: CalendarDays,
  diagnosticos: ClipboardList,
};

export default function Catalogo() {
  const podeFazer = usePode();
  const tipos = TIPOS_RELATORIO.filter((t) => podeFazer(PERMISSAO_DO_TIPO[t]));
  return (
    <>
      <CabecalhoPagina titulo={trl.titulo} descricao={trl.descricao} />
      {tipos.length === 0 ? (
        <EmptyState mensagem={trl.semPermissao} />
      ) : (
        <ul aria-label={trl.catalogoRotulo} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tipos.map((tipo) => {
            const Icone = ICONES[tipo];
            const { nome, descricao } = trl.tipos[tipo];
            return (
              <li key={tipo}>
                <Link
                  to={`/relatorios/${tipo}`}
                  className="group flex h-full items-start gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)] hover:border-border-input focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-on-primary-light"
                  >
                    <Icone size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">{nome}</span>
                    <span className="mt-1 block text-[13.5px] text-text-muted">{descricao}</span>
                  </span>
                  <ChevronRight
                    size={18}
                    aria-hidden
                    className="mt-1 shrink-0 text-text-muted group-hover:text-text"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
