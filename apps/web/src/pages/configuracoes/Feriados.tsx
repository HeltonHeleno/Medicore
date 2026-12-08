/**
 * Configurações › Feriados (Fase 38, BL-50.4): os bloqueios da agenda do hospital todo (feriados,
 * recessos), com o mesmo diálogo e as mesmas regras dos bloqueios da Fase 31 (R-AG2: nada é
 * cancelado sozinho; as consultas atingidas ficam em "Agenda › Bloqueios" para reagendar).
 */
import { tcf } from '@medicore/dominio/i18n/pt-BR/configuracoes';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { BloqueioDetalhado } from '@medicore/dominio/types';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { CalendarX, Pencil, Undo2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcoesBloqueio } from '../../components/bloqueios/useAcoesBloqueio';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { MenuAcoes } from '../../components/ui/lista/MenuAcoes';
import { useBloqueios } from '../../hooks/useBloqueios';
import { usePermissao } from '../../hooks/useSessao';

const f = tcf.feriados;
const HOSPITAL = { id: '', nomeExibicao: tbl.hospitalTodo };
const nomeDaLinha = (bl: BloqueioDetalhado) => tbl.acoesDe(tbl.hospitalTodo, descreverPeriodo(bl));

export default function Feriados() {
  const podeBloquear = usePermissao('medicos.editar');
  const bloqueios = useBloqueios();
  const acoes = useAcoesBloqueio({ medicoFixo: HOSPITAL, motivoPadrao: 'feriado' });
  const doHospital = bloqueios.data?.filter((bl) => !bl.medicoId);

  const colunas: Coluna<BloqueioDetalhado>[] = [
    {
      id: 'periodo',
      titulo: tbl.colunas.periodo,
      celula: (bl) => <span className="tabular-nums">{descreverPeriodo(bl)}</span>,
    },
    {
      id: 'motivo',
      titulo: tbl.colunas.motivo,
      celula: (bl) => (
        <>
          {tbl.motivos[bl.motivo]}
          {bl.observacao && (
            <span className="block text-[12.5px] text-text-muted">{bl.observacao}</span>
          )}
        </>
      ),
    },
    {
      id: 'atingidas',
      titulo: tbl.colunas.atingidas,
      className: 'text-right',
      celula: (bl) =>
        bl.consultasAtingidas > 0 ? (
          <Link
            to={`/consultas/bloqueios?bloqueio=${encodeURIComponent(bl.id)}`}
            aria-label={`${f.verAtingidas}: ${bl.consultasAtingidas}`}
            className="rounded font-semibold text-warning tabular-nums hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {bl.consultasAtingidas}
          </Link>
        ) : (
          <span className="text-text-muted tabular-nums">0</span>
        ),
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo={f.titulo}
        descricao={f.descricao}
        acoes={
          podeBloquear && (
            <Button iconeEsquerda={<CalendarX size={18} />} onClick={acoes.novo}>
              {f.novo}
            </Button>
          )
        }
      />
      <Card titulo={tbl.cards.vigentes}>
        <DataTable
          legenda={f.titulo}
          colunas={colunas}
          linhas={doHospital ?? null}
          carregando={!bloqueios.data && !bloqueios.erro}
          erro={bloqueios.erro}
          aoTentarNovamente={bloqueios.recarregar}
          chave={(bl) => bl.id}
          nomeDaLinha={nomeDaLinha}
          mensagemVazia={f.vazio}
          acoes={(bl) => (
            <MenuAcoes
              nome={nomeDaLinha(bl)}
              acoes={[
                {
                  rotulo: tbl.acoes.editar,
                  icone: Pencil,
                  aoClicar: () => acoes.editar(bl),
                  permissao: 'medicos.editar',
                },
                {
                  rotulo: tbl.acoes.desfazer,
                  icone: Undo2,
                  aoClicar: () => void acoes.desfazer(bl),
                  perigo: true,
                  permissao: 'medicos.editar',
                },
              ]}
            />
          )}
        />
      </Card>
      {acoes.dialogo}
    </>
  );
}
