import { useState } from 'react';
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { OperadoraDetalhada, PlanoOperadora } from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { salvarPlano } from '../../services/convenios';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Input } from '../ui/form/Input';
import { Textarea } from '../ui/form/Textarea';

/** Plano a criar (`plano` nulo) ou editar, na operadora. */
export interface AlvoPlano {
  operadora: OperadoraDetalhada;
  plano: PlanoOperadora | null;
}

/**
 * Fase 45 (BL-14.1, BL-14.4) — Criar ou editar um plano: nome (R-CV2), situação e os códigos
 * TUSS que exigem autorização prévia (conferidos na tabela em vigor).
 */
export function DialogoPlano({ alvo, aoFechar }: { alvo: AlvoPlano | null; aoFechar: () => void }) {
  const toast = useToast();
  const [nome, setNome] = useState('');
  const [ativo, setAtivo] = useState(true);
  const [codigos, setCodigos] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const [anterior, setAnterior] = useState<AlvoPlano | null>(null);
  if (alvo !== anterior) {
    setAnterior(alvo);
    setNome(alvo?.plano?.nome ?? '');
    setAtivo(alvo?.plano?.ativo ?? true);
    setCodigos(alvo?.plano?.exigemAutorizacao.join('\n') ?? '');
    setErros({});
    setEnviando(false);
  }

  async function salvar() {
    if (!alvo) return;
    setEnviando(true);
    setErros({});
    try {
      await salvarPlano(
        alvo.operadora.id,
        alvo.plano?.id ?? null,
        { nome, exigemAutorizacao: codigos, ativo },
        alvo.operadora.versao,
      );
      toast.sucesso(tcv.planoSalvo(nome.trim()));
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito) setErros({ [e.campo ?? 'nome']: e.message });
      else if (e instanceof ErroNaoEncontrado) toast.erro(e.message);
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={alvo?.plano ? tcv.editarPlano : tcv.novoPlano}
      descricao={alvo ? alvo.operadora.nome : undefined}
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
        <Campo rotulo={tcv.campos.plano} nome="nome" obrigatorio erro={erros.nome}>
          <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
        </Campo>
        <Campo
          rotulo={tcv.campos.exigemAutorizacao}
          nome="exigemAutorizacao"
          dica={tcv.campos.exigemAutorizacaoDica}
          erro={erros.exigemAutorizacao}
        >
          <Textarea
            value={codigos}
            onChange={(e) => setCodigos(e.target.value)}
            rows={4}
            maxLength={2000}
            className="font-mono tabular-nums"
          />
        </Campo>
        {alvo?.plano && (
          <Checkbox
            rotulo={tcv.campos.planoAtivo}
            checked={ativo}
            onChange={(e) => setAtivo(e.target.checked)}
          />
        )}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
