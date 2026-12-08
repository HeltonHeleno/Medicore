import { useState } from 'react';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { BloqueioAgenda } from '@medicore/dominio/types';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { usePerguntar } from '../../hooks/useConfirmar';
import { useToast } from '../../hooks/useToast';
import { excluirBloqueio } from '../../services/bloqueios';
import { DialogoBloqueio, type MedicoOpcao } from './DialogoBloqueio';

const b = tbl;

/**
 * Fase 31 — Ações dos bloqueios (novo, encurtar, desfazer), usadas na página dos bloqueios e no
 * detalhe do médico. Renderize `dialogo` na página.
 */
export function useAcoesBloqueio(opcoes: {
  medicos?: readonly MedicoOpcao[];
  medicoFixo?: MedicoOpcao;
  motivoPadrao?: string;
}) {
  const perguntar = usePerguntar();
  const toast = useToast();
  const [aberto, setAberto] = useState<{
    bloqueio?: BloqueioAgenda & { medicoNome?: string };
  } | null>(null);
  // Encurtar não muda o escopo: o médico (ou o hospital todo) fica fixo.
  const doBloqueio = aberto?.bloqueio && {
    id: aberto.bloqueio.medicoId ?? '',
    nomeExibicao: aberto.bloqueio.medicoNome ?? tbl.hospitalTodo,
  };

  async function desfazer(bl: BloqueioAgenda & { medicoNome?: string }) {
    const r = await perguntar({
      titulo: b.desfazerTitulo,
      mensagem: b.desfazerTexto(bl.medicoNome ?? tbl.hospitalTodo, descreverPeriodo(bl)),
      rotuloConfirmar: b.confirmarDesfazer,
      campoTexto: { rotulo: b.motivoDesfazer, maximo: 200 },
    });
    if (!r.confirmado) return;
    try {
      await excluirBloqueio(bl.id, bl.versao, r.texto || undefined);
      toast.sucesso(b.desfeito);
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  const dialogo = (
    <DialogoBloqueio
      aberto={aberto !== null}
      aoFechar={() => setAberto(null)}
      medicos={opcoes.medicos}
      medicoFixo={doBloqueio || opcoes.medicoFixo}
      bloqueio={aberto?.bloqueio}
      motivoPadrao={opcoes.motivoPadrao}
    />
  );

  return {
    novo: () => setAberto({}),
    editar: (bloqueio: BloqueioAgenda & { medicoNome?: string }) => setAberto({ bloqueio }),
    desfazer,
    dialogo,
  };
}
