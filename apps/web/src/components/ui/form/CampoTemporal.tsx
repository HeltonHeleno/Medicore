/**
 * Fase 40 (BL-17, D44) — Campos de data (`dd/mm/aaaa`), hora (`hh:mm`, 24 h) e data e hora, no
 * lugar dos campos nativos (que mudam de formato com o idioma do navegador).
 *
 * - O valor continua o dos campos nativos: `AAAA-MM-DD`, `HH:mm` e `AAAA-MM-DDTHH:mm`.
 * - Digitar só números: as barras e os dois-pontos entram sozinhos. Colar `2026-11-23` também vale.
 * - Enquanto o texto não forma uma data válida, o valor não muda — exceto com `parcial` (os
 *   formulários): aí o texto vai como está, e a validação do formulário mostra o erro.
 * - O calendário (data e data e hora) é um diálogo carregado sob demanda.
 */
import { tcd } from '@medicore/dominio/i18n/pt-BR/campo-data';
import {
  dataBrParaIso,
  dataHoraBrParaIso,
  horaValida,
  isoParaDataBr,
  isoParaDataHoraBr,
  mascararData,
  mascararDataHora,
  mascararHora,
} from '@medicore/dominio/utils/entrada-data';
import { posicaoAposDigitos } from '@medicore/dominio/utils/mascaras';
import { CalendarDays } from 'lucide-react';
import {
  lazy,
  Suspense,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from 'react';
import { cn } from '../../../utils/cn';
import { usePropsDoCampo } from './campoContexto';
import { classesControle, classesSomenteLeitura } from './estilos';

const Calendario = lazy(() => import('./Calendario'));

interface Formato {
  mascarar: (t: string) => string;
  /** Texto completo → valor (ou `null`). */
  paraValor: (t: string) => string | null;
  /** Valor → texto. */
  deValor: (v: string) => string;
  placeholder: string;
  ajuda: string;
  tamanho: number;
  calendario: boolean;
}

const FORMATOS = {
  data: {
    mascarar: mascararData,
    paraValor: dataBrParaIso,
    deValor: isoParaDataBr,
    placeholder: tcd.formatoData,
    ajuda: tcd.ajudaData,
    tamanho: 10,
    calendario: true,
  },
  hora: {
    mascarar: mascararHora,
    paraValor: (t: string) => (horaValida(t) ? t : null),
    deValor: (v: string) => v,
    placeholder: tcd.formatoHora,
    ajuda: tcd.ajudaHora,
    tamanho: 5,
    calendario: false,
  },
  dataHora: {
    mascarar: mascararDataHora,
    paraValor: dataHoraBrParaIso,
    deValor: isoParaDataHoraBr,
    placeholder: tcd.formatoDataHora,
    ajuda: tcd.ajudaDataHora,
    tamanho: 16,
    calendario: true,
  },
} satisfies Record<string, Formato>;

export interface PropsCampoTemporal {
  /** `AAAA-MM-DD`, `HH:mm` ou `AAAA-MM-DDTHH:mm` (ou o texto incompleto, nos formulários). */
  valor: string | undefined | null;
  aoMudar: (valor: string) => void;
  aoSair?: () => void;
  /** Faixa do calendário (`AAAA-MM-DD`); a regra continua no esquema do formulário. */
  min?: string;
  max?: string;
  /** Entrega o texto incompleto também (para a validação do formulário apontar o erro). */
  parcial?: boolean;
  name?: string;
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  'aria-label'?: string;
  /** Fora de um `Campo` (ex.: a grade de horários do médico). */
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  ref?: Ref<HTMLInputElement>;
}

function CampoTemporal({
  formato,
  valor,
  aoMudar,
  aoSair,
  min,
  max,
  parcial,
  name,
  id,
  disabled,
  readOnly,
  className,
  ref,
  'aria-describedby': descritoPor,
  ...resto
}: PropsCampoTemporal & { formato: Formato }) {
  const acessiveis = usePropsDoCampo();
  const idAjuda = useId();
  const valorAtual = valor ?? '';
  const [texto, setTexto] = useState(() => formato.deValor(valorAtual));
  const [visto, setVisto] = useState(valorAtual);
  const [aberto, setAberto] = useState(false);
  const elemento = useRef<HTMLInputElement | null>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const embrulho = useRef<HTMLDivElement>(null);
  const cursor = useRef<number | null>(null);

  // O valor mudou de fora (reiniciar o formulário, o calendário, outra tela): mostra o novo.
  if (valorAtual !== visto) {
    setVisto(valorAtual);
    const doTexto = texto === '' ? '' : (formato.paraValor(texto) ?? (parcial ? texto : null));
    if (doTexto !== valorAtual) setTexto(formato.deValor(valorAtual));
  }

  useLayoutEffect(() => {
    const el = elemento.current;
    if (cursor.current === null || !el || document.activeElement !== el) return;
    el.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  });

  function emitir(novo: string) {
    const v = novo === '' ? '' : formato.paraValor(novo);
    const saida = v ?? (parcial ? novo : null);
    if (saida === null) return;
    setVisto(saida);
    if (saida !== valorAtual) aoMudar(saida);
  }

  function aoDigitar(e: ChangeEvent<HTMLInputElement>) {
    const bruto = e.target.value;
    const pos = e.target.selectionStart ?? bruto.length;
    const novo = formato.mascarar(bruto);
    // O cursor fica depois do mesmo número de dígitos (as barras não contam).
    const digitosAntes = bruto.slice(0, pos).replace(/\D/g, '').length;
    cursor.current = /^\d{4}-/.test(bruto) ? novo.length : posicaoAposDigitos(novo, digitosAntes);
    setTexto(novo);
    emitir(novo);
  }

  function escolherDia(dia: string) {
    let novo = isoParaDataBr(dia);
    if (formato === FORMATOS.dataHora) {
      const hora = texto.split(/\s+/)[1] ?? '';
      novo = `${novo} ${hora}`.trim();
      if (!hora) novo += ' ';
    }
    setTexto(novo);
    emitir(novo.trim());
    setAberto(false);
    elemento.current?.focus();
  }

  const diaDoTexto = dataBrParaIso(texto.slice(0, 10));
  const descritores = [acessiveis['aria-describedby'], descritoPor, idAjuda]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={embrulho} className="relative">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        placeholder={formato.placeholder}
        maxLength={formato.tamanho + 1}
        className={cn(
          classesControle,
          classesSomenteLeitura,
          'tabular-nums',
          formato.calendario && 'pr-11',
          className,
        )}
        {...acessiveis}
        {...(id ? { id } : {})}
        aria-describedby={descritores}
        name={name}
        value={texto}
        disabled={disabled}
        readOnly={readOnly}
        onChange={aoDigitar}
        onBlur={() => {
          // Espaço no fim (dia escolhido sem hora) não conta.
          if (texto !== texto.trimEnd()) setTexto(texto.trimEnd());
          aoSair?.();
        }}
        ref={(el) => {
          elemento.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) (ref as { current: HTMLInputElement | null }).current = el;
        }}
        {...resto}
      />
      <span id={idAjuda} className="sr-only">
        {formato.ajuda}
      </span>
      {formato.calendario && !readOnly && (
        <button
          ref={botaoRef}
          type="button"
          disabled={disabled}
          aria-label={tcd.abrirCalendario}
          aria-haspopup="dialog"
          aria-expanded={aberto}
          onClick={() => setAberto((a) => !a)}
          className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-text-muted hover:bg-bg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
        >
          <CalendarDays size={18} aria-hidden />
        </button>
      )}
      {aberto && (
        <Suspense fallback={null}>
          <Calendario
            valor={diaDoTexto}
            min={min}
            max={max}
            ancora={embrulho}
            aoEscolher={escolherDia}
            aoFechar={(devolverFoco) => {
              setAberto(false);
              if (devolverFoco) botaoRef.current?.focus();
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

/** Data `dd/mm/aaaa`; valor `AAAA-MM-DD`. */
export const EntradaData = (p: PropsCampoTemporal) => (
  <CampoTemporal formato={FORMATOS.data} {...p} />
);
/** Hora `hh:mm` (24 h); valor `HH:mm`. */
export const EntradaHora = (p: Omit<PropsCampoTemporal, 'min' | 'max'>) => (
  <CampoTemporal formato={FORMATOS.hora} {...p} />
);
/** Data e hora `dd/mm/aaaa hh:mm`; valor `AAAA-MM-DDTHH:mm` (o mesmo do `datetime-local`). */
export const EntradaDataHora = (p: PropsCampoTemporal) => (
  <CampoTemporal formato={FORMATOS.dataHora} {...p} />
);
