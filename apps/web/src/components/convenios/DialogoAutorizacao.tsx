import { useState } from 'react';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { ConsultaDetalhada } from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { informarAutorizacao } from '../../services/convenios';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';

/** Fase 45 (BL-14.4) — Informar o número da autorização de uma consulta que aguarda. */
export function DialogoAutorizacao({
  consulta,
  aoFechar,
}: {
  consulta: ConsultaDetalhada | null;
  aoFechar: () => void;
}) {
  const toast = useToast();
  const [numero, setNumero] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);

  const [anterior, setAnterior] = useState(consulta?.id);
  if (consulta?.id !== anterior) {
    setAnterior(consulta?.id);
    setNumero('');
    setErro(undefined);
    setEnviando(false);
  }

  async function informar() {
    if (!consulta) return;
    setEnviando(true);
    setErro(undefined);
    try {
      await informarAutorizacao(consulta.id, numero, consulta.versao);
      toast.sucesso(tcv.informada);
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErro(e.campos.numero ?? e.message);
      else if (e instanceof ErroConflito) setErro(e.message);
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={consulta !== null}
      aoFechar={aoFechar}
      titulo={consulta ? tcv.informarTitulo(consulta.pacienteNome) : ''}
      descricao={
        consulta?.procedimento
          ? `${consulta.procedimento.codigo} — ${consulta.procedimento.descricao}`
          : undefined
      }
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={() => void informar()} disabled={enviando} aria-busy={enviando}>
            {tcv.informarAutorizacao}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void informar();
        }}
      >
        <Campo rotulo={tcv.numeroAutorizacao} nome="numero" obrigatorio erro={erro}>
          <Input value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={40} />
        </Campo>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
