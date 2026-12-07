/** Fase 37 — Uma notificação (no painel do sino e na página): abre o registro e marca como lida. */
import { tn } from '@medicore/dominio/i18n/pt-BR/notificacoes';
import type { NotificacaoDoUsuario } from '@medicore/dominio/types';
import { formatarEspera, minutosDesde } from '@medicore/dominio/utils/tempos';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

const PONTO: Record<NotificacaoDoUsuario['prioridade'], string> = {
  alta: 'bg-danger',
  media: 'bg-warning',
  baixa: 'bg-text-muted',
};

export function ItemNotificacao({
  n,
  aoAbrir,
  momento,
}: {
  n: NotificacaoDoUsuario;
  aoAbrir: () => void;
  momento: Date;
}) {
  return (
    <Link
      to={n.link}
      onClick={aoAbrir}
      className={cn(
        'flex gap-3 rounded-lg px-3 py-2.5 hover:bg-primary-light/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
        !n.lida && 'bg-primary-light/25',
      )}
    >
      <span
        aria-hidden
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', PONTO[n.prioridade])}
      />
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[13.5px]', !n.lida && 'font-semibold')}>
          {n.titulo}
          {!n.lida && <span className="sr-only">{` (${tn.naoLida})`}</span>}
        </span>
        <span className="block text-[12.5px] text-text-muted">
          {[n.local, formatarEspera(minutosDesde(n.desde, momento))].filter(Boolean).join(' · ')}
        </span>
      </span>
    </Link>
  );
}
