/**
 * Fase 46 (BL-15.4) — Os lembretes da consulta: quando (48 h ou 24 h antes), canal, situação de
 * cada envio e a resposta do paciente. Os lembretes são do servidor: no modo navegador, só o aviso.
 */
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import type { Lembrete } from '@medicore/dominio/types';
import { formatarDataHora } from '@medicore/dominio/utils/datas';
import { useLembretes } from '../../hooks/useLembretes';
import { COM_LOGIN } from '../../services/acesso';
import { Card } from '../ui/Card';
import { DataTable, type Coluna } from '../ui/lista/DataTable';

const c = tlb.colunas;

const colunas: Coluna<Lembrete>[] = [
  { id: 'quando', titulo: c.antecedencia, celula: (l) => tlb.antecedencia(l.antecedenciaHoras) },
  { id: 'canal', titulo: c.canal, celula: (l) => tlb.canais[l.canal] },
  {
    id: 'situacao',
    titulo: c.situacao,
    celula: (l) => (
      <span className={l.situacao === 'falhou' ? 'font-semibold text-danger' : undefined}>
        {tlb.situacoes[l.situacao]}
      </span>
    ),
  },
  {
    id: 'em',
    titulo: c.em,
    celula: (l) => (
      <span className="tabular-nums">{formatarDataHora(l.situacaoEm ?? l.atualizadoEm)}</span>
    ),
  },
  {
    id: 'resposta',
    titulo: c.resposta,
    celula: (l) =>
      l.resposta ? `${tlb.respostas[l.resposta.tipo]} ${tlb.origens[l.resposta.origem]}` : '—',
  },
];

export function CardLembretes({ consultaId }: { consultaId: string }) {
  if (!COM_LOGIN) {
    return (
      <Card titulo={tlb.cardTitulo}>
        <p className="text-[14px] text-text-muted">{tlb.soModoApi}</p>
      </Card>
    );
  }
  return <ListaLembretes consultaId={consultaId} />;
}

function ListaLembretes({ consultaId }: { consultaId: string }) {
  const lembretes = useLembretes(consultaId);
  return (
    <Card titulo={tlb.cardTitulo}>
      <DataTable
        legenda={tlb.legenda(lembretes.data?.length ?? 0)}
        colunas={colunas}
        linhas={lembretes.data}
        carregando={!lembretes.data && !lembretes.erro}
        erro={lembretes.erro}
        aoTentarNovamente={lembretes.recarregar}
        chave={(l) => l.id}
        nomeDaLinha={(l) => `${tlb.antecedencia(l.antecedenciaHoras)}, ${tlb.canais[l.canal]}`}
        mensagemVazia={tlb.vazio}
      />
    </Card>
  );
}
