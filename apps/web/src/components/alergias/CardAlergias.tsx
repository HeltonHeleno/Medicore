import { Ban, ListChecks, Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import type { AlergiaPaciente, Paciente } from '@medicore/dominio/types';
import { situacaoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { dataDoInstante, formatarData } from '@medicore/dominio/utils/datas';
import { useToast } from '../../hooks/useToast';
import { marcarSemAlergias } from '../../services/alergias';
import { SePode } from '../acesso/SePode';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DialogoAlergia } from './DialogoAlergia';
import { DialogoInativarAlergia } from './DialogoInativarAlergia';
import { DialogoRevisarAlergias } from './DialogoRevisarAlergias';

const data = (iso: string) => formatarData(dataDoInstante(iso));

const COR: Record<AlergiaPaciente['gravidade'], string> = {
  leve: 'border-border text-text',
  moderada: 'border-warning/60 text-text',
  grave: 'border-danger/50 text-danger',
  anafilaxia: 'border-danger bg-danger-bg font-semibold text-danger',
};

/**
 * Fase 33 (BL-18): alergias do paciente — as ativas (com gravidade, reação e origem), o
 * histórico das inativas (R-AL3), "sem alergias conhecidas" (R-AL2) e o texto antigo a revisar.
 */
export function CardAlergias({
  paciente,
  aoMudar,
}: {
  paciente: Paciente;
  /** Recarrega o paciente depois de uma gravação. */
  aoMudar: () => void;
}) {
  const toast = useToast();
  const [dialogo, setDialogo] = useState<
    | { tipo: 'registrar' }
    | { tipo: 'revisar' }
    | { tipo: 'inativar'; alergia: AlergiaPaciente }
    | null
  >(null);
  const [marcando, setMarcando] = useState(false);
  const s = situacaoAlergias(paciente);
  const inativas = (paciente.alergiasLista ?? []).filter((a) => a.situacao === 'inativa');
  const fechar = () => setDialogo(null);
  const editavel = paciente.ativo && !paciente.unidoA;

  async function semAlergias() {
    setMarcando(true);
    try {
      await marcarSemAlergias(paciente.id, paciente.versao);
      toast.sucesso(tal.sucesso.semAlergias);
      aoMudar();
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    } finally {
      setMarcando(false);
    }
  }

  return (
    <Card
      id="alergias"
      titulo={tal.titulo}
      extra={
        editavel ? (
          <SePode acao="pacientes.editar">
            <Button
              variante="contorno"
              tamanho="sm"
              iconeEsquerda={<Plus size={15} />}
              onClick={() => setDialogo({ tipo: 'registrar' })}
            >
              {tal.registrar}
            </Button>
          </SePode>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {s.textoARevisar && (
          <div className="rounded-lg border border-warning/50 px-3 py-2.5">
            <p className="font-semibold text-warning">{tal.revisar.aviso}</p>
            <p className="mt-0.5 text-[14px]">{s.textoARevisar}</p>
            <p className="mt-1 text-[13px] text-text-muted">{tal.revisar.avisoAjuda}</p>
            {editavel && (
              <SePode acao="alergias.revisar">
                <Button
                  className="mt-2"
                  variante="contorno"
                  tamanho="sm"
                  iconeEsquerda={<ListChecks size={15} />}
                  onClick={() => setDialogo({ tipo: 'revisar' })}
                >
                  {tal.revisar.acao}
                </Button>
              </SePode>
            )}
          </div>
        )}

        {s.ativas.length > 0 && (
          <ul className="divide-y divide-border">
            {s.ativas.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{a.substancia.nome}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[12px] ${COR[a.gravidade]}`}
                    >
                      {tal.gravidades[a.gravidade]}
                    </span>
                    {!a.substancia.codigo && (
                      <span className="text-[12px] text-warning">({tal.naoCodificada})</span>
                    )}
                  </p>
                  <p className="text-[13px] text-text-muted">
                    {[
                      tal.tipos[a.tipo],
                      tal.origens[a.origem],
                      a.reacao,
                      a.doTextoAntigo ? tal.doTextoAntigo : undefined,
                      tal.registradaPor(data(a.registradaEm), a.autor),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {editavel && (
                  <SePode acao="alergias.inativar">
                    <Button
                      variante="suave"
                      tamanho="sm"
                      iconeEsquerda={<Ban size={15} />}
                      aria-label={`${tal.inativar}: ${a.substancia.nome}`}
                      onClick={() => setDialogo({ tipo: 'inativar', alergia: a })}
                    >
                      {tal.inativar}
                    </Button>
                  </SePode>
                )}
              </li>
            ))}
          </ul>
        )}

        {s.semAlergiasConhecidas && paciente.semAlergiasConhecidas && (
          <p className="flex items-center gap-2 text-[14px]">
            <ShieldCheck size={16} aria-hidden className="text-success" />
            {tal.semAlergiasRegistrado(
              data(paciente.semAlergiasConhecidas.em),
              paciente.semAlergiasConhecidas.autor,
            )}
          </p>
        )}

        {s.naoInformadas && (
          <div className="space-y-2">
            <p className="text-[14px] text-warning">{tal.naoInformadas}</p>
            {editavel && (
              <SePode acao="pacientes.editar">
                <Button
                  variante="contorno"
                  tamanho="sm"
                  iconeEsquerda={<ShieldCheck size={15} />}
                  disabled={marcando}
                  onClick={() => void semAlergias()}
                >
                  {tal.semAlergiasAcao}
                </Button>
              </SePode>
            )}
          </div>
        )}

        {inativas.length > 0 && (
          <details className="text-[14px]">
            <summary className="cursor-pointer text-text-muted">
              {tal.historico} ({tal.inativas(inativas.length)})
            </summary>
            <ul className="mt-2 space-y-1.5">
              {inativas.map((a) => (
                <li key={a.id}>
                  <span className="line-through">{a.substancia.nome}</span>{' '}
                  <span className="text-[13px] text-text-muted">
                    {a.inativacao && tal.inativada(data(a.inativacao.em), a.inativacao.motivo)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {dialogo?.tipo === 'registrar' && (
        <DialogoAlergia paciente={paciente} aoFechar={fechar} aoSalvar={aoMudar} />
      )}
      {dialogo?.tipo === 'inativar' && (
        <DialogoInativarAlergia
          paciente={paciente}
          alergia={dialogo.alergia}
          aoFechar={fechar}
          aoSalvar={aoMudar}
        />
      )}
      {dialogo?.tipo === 'revisar' && (
        <DialogoRevisarAlergias paciente={paciente} aoFechar={fechar} aoSalvar={aoMudar} />
      )}
    </Card>
  );
}
