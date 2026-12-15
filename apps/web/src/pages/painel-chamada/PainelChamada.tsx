/**
 * Fase 50 (BL-31, D53) — `/painel-chamada`: a TV da sala de espera da emergência, fora do layout e
 * sem login de pessoa. Mostra a chamada atual em destaque (número e sala, nunca o nome), as
 * anteriores e a espera média por cor; toca um aviso a cada chamada nova (depois de "Ativar o som").
 *
 * No modo API, a TV abre o link `/painel-chamada#<token>` uma vez: o token sai da URL na hora e
 * vira o cookie do painel (só as rotas do painel o recebem).
 */
import { ErroSessao } from '@medicore/dominio/erros';
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import type { PainelChamada as Dados } from '@medicore/dominio/types/painel-chamada';
import { horaDoInstante } from '@medicore/dominio/utils/datas';
import { agora } from '@medicore/dominio/utils/relogio';
import { Maximize, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeRisco } from '../../components/emergencia/BadgeRisco';
import { tocarAviso } from '../../components/notificacoes/som';
import {
  acompanharPainel,
  ligarPainel,
  obterPainelChamada,
  PAINEL_COM_TOKEN,
} from '../../services/painel-chamada';
import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../utils/cn';

type Estado = 'ligando' | 'pronto' | 'semToken' | 'tokenInvalido';

/** O token do link (`#…`), tirado da URL antes de qualquer outra coisa. */
function tokenDoLink(): string | null {
  const t = window.location.hash.slice(1);
  if (!t) return null;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return t;
}

export default function PainelChamada() {
  // Fora do layout: o tema (o salvo ou o do sistema) é aplicado aqui.
  useTheme();
  const [estado, setEstado] = useState<Estado>('ligando');
  const [dados, setDados] = useState<Dados | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [som, setSom] = useState(false);
  const [destaque, setDestaque] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const ultimaChave = useRef<string | null | undefined>(undefined);
  // Lido pelo `carregar` (fora do render); muda junto com `som`.
  const somRef = useRef(false);
  // O relógio do canto anda sozinho (os dados só mudam com uma chamada).
  const [, setTique] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTique((x) => x + 1), 15_000);
    return () => clearInterval(i);
  }, []);

  const carregar = useCallback(async () => {
    try {
      const d = await obterPainelChamada();
      setSemConexao(false);
      setDados(d);
      setEstado('pronto');
      const atual = d.chamadas[0];
      // A primeira leitura não anuncia (a chamada já estava na tela de antes).
      if (ultimaChave.current !== undefined && atual && atual.chave !== ultimaChave.current) {
        setAnuncio(tpc.anuncio(atual.numero, atual.sala));
        setDestaque(true);
        setTimeout(() => setDestaque(false), 8_000);
        if (somRef.current) tocarAviso();
      }
      ultimaChave.current = atual?.chave ?? null;
    } catch (e) {
      if (e instanceof ErroSessao)
        setEstado((s) => (s === 'ligando' ? 'semToken' : 'tokenInvalido'));
      else setSemConexao(true);
    }
  }, []);

  useEffect(() => {
    let parar: (() => void) | undefined;
    let vivo = true;
    (async () => {
      const token = PAINEL_COM_TOKEN ? tokenDoLink() : null;
      if (token) {
        try {
          await ligarPainel(token);
        } catch (e) {
          if (vivo) setEstado(e instanceof ErroSessao ? 'tokenInvalido' : 'semToken');
          return;
        }
      }
      if (!vivo) return;
      await carregar();
      parar = acompanharPainel(
        () => void carregar(),
        () => setEstado('tokenInvalido'),
      );
    })();
    return () => {
      vivo = false;
      parar?.();
    };
  }, [carregar]);

  if (estado !== 'pronto' || !dados) {
    const texto =
      estado === 'semToken'
        ? tpc.semToken
        : estado === 'tokenInvalido'
          ? tpc.tokenInvalido
          : tpc.ligando;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg p-8 text-text">
        <div className="max-w-2xl text-center">
          <h1 className="mb-4 text-[32px] font-bold">{tpc.titulo}</h1>
          <p role={estado === 'ligando' ? 'status' : 'alert'} className="text-[20px]">
            {texto}
          </p>
        </div>
      </main>
    );
  }

  const [atual, ...anteriores] = dados.chamadas;
  return (
    <main className="flex min-h-dvh flex-col gap-[2vh] bg-bg p-[3vh] text-text">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[clamp(20px,3.2vh,44px)] font-bold">{tpc.tituloTv}</h1>
        <div className="flex items-center gap-3">
          <span className="text-[clamp(20px,3.2vh,44px)] font-semibold tabular-nums">
            {horaDoInstante(agora())}
          </span>
          {!som && (
            <button
              type="button"
              title={tpc.ativarSomDica}
              onClick={() => {
                setSom(true);
                somRef.current = true;
                tocarAviso();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <Volume2 size={18} aria-hidden />
              {tpc.ativarSom}
            </button>
          )}
          {som && (
            <span className="inline-flex items-center gap-1.5 text-[14px] text-text-muted">
              <Volume2 size={16} aria-hidden />
              {tpc.somAtivo}
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              void document.documentElement.requestFullscreen?.().catch(() => undefined)
            }
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <Maximize size={18} aria-hidden />
            {tpc.telaCheia}
          </button>
        </div>
      </header>

      {semConexao && (
        <p role="status" className="rounded-lg border border-warning/50 px-4 py-2 text-[18px]">
          {tpc.semConexao}
        </p>
      )}
      <p aria-live="assertive" className="sr-only">
        {anuncio}
      </p>

      <section
        aria-labelledby="chamada-atual"
        className={cn(
          'flex flex-1 flex-col items-center justify-center rounded-2xl border-4 bg-card p-[3vh] text-center transition-colors',
          destaque ? 'border-primary' : 'border-border',
        )}
      >
        <h2
          id="chamada-atual"
          className="text-[clamp(20px,3.2vh,44px)] font-semibold text-text-muted"
        >
          {tpc.chamadaAtual}
        </h2>
        {atual ? (
          <>
            <p className="my-[2vh] text-[clamp(40px,min(18vh,19vw),260px)] leading-none font-black tracking-tight whitespace-nowrap tabular-nums">
              <span className="sr-only">{tpc.numero} </span>
              {atual.numero}
            </p>
            <p className="text-[clamp(24px,min(7vh,8vw),110px)] leading-tight font-bold">
              <span className="text-text-muted">{tpc.sala} </span>
              {atual.sala}
            </p>
          </>
        ) : (
          <p className="mt-4 text-[clamp(20px,3.2vh,44px)]">{tpc.semChamadas}</p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-[2vh] lg:grid-cols-2">
        <section
          aria-labelledby="anteriores"
          className="min-w-0 rounded-2xl border border-border bg-card p-[2vh]"
        >
          <h2 id="anteriores" className="mb-2 text-[clamp(20px,3.2vh,44px)] font-semibold">
            {tpc.anteriores}
          </h2>
          {anteriores.length === 0 ? (
            <p className="text-[clamp(20px,3.2vh,44px)] text-text-muted">—</p>
          ) : (
            <table className="w-full text-[clamp(20px,3.2vh,44px)]">
              <caption className="sr-only">{tpc.anteriores}</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">{tpc.numero}</th>
                  <th scope="col">{tpc.sala}</th>
                  <th scope="col">{tpc.hora}</th>
                </tr>
              </thead>
              <tbody>
                {anteriores.map((c) => (
                  <tr key={c.chave} className="border-t border-border first:border-t-0">
                    <td className="py-1 pr-3 font-bold whitespace-nowrap tabular-nums">
                      {c.numero}
                    </td>
                    <td className="py-1">{c.sala}</td>
                    <td className="py-1 text-right text-text-muted tabular-nums">
                      {horaDoInstante(c.em)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section
          aria-labelledby="espera"
          className="min-w-0 rounded-2xl border border-border bg-card p-[2vh]"
        >
          <h2 id="espera" className="text-[clamp(20px,3.2vh,44px)] font-semibold">
            {tpc.esperaTitulo}
          </h2>
          <p className="mb-2 text-[clamp(13px,1.8vh,22px)] text-text-muted">{tpc.esperaDica}</p>
          <ul className="grid gap-1.5">
            {dados.esperas.map((e) => (
              <li
                key={e.cor}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[clamp(20px,3.2vh,44px)]"
              >
                <BadgeRisco
                  risco={e.cor}
                  variante="curto"
                  className="text-[clamp(20px,3.2vh,44px)]"
                />
                <span className="ml-auto font-semibold whitespace-nowrap tabular-nums">
                  {e.mediaMin === null ? tpc.semEspera : tpc.esperaMin(e.mediaMin)}
                </span>
                <span className="text-right whitespace-nowrap text-text-muted tabular-nums sm:min-w-[9ch]">
                  {tpc.aguardando(e.aguardando)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-right text-[clamp(13px,1.8vh,22px)] text-text-muted">
            {tpc.atualizadoEm(horaDoInstante(dados.geradoEm))}
          </p>
        </section>
      </div>
    </main>
  );
}
