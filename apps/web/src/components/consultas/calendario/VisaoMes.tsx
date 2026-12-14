import { tca } from '@medicore/dominio/i18n/pt-BR/calendario-agenda';
import { bloqueiosPorDia, type ContagemDia } from '@medicore/dominio/utils/calendario-agenda';
import { formatarDataExtenso, hojeNoFuso } from '@medicore/dominio/utils/datas';
import { mesmoMes, semanasDoMes, tituloDoMes } from '@medicore/dominio/utils/entrada-data';
import { Link } from 'react-router-dom';
import { useBloqueios } from '../../../hooks/useBloqueios';
import { useColecao } from '../../../hooks/useColecao';
import { TODAS } from '../../../hooks/useDados';
import { contarConsultasPorDia } from '../../../services/consultas';
import { cn } from '../../../utils/cn';
import { ErrorState } from '../../ui/EmptyState';
import { SkeletonLinhas } from '../../ui/Skeleton';

interface Props {
  data: string;
  medicoId?: string;
  departamentoId?: string;
  filtroLegenda: string;
  /** Endereço do dia (a agenda do dia, com os mesmos filtros). */
  linkDoDia: (data: string) => string;
}

/**
 * Fase 43 (BL-11.2) — Visão do mês: a contagem de consultas por dia (sem o limite da agenda; a
 * conta é a mesma no navegador e na API), com os dias bloqueados (BL-10) e os feriados em
 * destaque. Cada dia é um link para a agenda daquele dia.
 */
export default function VisaoMes({
  data,
  medicoId,
  departamentoId,
  filtroLegenda,
  linkDoDia,
}: Props) {
  const semanas = semanasDoMes(data);
  const de = semanas[0]![0]!;
  const ate = semanas.at(-1)![6]!;
  const contagem = useColecao(
    () => contarConsultasPorDia({ de, ate, medicoId, departamentoId }),
    [de, ate, medicoId, departamentoId],
    TODAS,
  );
  const bloqueios = useBloqueios({ vigentes: false, medicoId });
  const hoje = hojeNoFuso();

  if (contagem.erro) return <ErrorState aoTentarNovamente={contagem.recarregar} />;
  if (!contagem.data) return <SkeletonLinhas />;

  const porDia = new Map<string, ContagemDia>(contagem.data.map((c) => [c.data, c]));
  const bloqueado = bloqueiosPorDia(bloqueios.data ?? [], semanas.flat(), medicoId);
  const legenda = tca.legendaMes(tituloDoMes(data), filtroLegenda);

  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-card">
      <table className="w-full min-w-[320px] table-fixed border-collapse text-[13px]">
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr>
            {tca.diasDaSemanaCurtos.map((d, i) => (
              <th
                key={d}
                scope="col"
                abbr={tca.diasDaSemana[i]}
                className="border-b border-border px-1 py-2 text-center text-[12px] font-medium text-text-muted capitalize"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanas.map((semana) => (
            <tr key={semana[0]}>
              {semana.map((d) => {
                const c = porDia.get(d) ?? { data: d, total: 0, agendadas: 0 };
                const b = bloqueado.get(d);
                const rotuloB = b
                  ? b.diaInteiro
                    ? tca.motivo[b.motivo]
                    : tca.bloqueioParcial(tca.motivo[b.motivo])
                  : undefined;
                const doMes = mesmoMes(d, data);
                return (
                  <td
                    key={d}
                    data-dia={d}
                    className={cn(
                      'h-24 border-b border-l border-border p-0 align-top first:border-l-0',
                      b?.diaInteiro && 'bg-bg',
                    )}
                  >
                    <Link
                      to={linkDoDia(d)}
                      aria-current={d === hoje ? 'date' : undefined}
                      className={cn(
                        'flex h-full flex-col gap-0.5 p-1.5 hover:bg-primary-light/30 sm:p-2',
                        'focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset',
                        !doMes && 'text-text-muted',
                      )}
                    >
                      {/* Nome acessível pelo conteúdo: axe label-content-name-mismatch. */}
                      <span className="sr-only">
                        {tca.dia(formatarDataExtenso(d), c.total, c.agendadas, rotuloB)}
                      </span>
                      <span
                        aria-hidden
                        className={cn(
                          'inline-flex size-6 items-center justify-center rounded-full text-[13px] font-semibold',
                          d === hoje && 'bg-primary text-on-primary',
                        )}
                      >
                        {Number(d.slice(8))}
                      </span>
                      {c.total > 0 && (
                        <span aria-hidden className="text-[12px] leading-tight">
                          <span className="hidden sm:inline">{tca.totalDia(c.total)}</span>
                          <span className="font-semibold sm:hidden">{c.total}</span>
                          {c.agendadas > 0 && (
                            <span className="hidden text-text-muted sm:block">
                              {tca.agendadasDia(c.agendadas)}
                            </span>
                          )}
                        </span>
                      )}
                      {rotuloB && (
                        <span
                          aria-hidden
                          className="mt-auto truncate rounded bg-card px-1 text-[11px] text-text-muted"
                        >
                          {rotuloB}
                        </span>
                      )}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
