import { useState } from 'react';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { OperadoraDetalhada } from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { criarOperadora, editarOperadora } from '../../services/convenios';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';

/** O que o diálogo edita: `null` fechado; `'nova'` cria; uma operadora, edita. */
export type AlvoOperadora = OperadoraDetalhada | 'nova' | null;

/** Fase 45 (BL-14.1) — Criar ou editar uma operadora (nome e registro na ANS, R-CV1). */
export function DialogoOperadora({
  alvo,
  aoFechar,
}: {
  alvo: AlvoOperadora;
  aoFechar: () => void;
}) {
  const toast = useToast();
  const [nome, setNome] = useState('');
  const [registro, setRegistro] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const [anterior, setAnterior] = useState<AlvoOperadora>(null);
  if (alvo !== anterior) {
    setAnterior(alvo);
    setNome(alvo && alvo !== 'nova' ? alvo.nome : '');
    setRegistro(alvo && alvo !== 'nova' ? alvo.registroAns : '');
    setErros({});
    setEnviando(false);
  }

  async function salvar() {
    if (!alvo) return;
    setEnviando(true);
    setErros({});
    const entrada = { nome, registroAns: registro };
    try {
      const o =
        alvo === 'nova'
          ? await criarOperadora(entrada)
          : await editarOperadora(alvo.id, entrada, alvo.versao);
      toast.sucesso(tcv.salva(o.nome));
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito) setErros({ [e.campo ?? 'registroAns']: e.message });
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={alvo === 'nova' ? tcv.nova : tcv.editar}
      tamanho="sm"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={() => void salvar()} disabled={enviando} aria-busy={enviando}>
            {enviando ? tcv.salvando : tcv.salvar}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
        className="space-y-4"
      >
        <Campo rotulo={tcv.campos.nome} nome="nome" obrigatorio erro={erros.nome}>
          <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} />
        </Campo>
        <Campo
          rotulo={tcv.campos.registroAns}
          nome="registroAns"
          obrigatorio
          dica={tcv.campos.registroAnsDica}
          erro={erros.registroAns}
        >
          <Input
            value={registro}
            onChange={(e) => setRegistro(e.target.value)}
            inputMode="numeric"
            maxLength={9}
            className="tabular-nums"
          />
        </Campo>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
