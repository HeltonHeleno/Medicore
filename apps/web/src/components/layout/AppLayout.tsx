import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAnunciarRota } from '../../hooks/useAnunciarRota';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useSessao } from '../../hooks/useSessao';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { ConfirmacaoProvider } from '../ui/feedback/DialogoConfirmacao';
import { ToastProvider } from '../ui/feedback/ToastProvider';
import { AvisoServidor } from './AvisoServidor';
import { FaixaTempoReal } from './FaixaTempoReal';
import { BannerDemonstracao } from './BannerDemonstracao';
import { Header } from './Header';
import { MobileDrawer } from './MobileDrawer';
import { Sidebar } from './Sidebar';

/** Estrutura geral: sidebar fixa (desktop) ou drawer (mobile), cabeçalho e conteúdo. */
export function AppLayout() {
  const [menuAberto, setMenuAberto] = useState(false);
  const botaoMenuRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  useDocumentTitle();
  const anuncioRota = useAnunciarRota();
  const navegar = useNavigate();
  const prefsDaConta = useSessao()?.usuario.preferencias;
  const chavePrefs = prefsDaConta ? JSON.stringify(prefsDaConta) : '';

  // Fase 39 (BL-51.4): no modo API, as preferências vêm da conta (valem em outro navegador).
  useEffect(() => {
    if (!prefsDaConta) return;
    void import('../perfil/preferencias-locais')
      .then((m) => m.sincronizarComConta(prefsDaConta))
      .catch(() => undefined);
    // A chave em texto evita reaplicar quando a sessão é recarregada sem mudança.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chavePrefs]);

  // Fase 39: a página inicial preferida, na primeira abertura do Painel nesta aba.
  useEffect(() => {
    const caminho = pathname;
    void import('../perfil/preferencias-locais')
      .then((m) => {
        const destino = m.destinoInicial(caminho, prefsDaConta ?? m.lerPreferenciasLocais());
        // Só se a pessoa ainda não saiu do Painel enquanto o módulo chegava.
        if (destino && window.location.pathname === caminho) navegar(destino, { replace: true });
      })
      .catch(() => undefined);
    // Só na montagem: depois, o Painel abre normalmente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fase 38 (BL-50, R-CF2): os parâmetros em vigor passam a valer nas telas depois da primeira
  // pintura (carregados sob demanda, fora do pacote inicial). Sem eles, valem os padrões.
  useEffect(() => {
    void import('../../services/parametros')
      .then((m) => m.carregarParametros())
      .catch(() => undefined);
  }, []);

  const fecharMenu = useCallback(() => {
    setMenuAberto(false);
    botaoMenuRef.current?.focus();
  }, []);

  // Fecha o drawer em qualquer troca de rota (ex.: voltar do navegador).
  const [rotaAnterior, setRotaAnterior] = useState(pathname);
  if (pathname !== rotaAnterior) {
    setRotaAnterior(pathname);
    setMenuAberto(false);
  }

  return (
    <ToastProvider>
      <ConfirmacaoProvider>
        <div className="min-h-screen lg:grid lg:grid-cols-[205px_minmax(0,1fr)] print:block">
          <a
            href="#conteudo"
            className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-2"
          >
            {t.app.pularParaConteudo}
          </a>

          <aside className="hidden bg-sidebar lg:block print:hidden">
            <div className="sticky top-0 h-screen">
              <Sidebar className="overflow-y-auto" />
            </div>
          </aside>

          <MobileDrawer aberto={menuAberto} aoFechar={fecharMenu} />

          <div className="flex min-w-0 flex-col">
            <div className="print:hidden">
              <Header
                ref={botaoMenuRef}
                menuAberto={menuAberto}
                aoAbrirMenu={() => setMenuAberto(true)}
              />
            </div>
            <main
              id="conteudo"
              tabIndex={-1}
              className="flex-1 px-4 py-5 outline-none sm:px-6 lg:py-6"
            >
              <div className="print:hidden">
                <BannerDemonstracao />
                <AvisoServidor />
                <FaixaTempoReal />
              </div>
              <Outlet />
            </main>
          </div>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {anuncioRota}
          </p>
        </div>
      </ConfirmacaoProvider>
    </ToastProvider>
  );
}
