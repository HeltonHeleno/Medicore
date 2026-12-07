/**
 * Fase 36 (BL-40) — Uma tabela do relatório: o gráfico de barras simples (decorativo: os mesmos
 * números estão na tabela) e a tabela com cabeçalho, linhas e total.
 */
import { formatarValor } from '@medicore/dominio/relatorios/formatar';
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import type { SecaoRelatorio as Secao } from '@medicore/dominio/types';
import { Card } from '../ui/Card';
import { cn } from '../../utils/cn';

const numerico = (tipo: string) => tipo !== 'texto' && tipo !== 'data';
/** Barras demais viram ruído: até 31 (os últimos dias, ou os primeiros da ordem da tabela). */
const MAXIMO_BARRAS = 31;

function Grafico({ secao }: { secao: Secao }) {
  const g = secao.grafico!;
  const tipoRotulo = secao.colunas[g.rotulo].tipo;
  const tipoValor = secao.colunas[g.valor].tipo;
  const linhas =
    tipoRotulo === 'data'
      ? secao.linhas.slice(-MAXIMO_BARRAS)
      : secao.linhas.slice(0, MAXIMO_BARRAS);
  const valores = linhas.map((l) => (typeof l[g.valor] === 'number' ? (l[g.valor] as number) : 0));
  const maior = Math.max(...valores, tipoValor === 'percentual' ? 100 : 0, 1);
  if (linhas.length < 2 || valores.every((v) => v === 0)) return null;
  return (
    <figure aria-hidden className="mb-4">
      <figcaption className="mb-2 text-[12.5px] text-text-muted">
        {secao.colunas[g.valor].rotulo}
      </figcaption>
      <ul className="space-y-1">
        {linhas.map((l, k) => (
          <li key={k} className="flex items-center gap-2 text-[12.5px]">
            <span className="w-28 shrink-0 truncate text-text-muted sm:w-48">
              {formatarValor(l[g.rotulo], tipoRotulo)}
            </span>
            <span className="relative h-3.5 flex-1 rounded bg-border/50">
              <span
                className="absolute inset-y-0 left-0 rounded bg-primary"
                style={{ width: `${(valores[k] / maior) * 100}%` }}
              />
            </span>
            <span className="w-16 shrink-0 text-right tabular-nums">
              {formatarValor(l[g.valor], tipoValor)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function SecaoRelatorio({ secao }: { secao: Secao }) {
  return (
    <Card titulo={secao.titulo} className="break-inside-avoid">
      {secao.grafico && <Grafico secao={secao} />}
      {secao.linhas.length === 0 ? (
        <p className="text-[14px] text-text-muted">{trl.tela.semDados}</p>
      ) : (
        <div
          role="region"
          aria-label={trl.tela.tabela(secao.titulo)}
          tabIndex={0}
          className="relative -mx-1 overflow-x-auto rounded px-1 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <table className="w-full text-left text-[14px]">
            <caption className="sr-only">{secao.titulo}</caption>
            <thead>
              <tr className="border-b border-border text-[12.5px] text-text-muted">
                {secao.colunas.map((c) => (
                  <th
                    key={c.rotulo}
                    scope="col"
                    className={cn(
                      'py-2 pr-3 align-bottom font-medium',
                      numerico(c.tipo) && 'text-right',
                    )}
                  >
                    {c.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {secao.linhas.map((l, k) => (
                <tr key={k} className="border-b border-border last:border-0">
                  {l.map((v, i) => {
                    const c = secao.colunas[i];
                    const texto = formatarValor(v, c.tipo);
                    const classe = cn(
                      'py-2 pr-3',
                      numerico(c.tipo) && 'text-right tabular-nums whitespace-nowrap',
                      c.tipo === 'data' && 'whitespace-nowrap',
                    );
                    return i === 0 ? (
                      <th key={i} scope="row" className={cn(classe, 'font-medium')}>
                        {texto}
                      </th>
                    ) : (
                      <td key={i} className={classe}>
                        {texto}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {secao.total && (
              <tfoot>
                <tr className="border-t-2 border-border font-semibold">
                  {secao.total.map((v, i) => {
                    const c = secao.colunas[i];
                    const classe = cn(
                      'py-2 pr-3',
                      numerico(c.tipo) && 'text-right tabular-nums whitespace-nowrap',
                    );
                    return i === 0 ? (
                      <th key={i} scope="row" className={classe}>
                        {formatarValor(v, c.tipo)}
                      </th>
                    ) : (
                      <td key={i} className={classe}>
                        {v === null ? '' : formatarValor(v, c.tipo)}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {secao.nota && <p className="mt-3 text-[12.5px] text-text-muted">{secao.nota}</p>}
    </Card>
  );
}
