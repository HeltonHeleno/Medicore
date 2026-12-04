import { t } from '@medicore/dominio/i18n/pt-BR';
import type { Disponibilidade } from '@medicore/dominio/types';
import { cn } from '../../utils/cn';
import { ORDEM_DIAS } from './dias';

/** Grade semanal (dias × horários): cada dia com as suas janelas (Fase 31, D36). */
export function GradeDisponibilidade({ disponibilidade: d }: { disponibilidade: Disponibilidade }) {
  const faixas = (dia: number) => (d.semana[dia] ?? []).map((j) => `${j.inicio}–${j.fim}`);
  return (
    <>
      {/* Celular: lista vertical (7 colunas não cabem sem rolagem) */}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13.5px] sm:hidden">
        {ORDEM_DIAS.map((dia) => {
          const f = faixas(dia);
          return (
            <div key={dia} className="contents">
              <dt className="font-medium">{t.diasSemanaCurto[dia]}</dt>
              <dd className={cn('tabular-nums', f.length === 0 && 'text-text-muted')}>
                {f.length ? f.join(' · ') : t.medicos.naoAtende}
              </dd>
            </div>
          );
        })}
      </dl>
      <table className="hidden w-full table-fixed border-collapse text-center text-[13px] sm:table">
        <caption className="sr-only">{t.medicos.gradeLegenda}</caption>
        <thead>
          <tr>
            {ORDEM_DIAS.map((dia) => (
              <th key={dia} scope="col" className="pb-2 font-medium text-text-muted">
                {t.diasSemanaCurto[dia]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {ORDEM_DIAS.map((dia) => {
              const f = faixas(dia);
              return (
                <td key={dia} className="px-1 align-top">
                  <div
                    className={cn(
                      'flex min-h-16 flex-col justify-center gap-1 rounded-md px-1 py-2',
                      f.length ? 'bg-primary-light/60 text-text' : 'bg-bg text-text-muted',
                    )}
                  >
                    {f.length
                      ? f.map((x) => (
                          <span key={x} className="tabular-nums">
                            {x}
                          </span>
                        ))
                      : t.medicos.naoAtende}
                  </div>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </>
  );
}
