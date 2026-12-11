/**
 * /perfil — Meu perfil (Fase 39, BL-51). Com login: dados e foto, senha, segundo fator, sessões
 * abertas, preferências (na conta) e avisos. Sem login (modo navegador): as preferências deste
 * navegador e os avisos.
 */
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import type { PerfilUsuario } from '@medicore/dominio/types';
import { GRUPOS_NOTIFICACAO } from '@medicore/dominio/types/notificacao';
import { gruposDosPerfis } from '@medicore/dominio/utils/notificacoes';
import { useState } from 'react';
import { PreferenciasNotificacoes } from '../components/notificacoes/PreferenciasNotificacoes';
import { CartaoDados } from '../components/perfil/CartaoDados';
import { CartaoMfa } from '../components/perfil/CartaoMfa';
import { CartaoPreferencias } from '../components/perfil/CartaoPreferencias';
import { CartaoSenha } from '../components/perfil/CartaoSenha';
import { CartaoSessoes } from '../components/perfil/CartaoSessoes';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/EmptyState';
import { CabecalhoPagina } from '../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../components/ui/Skeleton';
import { useAsync } from '../hooks/useAsync';
import { COM_LOGIN } from '../services/acesso';
import { obterPerfil, obterPreferencias } from '../services/perfil';

function SemLogin() {
  const prefs = useAsync(() => obterPreferencias(), []);
  return (
    <>
      <p role="note" className="rounded-md bg-card px-4 py-3 text-[13.5px] text-text-muted">
        {tpf.semLogin}
      </p>
      {prefs.data && <CartaoPreferencias iniciais={prefs.data} />}
      <PreferenciasNotificacoes grupos={[...GRUPOS_NOTIFICACAO]} />
    </>
  );
}

function ComLogin() {
  const [versao, setVersao] = useState(0);
  const dados = useAsync(() => obterPerfil(), [versao]);
  const [atual, setAtual] = useState<PerfilUsuario | null>(null);
  const perfil = atual && dados.data && atual.id === dados.data.id ? atual : dados.data;
  const recarregar = () => {
    setAtual(null);
    setVersao((v) => v + 1);
  };

  if (!perfil) {
    return dados.erro ? (
      <Card>
        <ErrorState erro={dados.erro} mensagem={tpf.falha} aoTentarNovamente={dados.recarregar} />
      </Card>
    ) : (
      <Card>
        <div aria-busy="true" aria-label={tpf.carregando}>
          <SkeletonLinhas linhas={6} />
        </div>
      </Card>
    );
  }
  return (
    <>
      {perfil.demonstracao && (
        <p role="note" className="rounded-md bg-card px-4 py-3 text-[13.5px] text-text-muted">
          {tpf.demonstracao}
        </p>
      )}
      <CartaoDados key={`d${versao}`} perfil={perfil} aoMudar={setAtual} />
      {!perfil.demonstracao && (
        <div className="grid gap-5 xl:grid-cols-2">
          <CartaoSenha email={perfil.email} aoTrocar={recarregar} />
          <CartaoMfa perfil={perfil} aoMudar={recarregar} />
        </div>
      )}
      <CartaoSessoes versao={versao} />
      <CartaoPreferencias key={`p${versao}`} iniciais={perfil.preferencias} />
      <PreferenciasNotificacoes grupos={gruposDosPerfis(perfil.perfis)} />
    </>
  );
}

export default function Perfil() {
  return (
    <div className="space-y-5">
      <CabecalhoPagina titulo={tpf.titulo} descricao={tpf.descricao} />
      {COM_LOGIN ? <ComLogin /> : <SemLogin />}
    </div>
  );
}
