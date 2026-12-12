/**
 * Fase 37 (BL-44.2, BL-44.3) — O sino do cabeçalho: o número de não lidas no nome do botão, o painel
 * com as 10 mais recentes (abre e fecha como um "disclosure": Esc e clique fora fecham e o foco
 * volta ao botão), "Marcar todas como lidas" e "Ver todas". As novas de alta prioridade são
 * anunciadas uma vez (aria-live). Carregado depois da primeira pintura (fora do pacote inicial).
 */
import { tn } from '@medicore/dominio/i18n/pt-BR/notificacoes';
import { agora } from '@medicore/dominio/utils/relogio';
import { Bell } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { avisarMudancaNotificacoes, useNotificacoes } from '../../hooks/useNotificacoes';
import { marcarLidas } from '../../services/notificacoes';
import { lerPreferenciasLocais } from '../perfil/preferencias-locais';
import { ItemNotificacao } from './ItemNotificacao';
import { MAXIMO_NO_PAINEL, ordenarParaPainel } from './ordem';
import { pedeSom, tocarAviso } from './som';

export default function SinoNotificacoes({ classeBotao }: { classeBotao: string }) {
  const { data } = useNotificacoes();
  const [aberto, setAberto] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const idPainel = useId();
  const botao = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const vistas = useRef<Set<string> | null>(null);
  const naoLidas = data?.naoLidas ?? 0;

  // Anuncia uma vez as novas de alta prioridade (não na primeira carga). Fase 42 (BL-06.3): com
  // a preferência ligada, o vermelho novo e o pedido de leito novo também tocam um aviso.
  useEffect(() => {
    if (!data) return;
    const altas = data.itens.filter((n) => n.prioridade === 'alta' && !n.lida);
    if (vistas.current) {
      const nova = altas.find((n) => !vistas.current!.has(n.chave));
      if (nova) setAnuncio(tn.nova(nova.titulo));
      const comSom = data.itens.some(
        (n) => !n.lida && pedeSom(n.chave) && !vistas.current!.has(n.chave),
      );
      if (comSom && lerPreferenciasLocais().somAlertas) tocarAviso();
    }
    vistas.current = new Set([...(vistas.current ?? []), ...data.itens.map((n) => n.chave)]);
  }, [data]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  const marcar = async (entrada: Parameters<typeof marcarLidas>[0]) => {
    try {
      await marcarLidas(entrada);
    } finally {
      avisarMudancaNotificacoes();
    }
  };

  const itens = ordenarParaPainel(data?.itens ?? []).slice(0, MAXIMO_NO_PAINEL);
  const momento = agora();

  return (
    <div ref={caixa} className="relative">
      <button
        ref={botao}
        type="button"
        aria-label={tn.botao(naoLidas)}
        title={tn.titulo}
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={() => setAberto((a) => !a)}
        className={classeBotao}
      >
        <Bell size={19} aria-hidden />
        {naoLidas > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -right-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-danger-bg px-1 text-[11px] leading-5 font-bold text-danger ring-2 ring-card"
          >
            {naoLidas}
          </span>
        )}
      </button>
      <div aria-live="polite" className="sr-only">
        {anuncio}
      </div>
      <section
        id={idPainel}
        aria-label={tn.painelRotulo}
        hidden={!aberto}
        className="fixed inset-x-4 top-20 z-40 rounded-[var(--radius-card)] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[22rem] border border-border bg-card p-2 shadow-lg"
      >
        {/* Fechado, o painel fica vazio (o botão aponta para ele com aria-controls). */}
        {aberto && (
          <>
            <header className="flex items-center justify-between gap-2 px-2 py-1.5">
              <h2 className="text-[15px] font-semibold">{tn.titulo}</h2>
              {naoLidas > 0 && (
                <button
                  type="button"
                  onClick={() => void marcar({ todas: true })}
                  className="rounded text-[12.5px] font-medium text-on-primary-light hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  {tn.marcarTodas}
                </button>
              )}
            </header>
            {itens.length === 0 ? (
              <p className="px-3 py-4 text-[13.5px] text-text-muted">
                {data ? tn.vazio : tn.carregando}
              </p>
            ) : (
              <ul className="max-h-[60vh] space-y-0.5 overflow-y-auto">
                {itens.map((n) => (
                  <li key={n.chave}>
                    <ItemNotificacao
                      n={n}
                      momento={momento}
                      aoAbrir={() => {
                        setAberto(false);
                        if (!n.lida) void marcar({ chaves: [n.chave] });
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-1 border-t border-border px-2 pt-2 pb-1">
              <Link
                to="/notificacoes"
                onClick={() => setAberto(false)}
                className="text-[13px] font-medium text-on-primary-light hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {tn.verTodas}
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
