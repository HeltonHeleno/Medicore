/**
 * Configurações (Fase 38, BL-50): um lugar só para administrar. Abas: Parâmetros (Administrador
 * altera, Gestão lê), Histórico, Feriados (bloqueios do hospital todo), Usuários (Fase 28) e
 * Auditoria (Fase 29), Convênios e Procedimentos (Fase 45, BL-14), Importação (Fase 47, BL-16),
 * Painéis de chamada (Fase 50, BL-31) e o atalho para a Estrutura
 * hospitalar (Fase 34). Cada aba aparece só para
 * quem pode usá-la; sem login (modo navegador), todas menos Usuários e Auditoria.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcf } from '@medicore/dominio/i18n/pt-BR/configuracoes';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { tim } from '@medicore/dominio/i18n/pt-BR/importacao';
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AbasModulo } from '../components/ui/AbasModulo';
import { EmptyState } from '../components/ui/EmptyState';
import { CabecalhoPagina } from '../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../components/ui/Skeleton';
import { usePode } from '../hooks/useSessao';
import { COM_LOGIN } from '../services/acesso';

const Parametros = lazy(() => import('./configuracoes/Parametros'));
const HistoricoParametros = lazy(() => import('./configuracoes/HistoricoParametros'));
const Feriados = lazy(() => import('./configuracoes/Feriados'));
const Convenios = lazy(() => import('./configuracoes/Convenios'));
const Procedimentos = lazy(() => import('./configuracoes/Procedimentos'));
const Importacao = lazy(() => import('./configuracoes/Importacao'));
const PaineisChamada = lazy(() => import('./configuracoes/PaineisChamada'));
const Usuarios = lazy(() => import('./acesso/Usuarios'));
const Auditoria = lazy(() => import('./acesso/Auditoria'));

type Aba =
  | 'parametros'
  | 'historico'
  | 'feriados'
  | 'convenios'
  | 'procedimentos'
  | 'importacao'
  | 'paineis'
  | 'usuarios'
  | 'auditoria';
const PAGINAS = {
  parametros: Parametros,
  historico: HistoricoParametros,
  feriados: Feriados,
  convenios: Convenios,
  procedimentos: Procedimentos,
  importacao: Importacao,
  paineis: PaineisChamada,
  usuarios: Usuarios,
  auditoria: Auditoria,
} satisfies Record<Aba, unknown>;

const ROTULOS: Record<Aba, string> = {
  ...tcf.abas,
  convenios: tcv.aba,
  procedimentos: tcv.abaProcedimentos,
  importacao: tim.aba,
  paineis: tpc.aba,
};

const destino = (aba: Aba, primeira: boolean) =>
  primeira ? '/configuracoes' : `/configuracoes?aba=${aba}`;

export default function Configuracoes() {
  const podeFazer = usePode();
  const [busca] = useSearchParams();
  const permitidas = (
    [
      ['parametros', podeFazer('parametros.ver')],
      ['historico', podeFazer('parametros.ver')],
      ['feriados', podeFazer('medicos.editar')],
      ['convenios', podeFazer('convenios.editar')],
      ['procedimentos', podeFazer('convenios.editar')],
      ['importacao', podeFazer('cadastros.importar')],
      // Fase 50 (BL-31.1): as TVs do painel de chamada (no navegador, só o atalho).
      ['paineis', podeFazer('usuarios.administrar')],
      ['usuarios', COM_LOGIN && podeFazer('usuarios.administrar')],
      ['auditoria', COM_LOGIN && podeFazer('auditoria.ver')],
    ] as const
  )
    .filter(([, pode]) => pode)
    .map(([aba]) => aba as Aba);

  if (permitidas.length === 0) {
    return (
      <>
        <CabecalhoPagina titulo={t.menu.configuracoes} />
        <EmptyState mensagem={tcf.semPermissao} />
      </>
    );
  }

  const pedida = busca.get('aba') as Aba | null;
  const aba = pedida && permitidas.includes(pedida) ? pedida : permitidas[0]!;
  const abas = [
    ...permitidas.map((a, i) => ({ rotulo: ROTULOS[a], para: destino(a, i === 0) })),
    ...(podeFazer('estrutura.editar')
      ? [{ rotulo: tcf.abas.estrutura, para: '/leitos/estrutura' }]
      : []),
  ];
  const Pagina = PAGINAS[aba];
  return (
    <div className="space-y-4">
      {abas.length > 1 && <AbasModulo rotulo={t.menu.configuracoes} abas={abas} />}
      <Suspense
        fallback={
          <div aria-busy="true">
            <SkeletonLinhas linhas={6} />
          </div>
        }
      >
        <Pagina />
      </Suspense>
    </div>
  );
}
