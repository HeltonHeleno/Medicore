import { useState } from 'react';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import type { ItemEsperaDetalhado } from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { retirarEspera } from '../../services/espera';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { RadioGroup } from '../ui/form/RadioGroup';
import { Textarea } from '../ui/form/Textarea';

type Motivo = 'desistiu' | 'outro';

/** Fase 44 (BL-12.4) — Retirar da lista por pedido: desistiu, ou outro motivo (com detalhe). */
export function DialogoRetirarEspera({
  item,
  aoFechar,
}: {
  item: ItemEsperaDetalhado | null;
  aoFechar: () => void;
}) {
  const toast = useToast();
  const [motivo, setMotivo] = useState<Motivo>('desistiu');
  const [detalhe, setDetalhe] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const [anterior, setAnterior] = useState(item?.id);
  if (item?.id !== anterior) {
    setAnterior(item?.id);
    setMotivo('desistiu');
    setDetalhe('');
    setErros({});
    setEnviando(false);
  }

  async function retirar() {
    if (!item) return;
    setEnviando(true);
    setErros({});
    try {
      await retirarEspera(item.id, { motivo, detalhe }, item.versao);
      toast.sucesso(tle.retirado(item.pacienteNome));
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito) setErros({ motivo: e.message });
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={item !== null}
      aoFechar={aoFechar}
      titulo={item ? tle.retirarTitulo(item.pacienteNome) : ''}
      descricao={tle.retirarDescricao}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button
            variante="perigo"
            onClick={() => void retirar()}
            disabled={enviando}
            aria-busy={enviando}
          >
            {tle.confirmarRetirar}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void retirar();
        }}
        className="space-y-4"
      >
        <RadioGroup<Motivo>
          legenda={tle.motivoSaida}
          nome="motivo"
          obrigatorio
          valor={motivo}
          aoMudar={setMotivo}
          erro={erros.motivo}
          opcoes={[
            { valor: 'desistiu', rotulo: tle.motivosSaida.desistiu },
            { valor: 'outro', rotulo: tle.motivosSaida.outro },
          ]}
        />
        <Campo
          rotulo={tle.detalheSaida}
          nome="detalhe"
          obrigatorio={motivo === 'outro'}
          erro={erros.detalhe}
        >
          <Textarea
            value={detalhe}
            onChange={(e) => setDetalhe(e.target.value)}
            maxLength={300}
            rows={2}
          />
        </Campo>
      </form>
    </Modal>
  );
}
