/**
 * /notificacoes (Fase 37, BL-44.2–44.4) — Todas as notificações do perfil (com o filtro "Não
 * lidas"), "Marcar todas como lidas" e as preferências: os grupos que a pessoa quer receber (os de
 * alta prioridade chegam sempre). A Fase 39 leva as preferências também para "Meu perfil".
 */
import { tn } from '@medicore/dominio/i18n/pt-BR/notificacoes';
import { gruposDosPerfis } from '@medicore/dominio/utils/notificacoes';
import { GRUPOS_NOTIFICACAO } from '@medicore/dominio/types/notificacao';
import { agora } from '@medicore/dominio/utils/relogio';
import { CheckCheck } from 'lucide-react';
import { ItemNotificacao } from '../components/notificacoes/ItemNotificacao';
import { PreferenciasNotificacoes } from '../components/notificacoes/PreferenciasNotificacoes';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { CabecalhoPagina } from '../components/ui/lista/CabecalhoPagina';
import { PriorityBadge } from '../components/ui/PriorityBadge';
import { SkeletonLinhas } from '../components/ui/Skeleton';
import { useFiltrosUrl } from '../hooks/useFiltrosUrl';
import { avisarMudancaNotificacoes, useNotificacoes } from '../hooks/useNotificacoes';
import { useSessao } from '../hooks/useSessao';
import { useToast } from '../hooks/useToast';
import { COM_LOGIN } from '../services/acesso';
import { marcarLidas } from '../services/notificacoes';

export default function Notificacoes() {
  const sessao = useSessao();
  const toast = useToast();
  const { filtros, definir } = useFiltrosUrl({ mostrar: 'todas' });
  const estado = useNotificacoes();
  const grupos = COM_LOGIN
    ? gruposDosPerfis(sessao?.usuario.perfis ?? [])
    : [...GRUPOS_NOTIFICACAO];
  const soNaoLidas = filtros.mostrar === 'nao-lidas';
  const itens = (estado.data?.itens ?? []).filter((n) => !soNaoLidas || !n.lida);
  const naoLidas = estado.data?.naoLidas ?? 0;
  const momento = agora();

  const marcar = async (entrada: Parameters<typeof marcarLidas>[0], aviso?: string) => {
    try {
      await marcarLidas(entrada);
      if (aviso) toast.sucesso(aviso);
    } finally {
      avisarMudancaNotificacoes();
    }
  };

  return (
    <>
      <CabecalhoPagina
        titulo={tn.titulo}
        descricao={tn.descricao}
        acoes={
          <Button
            variante="contorno"
            iconeEsquerda={<CheckCheck size={17} />}
            disabled={naoLidas === 0}
            onClick={() => void marcar({ todas: true }, tn.marcadas)}
          >
            {tn.marcarTodas}
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <div role="group" aria-label={tn.filtroRotulo} className="mb-3 flex gap-2">
            {(
              [
                ['todas', tn.filtros.todas],
                ['nao-lidas', `${tn.filtros.naoLidas} (${naoLidas})`],
              ] as const
            ).map(([valor, rotulo]) => (
              <Button
                key={valor}
                tamanho="sm"
                variante={filtros.mostrar === valor ? 'primario' : 'contorno'}
                aria-pressed={filtros.mostrar === valor}
                onClick={() => definir({ mostrar: valor })}
              >
                {rotulo}
              </Button>
            ))}
          </div>
          {estado.carregando ? (
            <div aria-busy="true">
              <SkeletonLinhas linhas={5} />
            </div>
          ) : estado.erro ? (
            <ErrorState
              erro={estado.erro}
              mensagem={tn.falha}
              aoTentarNovamente={estado.recarregar}
            />
          ) : itens.length === 0 ? (
            <EmptyState mensagem={soNaoLidas ? tn.vazioNaoLidas : tn.vazio} />
          ) : (
            <ul aria-label={tn.titulo} className="divide-y divide-border">
              {itens.map((n) => (
                <li key={n.chave} className="flex items-start gap-2 py-1">
                  <div className="min-w-0 flex-1">
                    <ItemNotificacao
                      n={n}
                      momento={momento}
                      aoAbrir={() => {
                        if (!n.lida) void marcar({ chaves: [n.chave] });
                      }}
                    />
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 pt-2 text-[12px] text-text-muted">
                    <PriorityBadge prioridade={n.prioridade} className="px-0 py-0" />
                    <span>{tn.grupos[n.grupo]}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <PreferenciasNotificacoes grupos={grupos} />
      </div>
    </>
  );
}
