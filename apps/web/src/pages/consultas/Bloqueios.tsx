import { CalendarClock, CalendarX, Pencil, Undo2, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcoesBloqueio } from '../../components/bloqueios/useAcoesBloqueio';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FiltroSelect } from '../../components/ui/lista/BarraFiltros';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { MenuAcoes } from '../../components/ui/lista/MenuAcoes';
import { useAcoesConsulta } from '../../hooks/useAcoesConsulta';
import { useBloqueios, useConsultasAtingidas } from '../../hooks/useBloqueios';
import { useListaMedicos } from '../../hooks/useDados';
import { useFiltrosUrl } from '../../hooks/useFiltrosUrl';
import { usePermissao } from '../../hooks/useSessao';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { BloqueioDetalhado, ConsultaDetalhada } from '@medicore/dominio/types';
import { descreverPeriodo } from '@medicore/dominio/utils/bloqueios-texto';
import { formatarDataHora } from '@medicore/dominio/utils/datas';

const b = tbl;
const quem = (bl: BloqueioDetalhado) => bl.medicoNome ?? tbl.hospitalTodo;

/**
 * /consultas/bloqueios — Fase 31 (BL-10.2–10.4): os bloqueios vigentes e as consultas que caem
 * neles, para reagendar (P10) ou cancelar (P11) uma a uma. Nada é cancelado sozinho (R-AG2).
 */
export default function Bloqueios() {
  const { filtros, definir } = useFiltrosUrl({ bloqueio: '' });
  const podeBloquear = usePermissao('medicos.editar');
  const bloqueios = useBloqueios();
  const atingidas = useConsultasAtingidas(filtros.bloqueio ? { bloqueioId: filtros.bloqueio } : {});
  const medicos = useListaMedicos({ status: 'ativos', porPagina: 200 });
  const acoesConsulta = useAcoesConsulta();
  const acoes = useAcoesBloqueio({
    medicos: (medicos.data?.itens ?? []).map((m) => ({ id: m.id, nomeExibicao: m.nomeExibicao })),
  });
  // O filtro aponta para um bloqueio que já saiu (desfeito ou terminado): volta para "todos".
  const filtroValido =
    !filtros.bloqueio || (bloqueios.data ?? []).some((bl) => bl.id === filtros.bloqueio);

  const colunasConsultas: Coluna<ConsultaDetalhada>[] = [
    {
      id: 'inicio',
      titulo: b.colunas.consulta,
      celula: (c) => <span className="tabular-nums">{formatarDataHora(c.inicio)}</span>,
    },
    {
      id: 'paciente',
      titulo: b.colunas.paciente,
      celula: (c) => (
        <Link
          to={`/consultas/${c.id}`}
          className="rounded font-medium hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {c.pacienteNome}
        </Link>
      ),
    },
    { id: 'medico', titulo: b.colunas.quem, celula: (c) => c.medicoNome },
  ];

  const colunasBloqueios: Coluna<BloqueioDetalhado>[] = [
    { id: 'quem', titulo: b.colunas.quem, celula: quem },
    {
      id: 'periodo',
      titulo: b.colunas.periodo,
      celula: (bl) => <span className="tabular-nums">{descreverPeriodo(bl)}</span>,
    },
    {
      id: 'motivo',
      titulo: b.colunas.motivo,
      celula: (bl) => (
        <>
          {b.motivos[bl.motivo]}
          {bl.observacao && (
            <span className="block text-[12.5px] text-text-muted">{bl.observacao}</span>
          )}
        </>
      ),
    },
    {
      id: 'atingidas',
      titulo: b.colunas.atingidas,
      className: 'text-right',
      celula: (bl) =>
        bl.consultasAtingidas > 0 ? (
          <button
            type="button"
            onClick={() => definir({ bloqueio: bl.id })}
            className="rounded font-semibold text-warning tabular-nums hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {bl.consultasAtingidas}
          </button>
        ) : (
          <span className="tabular-nums text-text-muted">0</span>
        ),
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo={b.titulo}
        descricao={b.descricao}
        acoes={
          podeBloquear && (
            <Button iconeEsquerda={<CalendarX size={18} />} onClick={acoes.novo}>
              {b.novo}
            </Button>
          )
        }
      />

      <div className="space-y-5">
        <Card
          titulo={b.cards.atingidas}
          extra={
            <FiltroSelect
              rotulo={b.filtroBloqueio}
              valor={filtroValido ? filtros.bloqueio : ''}
              aoMudar={(valor) => definir({ bloqueio: valor })}
              opcoes={[
                { valor: '', rotulo: b.todosBloqueios },
                ...(bloqueios.data ?? []).map((bl) => ({
                  valor: bl.id,
                  rotulo: b.acoesDe(quem(bl), descreverPeriodo(bl)),
                })),
              ]}
            />
          }
        >
          <DataTable
            legenda={b.cards.atingidas}
            colunas={colunasConsultas}
            linhas={atingidas.data}
            carregando={!atingidas.data && !atingidas.erro}
            erro={atingidas.erro}
            aoTentarNovamente={atingidas.recarregar}
            chave={(c) => c.id}
            nomeDaLinha={(c) => `${c.pacienteNome}, ${formatarDataHora(c.inicio)}`}
            mensagemVazia={b.semAtingidas}
            acoes={(c) => (
              <MenuAcoes
                nome={`${c.pacienteNome}, ${formatarDataHora(c.inicio)}`}
                acoes={[
                  {
                    rotulo: b.acoes.reagendar,
                    icone: CalendarClock,
                    href: `/consultas/${c.id}/editar`,
                    permissao: 'agenda.editar',
                  },
                  {
                    rotulo: b.acoes.cancelar,
                    icone: XCircle,
                    aoClicar: () => acoesConsulta.cancelar(c),
                    perigo: true,
                    permissao: 'agenda.editar',
                  },
                ]}
              />
            )}
          />
        </Card>

        <Card titulo={b.cards.vigentes}>
          <DataTable
            legenda={b.cards.vigentes}
            colunas={colunasBloqueios}
            linhas={bloqueios.data}
            carregando={!bloqueios.data && !bloqueios.erro}
            erro={bloqueios.erro}
            aoTentarNovamente={bloqueios.recarregar}
            chave={(bl) => bl.id}
            nomeDaLinha={(bl) => b.acoesDe(quem(bl), descreverPeriodo(bl))}
            mensagemVazia={b.semBloqueios}
            acoes={(bl) => (
              <MenuAcoes
                nome={b.acoesDe(quem(bl), descreverPeriodo(bl))}
                acoes={[
                  {
                    rotulo: b.acoes.editar,
                    icone: Pencil,
                    aoClicar: () => acoes.editar(bl),
                    permissao: 'medicos.editar',
                  },
                  {
                    rotulo: b.acoes.desfazer,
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
      </div>
      {acoes.dialogo}
      {acoesConsulta.dialogo}
    </>
  );
}
