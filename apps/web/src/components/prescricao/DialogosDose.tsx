import { useState } from 'react';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import type {
  ItemPrescricao,
  MotivoNaoAdministrado,
  PrescricaoDetalhada,
} from '@medicore/dominio/types';
import { MOTIVOS_NAO_ADMINISTRADO } from '@medicore/dominio/types/prescricao';
import {
  deCampoDataHora,
  formatarDataHora,
  horaDoInstante,
  paraCampoDataHora,
} from '@medicore/dominio/utils/datas';
import { aprazar, posologia } from '@medicore/dominio/utils/prescricao';
import { agora } from '@medicore/dominio/utils/relogio';
import { administrar, aprazarItem } from '../../services/prescricao';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { EntradaDataHora } from '../ui/form/CampoTemporal';
import { Input } from '../ui/form/Input';
import { RadioGroup } from '../ui/form/RadioGroup';

/** A próxima hora cheia (o primeiro horário que a tela sugere). */
const proximaHora = () => {
  const d = agora();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
};

interface AlvoItem {
  prescricao: PrescricaoDetalhada;
  item: ItemPrescricao;
}

interface DialogoAprazarProps {
  alvo: AlvoItem | null;
  aoFechar: () => void;
  aoAprazar: (p: PrescricaoDetalhada) => void;
  aoErro: (e: unknown) => void;
}

/** BL-21.2 (A21): o primeiro horário; os seguintes saem da frequência (prévia na tela). */
export function DialogoAprazar({ alvo, aoFechar, aoAprazar, aoErro }: DialogoAprazarProps) {
  const [inicio, setInicio] = useState(() => paraCampoDataHora(proximaHora()));
  const [erro, setErro] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);
  const [idAntes, setIdAntes] = useState<string | undefined>();
  const id = alvo ? `${alvo.prescricao.id}:${alvo.item.id}` : undefined;
  if (id !== idAntes) {
    setIdAntes(id);
    setInicio(paraCampoDataHora(proximaHora()));
    setErro(undefined);
    setEnviando(false);
  }

  let previa: string[] = [];
  try {
    const iso = deCampoDataHora(inicio);
    if (alvo && iso) previa = aprazar(alvo.item, iso, alvo.prescricao);
  } catch {
    previa = [];
  }

  async function gravar() {
    if (!alvo) return;
    const iso = deCampoDataHora(inicio);
    if (!iso) {
      setErro(t.validacao.obrigatorio);
      return;
    }
    setEnviando(true);
    try {
      aoAprazar(await aprazarItem(alvo.prescricao.id, alvo.item.id, iso, alvo.prescricao.versao));
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErro(Object.values(e.campos)[0]);
      else aoErro(e);
    }
  }

  return (
    <Modal
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={alvo ? tpr.aprazarTitulo(alvo.item.medicamentoNome) : ''}
      descricao={alvo ? posologia(alvo.item) : undefined}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button disabled={enviando} onClick={() => void gravar()}>
            {enviando ? t.formulario.salvando : tpr.aprazar}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void gravar();
        }}
        className="space-y-3"
      >
        <Campo rotulo={tpr.inicio} nome="inicio" obrigatorio dica={tpr.inicioDica} erro={erro}>
          <EntradaDataHora parcial valor={inicio} aoMudar={setInicio} />
        </Campo>
        {previa.length > 0 && (
          <p className="text-[13.5px]" role="status">
            <span className="font-medium">{tpr.horarios}:</span>{' '}
            {previa.map((h) => horaDoInstante(h)).join(', ')}
          </p>
        )}
      </form>
    </Modal>
  );
}

export interface AlvoDose {
  prescricaoId: string;
  versao: number;
  itemId: string;
  medicamento: string;
  /** O horário aprazado (ISO) e o que vale agora (adiado). */
  horario: string;
  efetivo: string;
  acao: 'nao_administrado' | 'adiado';
}

interface DialogoChecarProps {
  alvo: AlvoDose | null;
  aoFechar: () => void;
  aoRegistrar: (p: PrescricaoDetalhada, situacao: string) => void;
  aoErro: (e: unknown) => void;
}

/** BL-21.3: não administrado (com o motivo) ou adiado (para quando). */
export function DialogoChecar({ alvo, aoFechar, aoRegistrar, aoErro }: DialogoChecarProps) {
  const [motivo, setMotivo] = useState<MotivoNaoAdministrado | undefined>();
  const [detalhe, setDetalhe] = useState('');
  const [para, setPara] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const chave = alvo ? `${alvo.prescricaoId}:${alvo.itemId}:${alvo.horario}:${alvo.acao}` : '';
  const [chaveAntes, setChaveAntes] = useState('');
  if (chave !== chaveAntes) {
    setChaveAntes(chave);
    setMotivo(undefined);
    setDetalhe('');
    setPara(
      alvo ? paraCampoDataHora(new Date(new Date(alvo.efetivo).getTime() + 60 * 60_000)) : '',
    );
    setErros({});
    setEnviando(false);
  }

  async function gravar() {
    if (!alvo) return;
    setEnviando(true);
    setErros({});
    const dados =
      alvo.acao === 'adiado'
        ? { horario: alvo.horario, situacao: 'adiado' as const, adiadoPara: deCampoDataHora(para) }
        : {
            horario: alvo.horario,
            situacao: 'nao_administrado' as const,
            motivo,
            detalhe: detalhe.trim() || undefined,
          };
    try {
      const p = await administrar(alvo.prescricaoId, alvo.itemId, dados as never, alvo.versao);
      aoRegistrar(p, tpr.situacoesDose[alvo.acao]);
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito && e.campo) setErros({ [e.campo]: e.message });
      else aoErro(e);
    }
  }

  const adiar = alvo?.acao === 'adiado';
  return (
    <Modal
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={alvo ? tpr.checarTitulo(alvo.medicamento, horaDoInstante(alvo.efetivo)) : ''}
      descricao={alvo ? (adiar ? tpr.adiar : tpr.naoAdministrar) : undefined}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button disabled={enviando} onClick={() => void gravar()}>
            {enviando ? t.formulario.salvando : tpr.registrar}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void gravar();
        }}
        className="space-y-3"
      >
        {adiar ? (
          <Campo
            rotulo={tpr.adiarPara}
            nome="adiadoPara"
            obrigatorio
            dica={alvo ? tpr.adiarDica(formatarDataHora(alvo.efetivo)) : undefined}
            erro={erros.adiadoPara}
          >
            <EntradaDataHora parcial valor={para} aoMudar={setPara} />
          </Campo>
        ) : (
          <>
            <RadioGroup
              legenda={tpr.motivo}
              nome="motivo"
              obrigatorio
              opcoes={MOTIVOS_NAO_ADMINISTRADO.map((m) => ({ valor: m, rotulo: tpr.motivos[m] }))}
              valor={motivo}
              aoMudar={setMotivo}
              erro={erros.motivo}
            />
            <Campo
              rotulo={tpr.detalhe}
              nome="detalhe"
              obrigatorio={motivo === 'outro'}
              erro={erros.detalhe}
            >
              <Input maxLength={200} value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
            </Campo>
          </>
        )}
      </form>
    </Modal>
  );
}
