import { AlarmClock, Check, Clock, X } from 'lucide-react';
import { useState } from 'react';
import { ErroConcorrencia, ErroConflito } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import type { DosePlano, PlanoDeCuidados } from '@medicore/dominio/types';
import { formatarDataHora, horaDoInstante } from '@medicore/dominio/utils/datas';
import { SePode } from '../../components/acesso/SePode';
import {
  DialogoAprazar,
  DialogoChecar,
  type AlvoDose,
} from '../../components/prescricao/DialogosDose';
import { AbasModulo } from '../../components/ui/AbasModulo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { FiltroSelect } from '../../components/ui/lista/BarraFiltros';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useColecao } from '../../hooks/useColecao';
import { useOpcoesSetores } from '../../hooks/useDadosOperacoes';
import { useFiltrosUrl } from '../../hooks/useFiltrosUrl';
import { useRelogio } from '../../hooks/useRelogio';
import { useToast } from '../../hooks/useToast';
import { COLECOES } from '../../services/colecoes-operacoes';
import { administrar, obterPrescricao, planoDeCuidados } from '../../services/prescricao';
import { abasLeitos } from './abas';

const PADROES = { setor: '' };

function SituacaoDose({ d }: { d: DosePlano }) {
  if (d.situacao === 'administrado') {
    return (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-primary">
        <Check size={14} aria-hidden />
        {tpr.situacoesDose.administrado}
        {d.registro?.realizadaEm ? ` ${horaDoInstante(d.registro.realizadaEm)}` : ''}
      </span>
    );
  }
  if (d.situacao === 'nao_administrado') {
    return (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-text-muted">
        <X size={14} aria-hidden />
        {tpr.situacoesDose.nao_administrado}
        {d.registro?.motivo ? ` · ${tpr.motivos[d.registro.motivo]}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[13px] font-medium">
      {d.situacao === 'adiado' ? (
        <span>{tpr.adiadaPara(horaDoInstante(d.efetivo))}</span>
      ) : (
        <span>{tpr.situacoesDose.pendente}</span>
      )}
      {d.atrasoMin !== undefined && (
        <span className="rounded border border-danger/40 bg-danger-bg px-1.5 py-0.5 text-[12px] font-semibold text-danger">
          {tpr.atrasada(d.atrasoMin)}
        </span>
      )}
    </span>
  );
}

/**
 * /leitos/aprazamento — BL-21.3: o plano de cuidados do plantão (D51: a enfermagem do plantão
 * apraza e checa). As doses do plantão (e as pendentes de antes) por horário e leito; os itens a
 * aprazar; os "se necessário".
 */
export default function Aprazamento() {
  const toast = useToast();
  useRelogio(); // o atraso conta sozinho na tela
  const { filtros, definir } = useFiltrosUrl(PADROES);
  const setores = useOpcoesSetores('internacao');
  const plano = useColecao<PlanoDeCuidados>(
    () => planoDeCuidados(filtros.setor || undefined),
    [filtros.setor],
    COLECOES.prescricao,
  );
  const [checando, setChecando] = useState<AlvoDose | null>(null);
  const [aprazando, setAprazando] = useState<Parameters<typeof DialogoAprazar>[0]['alvo']>(null);
  const [gravando, setGravando] = useState<string | null>(null);

  const tratarErro = (e: unknown) => {
    if (e instanceof ErroConcorrencia) toast.aviso(tpr.mudou);
    else if (e instanceof ErroConflito) toast.aviso(e.message);
    else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
  };

  async function administrado(d: DosePlano) {
    const chave = `${d.prescricaoId}:${d.itemId}:${d.horario}`;
    setGravando(chave);
    try {
      await administrar(
        d.prescricaoId,
        d.itemId,
        { horario: d.horario, situacao: 'administrado' },
        d.prescricaoVersao,
      );
      toast.sucesso(tpr.registrado(tpr.situacoesDose.administrado));
    } catch (e) {
      tratarErro(e);
    } finally {
      setGravando(null);
    }
  }

  async function seNecessario(x: PlanoDeCuidados['seNecessario'][number]) {
    setGravando(`${x.prescricaoId}:${x.itemId}`);
    try {
      await administrar(x.prescricaoId, x.itemId, { situacao: 'administrado' }, x.prescricaoVersao);
      toast.sucesso(tpr.registrado(tpr.situacoesDose.administrado));
    } catch (e) {
      tratarErro(e);
    } finally {
      setGravando(null);
    }
  }

  async function abrirAprazar(x: PlanoDeCuidados['aAprazar'][number]) {
    try {
      const prescricao = await obterPrescricao(x.prescricaoId);
      const item = prescricao.itens.find((i) => i.id === x.itemId);
      if (item) setAprazando({ prescricao, item });
    } catch (e) {
      tratarErro(e);
    }
  }

  const p = plano.data;
  return (
    <>
      <CabecalhoPagina titulo={tpr.planoTitulo} descricao={tpr.planoDescricao} />
      <AbasModulo rotulo={tl.abasRotulo} abas={abasLeitos} className="mb-5" />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FiltroSelect
          rotulo={tpr.setor}
          valor={filtros.setor}
          aoMudar={(setor) => definir({ setor })}
          opcoes={[{ valor: '', rotulo: tpr.todosSetores }, ...setores]}
        />
        {p && (
          <p className="text-[14px] font-medium" role="status">
            <Clock size={15} aria-hidden className="mr-1.5 inline align-[-2px]" />
            {tpr.plantao(
              tpr.plantoes[p.plantao.nome],
              horaDoInstante(p.plantao.inicio),
              horaDoInstante(p.plantao.fim),
            )}
          </p>
        )}
      </div>

      {plano.erro ? (
        <ErrorState aoTentarNovamente={plano.recarregar} />
      ) : !p ? (
        <div aria-busy="true">
          <SkeletonLinhas linhas={6} />
        </div>
      ) : (
        <div className="space-y-5">
          <Card titulo={tpr.dosesDoPlantao}>
            {p.doses.length === 0 ? (
              <p className="text-[14px] text-text-muted">{tpr.semDoses}</p>
            ) : (
              <ul className="divide-y divide-border">
                {p.doses.map((d) => {
                  const chave = `${d.prescricaoId}:${d.itemId}:${d.horario}`;
                  const aberta = d.situacao === 'pendente' || d.situacao === 'adiado';
                  return (
                    <li
                      key={chave}
                      className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:items-center"
                    >
                      <p className="text-[15px] font-semibold tabular-nums">
                        {horaDoInstante(d.efetivo)}
                        {d.efetivo.slice(0, 10) !== d.horario.slice(0, 10) ||
                        d.atrasoMin !== undefined ? (
                          <span className="block text-[12px] font-normal text-text-muted">
                            {formatarDataHora(d.horario)}
                          </span>
                        ) : null}
                      </p>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[14px]">
                          <span className="font-semibold tabular-nums">{d.leitoCodigo}</span> ·{' '}
                          {d.pacienteNome}
                        </p>
                        <p className="text-[14px] font-medium">{d.medicamento}</p>
                        <p className="text-[13px] text-text-muted">{d.posologia}</p>
                        <SituacaoDose d={d} />
                      </div>
                      {aberta && (
                        <SePode acao="prescricoes.administrar">
                          <div className="flex flex-wrap gap-2 sm:justify-end">
                            <Button
                              tamanho="sm"
                              disabled={gravando === chave}
                              onClick={() => void administrado(d)}
                              aria-label={tpr.rotuloAcao(
                                tpr.administrar,
                                d.medicamento,
                                d.leitoCodigo,
                              )}
                            >
                              {tpr.administrar}
                            </Button>
                            <Button
                              tamanho="sm"
                              variante="contorno"
                              onClick={() => setChecando({ ...alvo(d), acao: 'nao_administrado' })}
                              aria-label={tpr.rotuloAcao(
                                tpr.naoAdministrar,
                                d.medicamento,
                                d.leitoCodigo,
                              )}
                            >
                              {tpr.naoAdministrar}
                            </Button>
                            <Button
                              tamanho="sm"
                              variante="suave"
                              iconeEsquerda={<AlarmClock size={15} />}
                              onClick={() => setChecando({ ...alvo(d), acao: 'adiado' })}
                              aria-label={tpr.rotuloAcao(tpr.adiar, d.medicamento, d.leitoCodigo)}
                            >
                              {tpr.adiar}
                            </Button>
                          </div>
                        </SePode>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {p.aAprazar.length > 0 && (
            <Card titulo={tpr.aAprazar}>
              <ul className="divide-y divide-border">
                {p.aAprazar.map((x) => (
                  <li
                    key={`${x.prescricaoId}:${x.itemId}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px]">
                        <span className="font-semibold tabular-nums">{x.leitoCodigo}</span> ·{' '}
                        {x.pacienteNome}
                      </p>
                      <p className="text-[14px] font-medium">{x.medicamento}</p>
                      <p className="text-[13px] text-text-muted">{x.posologia}</p>
                    </div>
                    <SePode acao="prescricoes.administrar">
                      <Button
                        tamanho="sm"
                        variante="contorno"
                        onClick={() => void abrirAprazar(x)}
                        aria-label={tpr.rotuloAcao(tpr.aprazar, x.medicamento, x.leitoCodigo)}
                      >
                        {tpr.aprazar}
                      </Button>
                    </SePode>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {p.seNecessario.length > 0 && (
            <Card titulo={tpr.seNecessarioTitulo}>
              <ul className="divide-y divide-border">
                {p.seNecessario.map((x) => (
                  <li
                    key={`${x.prescricaoId}:${x.itemId}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px]">
                        <span className="font-semibold tabular-nums">{x.leitoCodigo}</span> ·{' '}
                        {x.pacienteNome}
                      </p>
                      <p className="text-[14px] font-medium">{x.medicamento}</p>
                      <p className="text-[13px] text-text-muted">
                        {x.posologia} · {tpr.condicao(x.condicao)}
                        {x.ultima ? ` · ${tpr.ultimaVez(formatarDataHora(x.ultima))}` : ''}
                      </p>
                    </div>
                    <SePode acao="prescricoes.administrar">
                      <Button
                        tamanho="sm"
                        variante="contorno"
                        disabled={gravando === `${x.prescricaoId}:${x.itemId}`}
                        onClick={() => void seNecessario(x)}
                        aria-label={tpr.rotuloAcao(
                          tpr.registrarAgora,
                          x.medicamento,
                          x.leitoCodigo,
                        )}
                      >
                        {tpr.registrarAgora}
                      </Button>
                    </SePode>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      <DialogoChecar
        alvo={checando}
        aoFechar={() => setChecando(null)}
        aoRegistrar={(_, situacao) => {
          setChecando(null);
          toast.sucesso(tpr.registrado(situacao));
        }}
        aoErro={(e) => {
          setChecando(null);
          tratarErro(e);
        }}
      />
      <DialogoAprazar
        alvo={aprazando}
        aoFechar={() => setAprazando(null)}
        aoAprazar={(x) => {
          const item = x.itens.find((i) => i.id === aprazando?.item.id);
          setAprazando(null);
          toast.sucesso(tpr.aprazado(item?.aprazamento?.horarios.length ?? 0));
        }}
        aoErro={(e) => {
          setAprazando(null);
          tratarErro(e);
        }}
      />
    </>
  );
}

const alvo = (d: DosePlano): Omit<AlvoDose, 'acao'> => ({
  prescricaoId: d.prescricaoId,
  versao: d.prescricaoVersao,
  itemId: d.itemId,
  medicamento: d.medicamento,
  horario: d.horario,
  efetivo: d.efetivo,
});
