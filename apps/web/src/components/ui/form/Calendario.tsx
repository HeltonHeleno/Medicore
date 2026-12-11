/**
 * Fase 40 (BL-17.1, D44) — Calendário do campo de data: diálogo no padrão de seletor de data do
 * WAI-ARIA. Carregado sob demanda (só quando alguém abre).
 *
 * Teclado: setas (dia e semana), Page Up/Down (mês; com Shift, ano), Home/End (começo e fim da
 * semana), Enter ou espaço (escolhe), Esc (fecha e devolve o foco ao botão). Fica em posição fixa
 * junto do campo (dentro de um diálogo, não é cortado pela rolagem dele).
 */
import { tcd } from '@medicore/dominio/i18n/pt-BR/campo-data';
import { hojeNoFuso } from '@medicore/dominio/utils/datas';
import {
  diaPorExtenso,
  fimDaSemana,
  foraDaFaixa,
  inicioDaSemana,
  limitarNaFaixa,
  mesmoMes,
  semanasDoMes,
  somarMeses,
  tituloDoMes,
} from '@medicore/dominio/utils/entrada-data';
import { somarDias } from '@medicore/dominio/utils/datas';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '../../../utils/cn';

const LARGURA = 296;
const ALTURA = 372;

interface Props {
  valor: string | null;
  min?: string;
  max?: string;
  /** O campo: o calendário abre embaixo dele (ou em cima, sem espaço). */
  ancora: RefObject<HTMLElement | null>;
  aoEscolher: (dia: string) => void;
  aoFechar: (devolverFoco: boolean) => void;
}

function posicao(ancora: HTMLElement | null) {
  const r = ancora?.getBoundingClientRect();
  if (!r) return { top: 8, left: 8 };
  const left = Math.max(8, Math.min(r.left, window.innerWidth - LARGURA - 8));
  const cabeEmbaixo = window.innerHeight - r.bottom >= ALTURA + 8 || r.top < ALTURA + 8;
  return { top: cabeEmbaixo ? r.bottom + 4 : r.top - ALTURA - 4, left };
}

export default function Calendario({ valor, min, max, ancora, aoEscolher, aoFechar }: Props) {
  const idTitulo = useId();
  const idInstrucoes = useId();
  const [foco, setFoco] = useState(() => limitarNaFaixa(valor ?? hojeNoFuso(), min, max));
  const [lugar, setLugar] = useState(() => posicao(ancora.current));
  const raiz = useRef<HTMLDivElement>(null);
  const focarDia = useRef(true);
  const hoje = hojeNoFuso();

  // Acompanha o campo quando a página (ou o diálogo) rola ou muda de tamanho.
  useEffect(() => {
    const mover = () => setLugar(posicao(ancora.current));
    window.addEventListener('resize', mover);
    window.addEventListener('scroll', mover, true);
    return () => {
      window.removeEventListener('resize', mover);
      window.removeEventListener('scroll', mover, true);
    };
  }, [ancora]);

  // Clique fora fecha (o botão do campo já alterna sozinho).
  useEffect(() => {
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (!raiz.current?.contains(alvo) && !ancora.current?.contains(alvo)) aoFechar(false);
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [ancora, aoFechar]);

  // Esc e Tab tratados aqui, antes do diálogo em volta (que fecharia ou levaria o foco embora).
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        aoFechar(true);
      } else if (e.key === 'Tab') {
        const lista = Array.from(
          el.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"])'),
        );
        const i = lista.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        e.stopPropagation();
        const proximo = lista[(i + (e.shiftKey ? -1 : 1) + lista.length) % lista.length];
        proximo?.focus();
      }
    };
    el.addEventListener('keydown', aoTeclar);
    return () => el.removeEventListener('keydown', aoTeclar);
  }, [aoFechar]);

  useLayoutEffect(() => {
    if (!focarDia.current) return;
    raiz.current?.querySelector<HTMLElement>(`[data-dia="${foco}"]`)?.focus();
  }, [foco]);

  const irPara = (dia: string, comFoco = true) => {
    focarDia.current = comFoco;
    const destino = limitarNaFaixa(dia, min, max);
    // Já no limite da faixa: o foco volta para ele (não fica num dia fora da faixa).
    if (destino === foco && comFoco)
      raiz.current?.querySelector<HTMLElement>(`[data-dia="${destino}"]`)?.focus();
    setFoco(destino);
  };

  function aoTeclarNoDia(e: React.KeyboardEvent, dia: string) {
    const mapa: Record<string, () => string> = {
      ArrowLeft: () => somarDias(dia, -1),
      ArrowRight: () => somarDias(dia, 1),
      ArrowUp: () => somarDias(dia, -7),
      ArrowDown: () => somarDias(dia, 7),
      PageUp: () => somarMeses(dia, e.shiftKey ? -12 : -1),
      PageDown: () => somarMeses(dia, e.shiftKey ? 12 : 1),
      Home: () => inicioDaSemana(dia),
      End: () => fimDaSemana(dia),
    };
    const destino = mapa[e.key];
    if (!destino) return;
    e.preventDefault();
    irPara(destino());
  }

  const botaoCabecalho =
    'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-bg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none';

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      aria-describedby={idInstrucoes}
      style={{ top: lugar.top, left: lugar.left, width: LARGURA }}
      className="fixed z-[60] rounded-lg border border-border bg-card p-3 text-text shadow-xl"
    >
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          className={botaoCabecalho}
          aria-label={tcd.anoAnterior}
          onClick={() => irPara(somarMeses(foco, -12), false)}
        >
          <ChevronsLeft size={17} aria-hidden />
        </button>
        <button
          type="button"
          className={botaoCabecalho}
          aria-label={tcd.mesAnterior}
          onClick={() => irPara(somarMeses(foco, -1), false)}
        >
          <ChevronLeft size={17} aria-hidden />
        </button>
        <h2
          id={idTitulo}
          aria-live="polite"
          className="flex-1 text-center text-[13.5px] font-semibold whitespace-nowrap first-letter:uppercase"
        >
          {tituloDoMes(foco)}
        </h2>
        <button
          type="button"
          className={botaoCabecalho}
          aria-label={tcd.proximoMes}
          onClick={() => irPara(somarMeses(foco, 1), false)}
        >
          <ChevronRight size={17} aria-hidden />
        </button>
        <button
          type="button"
          className={botaoCabecalho}
          aria-label={tcd.proximoAno}
          onClick={() => irPara(somarMeses(foco, 12), false)}
        >
          <ChevronsRight size={17} aria-hidden />
        </button>
      </div>
      <p id={idInstrucoes} className="sr-only">
        {tcd.instrucoes}
      </p>
      <table role="grid" aria-labelledby={idTitulo} className="w-full border-collapse">
        <thead>
          <tr>
            {tcd.diasCurtos.map((d, i) => (
              <th
                key={i}
                scope="col"
                abbr={tcd.diasLongos[i]}
                className="pb-1 text-[12px] font-medium text-text-muted"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanasDoMes(foco).map((semana) => (
            <tr key={semana[0]}>
              {semana.map((dia) => {
                const fora = foraDaFaixa(dia, min, max);
                const escolhido = dia === valor;
                const doMes = mesmoMes(dia, foco);
                return (
                  <td key={dia} className="p-0.5 text-center" aria-selected={escolhido}>
                    <button
                      type="button"
                      data-dia={dia}
                      tabIndex={dia === foco ? 0 : -1}
                      aria-label={diaPorExtenso(dia)}
                      aria-disabled={fora || undefined}
                      aria-current={dia === hoje ? 'date' : undefined}
                      onMouseDown={(e) => fora && e.preventDefault()}
                      onClick={() => !fora && aoEscolher(dia)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && fora) e.preventDefault();
                        else aoTeclarNoDia(e, dia);
                      }}
                      onFocus={() => dia !== foco && !fora && irPara(dia)}
                      className={cn(
                        'inline-flex size-9 items-center justify-center rounded-md text-[13.5px] tabular-nums',
                        'hover:bg-bg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                        !doMes && 'text-text-muted',
                        dia === hoje && 'font-bold underline underline-offset-4',
                        escolhido && 'bg-primary text-on-primary hover:bg-primary',
                        fora && 'cursor-not-allowed line-through opacity-50 hover:bg-transparent',
                      )}
                    >
                      {Number(dia.slice(8))}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        <button
          type="button"
          disabled={foraDaFaixa(hoje, min, max)}
          onClick={() => aoEscolher(hoje)}
          className="rounded-md px-2.5 py-1.5 text-[13.5px] font-medium text-primary hover:bg-bg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
        >
          {tcd.hoje}
        </button>
        <button
          type="button"
          aria-label={tcd.fechar}
          onClick={() => aoFechar(true)}
          className={botaoCabecalho}
        >
          <X size={17} aria-hidden />
        </button>
      </div>
    </div>
  );
}
