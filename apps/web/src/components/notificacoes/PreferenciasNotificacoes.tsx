/**
 * Preferências das notificações (Fase 37, BL-44.4): os grupos que a pessoa quer receber (os de
 * alta prioridade chegam sempre). Na página `/notificacoes` e em "Meu perfil" (Fase 39).
 */
import { tn } from '@medicore/dominio/i18n/pt-BR/notificacoes';
import type { GrupoNotificacao } from '@medicore/dominio/types';
import { useState } from 'react';
import { useAsync } from '../../hooks/useAsync';
import { avisarMudancaNotificacoes } from '../../hooks/useNotificacoes';
import { useToast } from '../../hooks/useToast';
import { obterPreferencias, salvarPreferencias } from '../../services/notificacoes';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Checkbox } from '../ui/form/Checkbox';
import { SkeletonLinhas } from '../ui/Skeleton';

export function PreferenciasNotificacoes({ grupos }: { grupos: GrupoNotificacao[] }) {
  const toast = useToast();
  const salvas = useAsync(() => obterPreferencias(), []);
  const [editados, setDesligados] = useState<GrupoNotificacao[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Até a pessoa mexer, valem as salvas.
  const desligados = editados ?? salvas.data?.desligados ?? null;

  const salvar = async () => {
    setSalvando(true);
    try {
      await salvarPreferencias({ desligados: desligados ?? [] });
      avisarMudancaNotificacoes();
      toast.sucesso(tn.preferencias.salvas);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Card titulo={tn.preferencias.titulo}>
      <p className="mb-3 text-[13.5px] text-text-muted">{tn.preferencias.descricao}</p>
      {grupos.length === 0 ? (
        <p className="text-[14px] text-text-muted">{tn.preferencias.semGrupos}</p>
      ) : desligados === null ? (
        <div aria-busy="true">
          <SkeletonLinhas linhas={3} />
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {grupos.map((g) => (
              <li key={g}>
                <Checkbox
                  rotulo={tn.preferencias.grupoRotulo(tn.grupos[g])}
                  checked={!desligados.includes(g)}
                  onChange={(e) =>
                    setDesligados(
                      e.target.checked ? desligados.filter((x) => x !== g) : [...desligados, g],
                    )
                  }
                />
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Button onClick={() => void salvar()} disabled={salvando}>
              {tn.preferencias.salvar}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
