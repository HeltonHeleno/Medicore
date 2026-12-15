import { ClipboardList, OctagonAlert, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErroConcorrencia, ErroConflito } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import type {
  InternacaoDetalhada,
  ItemPrescricao,
  PrescricaoDetalhada,
} from '@medicore/dominio/types';
import { formatarDataHora, horaDoInstante } from '@medicore/dominio/utils/datas';
import { posologia } from '@medicore/dominio/utils/prescricao';
import { useColecao } from '../../hooks/useColecao';
import { useListaMedicos } from '../../hooks/useDados';
import { usePerguntar } from '../../hooks/useConfirmar';
import { useSessao } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import { COM_LOGIN } from '../../services/acesso';
import { COLECOES } from '../../services/colecoes-operacoes';
import { assumir, listarPrescricoes, suspenderItem } from '../../services/prescricao';
import { SePode } from '../acesso/SePode';
import { Button, ButtonLink } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Select } from '../ui/form/Select';
import { SkeletonLinhas } from '../ui/Skeleton';
import { DialogoAprazar } from './DialogosDose';
import { DialogoPrescrever } from './DialogoPrescrever';

const classeLink =
  'rounded font-medium text-on-primary-light underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none';

function Situacao({ p }: { p: PrescricaoDetalhada }) {
  const ativa = p.situacaoAtual === 'ativa';
  return (
    <span
      className={
        ativa
          ? 'rounded bg-primary-light px-2 py-1 text-[12px] leading-none font-medium text-on-primary-light'
          : p.situacaoAtual === 'vencida'
            ? 'rounded border border-warning/50 px-2 py-1 text-[12px] leading-none font-medium text-warning'
            : 'rounded border border-border bg-bg px-2 py-1 text-[12px] leading-none font-medium text-text-muted'
      }
    >
      {tpr.situacoes[p.situacaoAtual]}
    </span>
  );
}

function Item({
  item,
  ativa,
  aoAprazar,
  aoSuspender,
}: {
  item: ItemPrescricao;
  ativa: boolean;
  aoAprazar: () => void;
  aoSuspender: () => void;
}) {
  const a = item.alertas;
  const freq = item.frequencia;
  return (
    <li className="space-y-1.5 rounded-lg border border-border px-3 py-2.5">
      <p className={item.suspensao ? 'text-text-muted line-through' : 'font-medium'}>
        {item.medicamentoNome}
      </p>
      <p className="text-[13.5px] text-text-muted">
        {posologia(item)}
        {item.duracaoDias ? ` · ${tpr.porDias(item.duracaoDias)}` : ''}
        {freq.tipo === 'se_necessario' ? ` · ${tpr.condicao(freq.condicao)}` : ''}
        {item.observacao ? ` · ${item.observacao}` : ''}
      </p>
      {(a.alergia || a.doseMaxima || a.controlado) && (
        <ul className="space-y-0.5 text-[13px]">
          {a.alergia && (
            <li className="flex items-start gap-1.5 text-danger">
              <OctagonAlert size={14} aria-hidden className="mt-0.5 shrink-0" />
              {tpr.alertaVisto.alergia(a.alergia.termo, a.alergia.justificativa)}
            </li>
          )}
          {a.doseMaxima && (
            <li className="flex items-start gap-1.5 text-warning">
              <ShieldAlert size={14} aria-hidden className="mt-0.5 shrink-0" />
              {tpr.alertaVisto.doseMaxima(a.doseMaxima.maxima, a.doseMaxima.justificativa)}
            </li>
          )}
          {a.controlado && (
            <li className="text-text-muted">{tpr.alertaVisto.controlado(a.controlado)}</li>
          )}
        </ul>
      )}
      {item.suspensao ? (
        <p className="text-[13px] font-medium text-text-muted">
          {tpr.suspenso(item.suspensao.motivo)}
        </p>
      ) : item.aprazamento ? (
        <p className="text-[13px]">
          <span className="font-medium">{tpr.horarios}:</span>{' '}
          {item.aprazamento.horarios.map((h) => horaDoInstante(h)).join(', ')}
        </p>
      ) : freq.tipo === 'se_necessario' ? null : (
        <p className="text-[13px] font-medium text-warning">{tpr.aAprazar}</p>
      )}
      {ativa && !item.suspensao && (
        <div className="flex flex-wrap gap-2 pt-1">
          {!item.aprazamento && freq.tipo !== 'se_necessario' && (
            <SePode acao="prescricoes.administrar">
              <Button tamanho="sm" variante="contorno" onClick={aoAprazar}>
                {tpr.aprazar}
              </Button>
            </SePode>
          )}
          <SePode acao="prescricoes.prescrever">
            <Button tamanho="sm" variante="contornoPerigo" onClick={aoSuspender}>
              {tpr.suspender}
            </Button>
          </SePode>
        </div>
      )}
    </li>
  );
}

/**
 * BL-21 (D51) — A prescrição da internação: a vigente (itens, alertas vistos, horários), quem
 * assinou e o médico do plantão; as ações de cada um (prescrever, renovar, assumir, suspender,
 * aprazar, dispensar) e as anteriores.
 */
export function CartaoPrescricao({ internacao }: { internacao: InternacaoDetalhada }) {
  const toast = useToast();
  const perguntar = usePerguntar();
  const sessao = useSessao();
  const lista = useColecao(
    () => listarPrescricoes(internacao.id),
    [internacao.id],
    COLECOES.prescricao,
  );
  const [prescrevendo, setPrescrevendo] = useState<'nova' | PrescricaoDetalhada | null>(null);
  const [aprazando, setAprazando] = useState<{
    prescricao: PrescricaoDetalhada;
    item: ItemPrescricao;
  } | null>(null);
  const [assumindo, setAssumindo] = useState<PrescricaoDetalhada | null>(null);

  const tratarErro = (e: unknown) => {
    if (e instanceof ErroConcorrencia) toast.aviso(tpr.mudou);
    else if (e instanceof ErroConflito) toast.aviso(e.message);
    else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
  };

  const internada = internacao.status === 'ativa';
  const todas = lista.data ?? [];
  const atual = todas[0];
  const ativa = atual?.situacaoAtual === 'ativa';
  // A última ainda "ativa" no registro (mesmo vencida) é a que se renova.
  const renovavel = atual && atual.situacao === 'ativa' ? atual : undefined;
  const anteriores = todas.slice(1);

  async function suspender(p: PrescricaoDetalhada, item: ItemPrescricao) {
    const r = await perguntar({
      titulo: tpr.suspenderTitulo(item.medicamentoNome),
      rotuloConfirmar: tpr.suspender,
      perigo: true,
      campoTexto: { rotulo: tpr.suspenderMotivo, maximo: 300 },
    });
    if (!r.confirmado) return;
    try {
      await suspenderItem(p.id, item.id, r.texto, p.versao);
      toast.sucesso(tpr.itemSuspenso(item.medicamentoNome));
    } catch (e) {
      tratarErro(e);
    }
  }

  async function assumirComo(p: PrescricaoDetalhada, medicoId?: string) {
    try {
      await assumir(p.id, p.versao, medicoId);
      setAssumindo(null);
      toast.sucesso(tpr.assumida);
    } catch (e) {
      tratarErro(e);
    }
  }

  const medicoDoUsuario = sessao?.usuario.medicoId;
  const podeAssumir =
    ativa &&
    atual &&
    (!COM_LOGIN || (!!medicoDoUsuario && medicoDoUsuario !== atual.responsavelId));

  return (
    <Card titulo={tpr.cartao} id="prescricao">
      {!lista.data ? (
        <SkeletonLinhas linhas={3} />
      ) : (
        <div className="space-y-4 text-[14px]">
          {!atual || !ativa ? (
            <p className="text-text-muted">
              {atual?.situacaoAtual === 'vencida'
                ? tpr.vencidaEm(formatarDataHora(atual.validaAte))
                : tpr.semPrescricao}
            </p>
          ) : null}
          {atual && (ativa || atual.situacaoAtual === 'vencida') && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Situacao p={atual} />
                {ativa && (
                  <span className="text-[13.5px]">
                    {tpr.validaAte(formatarDataHora(atual.validaAte))}
                  </span>
                )}
              </div>
              <p className="text-[13.5px] text-text-muted">
                {tpr.assinadaPor(atual.medicoNome, formatarDataHora(atual.assinatura.em))} ·{' '}
                {tpr.responsavel(atual.responsavelNome)}
              </p>
              <ul className="space-y-2">
                {atual.itens.map((item) => (
                  <Item
                    key={item.id}
                    item={item}
                    ativa={ativa}
                    aoAprazar={() => setAprazando({ prescricao: atual, item })}
                    aoSuspender={() => void suspender(atual, item)}
                  />
                ))}
              </ul>
            </>
          )}
          {internada && (
            <div className="flex flex-wrap gap-2">
              <SePode acao="prescricoes.prescrever">
                {renovavel ? (
                  <Button onClick={() => setPrescrevendo(renovavel)}>{tpr.renovar}</Button>
                ) : (
                  <Button onClick={() => setPrescrevendo('nova')}>{tpr.prescrever}</Button>
                )}
                {podeAssumir && (
                  <Button variante="contorno" onClick={() => setAssumindo(atual)}>
                    {tpr.assumir}
                  </Button>
                )}
              </SePode>
              {ativa && (
                <SePode acao="farmacia.dispensacao">
                  <ButtonLink
                    variante="contorno"
                    to={`/farmacia/dispensar?prescricaoId=${atual.id}`}
                  >
                    {tpr.dispensar}
                  </ButtonLink>
                </SePode>
              )}
              {ativa && (
                <ButtonLink
                  variante="suave"
                  iconeEsquerda={<ClipboardList size={16} />}
                  to="/leitos/aprazamento"
                >
                  {tpr.planoTitulo}
                </ButtonLink>
              )}
            </div>
          )}
          {anteriores.length > 0 && (
            <details className="text-[13.5px]">
              <summary className="cursor-pointer rounded font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                {tpr.historicoN(anteriores.length)}
              </summary>
              <ul className="mt-2 space-y-1.5">
                {anteriores.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2">
                    <Situacao p={p} />
                    <span>
                      {tpr.assinadaPor(p.medicoNome, formatarDataHora(p.assinatura.em))} ·{' '}
                      {tpr.nItens(p.itens.length)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {atual && !internada && (
            <Link to={`/pacientes/${internacao.pacienteId}`} className={classeLink}>
              {tpr.verPaciente}
            </Link>
          )}
        </div>
      )}

      <DialogoPrescrever
        internacao={prescrevendo ? internacao : null}
        renovando={prescrevendo && prescrevendo !== 'nova' ? prescrevendo : null}
        aoFechar={() => setPrescrevendo(null)}
        aoAssinar={(p) => {
          setPrescrevendo(null);
          toast.sucesso(prescrevendo === 'nova' ? tpr.assinada(p.itens.length) : tpr.renovada);
        }}
        aoErro={(e) => {
          setPrescrevendo(null);
          tratarErro(e);
        }}
      />
      <DialogoAprazar
        alvo={aprazando}
        aoFechar={() => setAprazando(null)}
        aoAprazar={(p) => {
          const item = p.itens.find((i) => i.id === aprazando?.item.id);
          setAprazando(null);
          toast.sucesso(tpr.aprazado(item?.aprazamento?.horarios.length ?? 0));
        }}
        aoErro={(e) => {
          setAprazando(null);
          tratarErro(e);
        }}
      />
      <DialogoAssumir
        prescricao={assumindo}
        aoFechar={() => setAssumindo(null)}
        aoConfirmar={(medicoId) => assumindo && void assumirComo(assumindo, medicoId)}
      />
    </Card>
  );
}

/** D51: na troca de plantão, quem entrou assume (sem login: escolhe o médico). */
function DialogoAssumir({
  prescricao,
  aoFechar,
  aoConfirmar,
}: {
  prescricao: PrescricaoDetalhada | null;
  aoFechar: () => void;
  aoConfirmar: (medicoId?: string) => void;
}) {
  const medicos = useListaMedicos({ status: 'ativos', porPagina: 200 });
  const [medicoId, setMedicoId] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [idAntes, setIdAntes] = useState<string | undefined>();
  if (prescricao?.id !== idAntes) {
    setIdAntes(prescricao?.id);
    setMedicoId('');
    setErro(undefined);
  }
  const confirmar = () => {
    if (!COM_LOGIN && !medicoId) {
      setErro(t.validacao.selecione);
      return;
    }
    aoConfirmar(COM_LOGIN ? undefined : medicoId);
  };
  return (
    <Modal
      aberto={prescricao !== null}
      aoFechar={aoFechar}
      titulo={tpr.assumirTitulo}
      descricao={prescricao ? tpr.assumirTexto(prescricao.responsavelNome) : undefined}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={confirmar}>{tpr.assumir}</Button>
        </>
      }
    >
      {!COM_LOGIN && (
        <Campo rotulo={tpr.medicoQueAssume} nome="medicoAssume" obrigatorio erro={erro}>
          <Select
            value={medicoId}
            onChange={(e) => setMedicoId(e.target.value)}
            opcoes={(medicos.data?.itens ?? [])
              .filter((m) => m.id !== prescricao?.responsavelId)
              .map((m) => ({ valor: m.id, rotulo: m.nomeExibicao }))}
          />
        </Campo>
      )}
    </Modal>
  );
}
