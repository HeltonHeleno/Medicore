import { CalendarCheck, CalendarPlus, ListPlus, UserMinus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEPARTAMENTOS } from '@medicore/dominio/config/departamentos';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import type {
  ItemEsperaDetalhado,
  PrioridadeEspera,
  VagaComSugestoes,
} from '@medicore/dominio/types';
import {
  dataDoInstante,
  formatarData,
  formatarDataCurta,
  horaDoInstante,
} from '@medicore/dominio/utils/datas';
import { DialogoEspera } from '../../components/espera/DialogoEspera';
import { DialogoRetirarEspera } from '../../components/espera/DialogoRetirarEspera';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FiltroSelect } from '../../components/ui/lista/BarraFiltros';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { MenuAcoes } from '../../components/ui/lista/MenuAcoes';
import { useListaMedicos } from '../../hooks/useDados';
import { useEspera, useVagasLiberadas } from '../../hooks/useEspera';
import { useFiltrosUrl } from '../../hooks/useFiltrosUrl';
import { usePermissao } from '../../hooks/useSessao';
import { cn } from '../../utils/cn';

const PADROES = { situacao: 'aguardando', medico: '', departamento: '', vaga: '' };

const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Seg, 23/11 às 10:00" */
const quando = (inicio: string) =>
  `${capitalizar(formatarDataCurta(dataDoInstante(inicio)))} às ${horaDoInstante(inicio)}`;

const COR_PRIORIDADE: Record<PrioridadeEspera, string> = {
  urgente: 'border-danger/50 text-danger',
  alta: 'border-warning/50 text-warning',
  normal: 'border-border-input text-text-muted',
};

function SeloPrioridade({ prioridade }: { prioridade: PrioridadeEspera }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit rounded-full border px-2 py-0.5 text-[12px] font-semibold',
        COR_PRIORIDADE[prioridade],
      )}
    >
      {tle.prioridades[prioridade]}
    </span>
  );
}

const destinoDe = (i: ItemEsperaDetalhado) =>
  i.medicoNome ?? `${tle.campos.qualquerMedico} (${i.departamentoNome})`;

const linkAgendar = (pacienteId: string, medicoId?: string | null, inicio?: string) => {
  const p = new URLSearchParams({ pacienteId });
  if (medicoId) p.set('medicoId', medicoId);
  if (inicio) {
    p.set('data', dataDoInstante(inicio));
    p.set('hora', horaDoInstante(inicio));
  }
  return `/consultas/nova?${p.toString()}`;
};

/** BL-12.3: um horário liberado com os primeiros compatíveis (A25), em ordem de chamada. */
function Vaga({
  vaga,
  destaque,
  podeAgendar,
}: {
  vaga: VagaComSugestoes;
  destaque: boolean;
  podeAgendar: boolean;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!destaque || !titulo.current) return;
    titulo.current.scrollIntoView?.({ block: 'center' });
    titulo.current.focus();
  }, [destaque]);
  const horario = quando(vaga.inicio);
  return (
    <li
      data-vaga={vaga.consultaId}
      className={cn(
        'rounded-[var(--radius-card)] border px-4 py-3',
        destaque ? 'border-primary bg-primary-light/30' : 'border-border',
      )}
    >
      <h3 ref={titulo} tabIndex={-1} className="text-[15px] font-semibold focus:outline-none">
        {tle.vaga(horario, vaga.medicoNome)}
      </h3>
      <p className="text-[13px] text-text-muted">
        {tle.causa[vaga.causa]} · {tle.compativeis(vaga.compativeis)}
      </p>
      <ol className="mt-2 space-y-2">
        {vaga.sugestoes.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SeloPrioridade prioridade={s.prioridade} />
            <span className="font-medium">{s.pacienteNome}</span>
            <span className="text-[13px] text-text-muted">{tle.esperandoHa(s.diasEsperando)}</span>
            {podeAgendar && (
              <ButtonLink
                to={linkAgendar(s.pacienteId, vaga.medicoId, vaga.inicio)}
                variante="contorno"
                tamanho="sm"
                className="ml-auto"
                iconeEsquerda={<CalendarCheck size={15} />}
                aria-label={tle.agendarNaVaga(s.pacienteNome, horario)}
              >
                {tle.agendar}
              </ButtonLink>
            )}
          </li>
        ))}
      </ol>
      {vaga.compativeis > vaga.sugestoes.length && (
        <p className="mt-1 text-[13px] text-text-muted">
          {tle.maisCompativeis(vaga.compativeis - vaga.sugestoes.length)}
        </p>
      )}
    </li>
  );
}

/**
 * /consultas/espera — Fase 44 (BL-12.2–12.4, D47): os horários liberados com quem chamar (A25) e a
 * lista de espera. Nada é agendado sozinho: a Recepção liga e agenda (P9), e o pedido sai.
 */
export default function ListaEspera() {
  const { filtros, definir } = useFiltrosUrl(PADROES);
  const podeEditar = usePermissao('agenda.editar');
  const [incluindo, setIncluindo] = useState(false);
  const [retirando, setRetirando] = useState<ItemEsperaDetalhado | null>(null);
  const medicos = useListaMedicos({ status: 'ativos', porPagina: 200 });
  const vagas = useVagasLiberadas(filtros.medico ? { medicoId: filtros.medico } : {});
  const situacao = (['aguardando', 'encerradas', 'todas'] as const).find(
    (s) => s === filtros.situacao,
  );
  const lista = useEspera({
    situacao: situacao ?? 'aguardando',
    medicoId: filtros.medico || undefined,
    departamentoId: filtros.departamento || undefined,
  });

  const colunas: Coluna<ItemEsperaDetalhado>[] = [
    {
      id: 'paciente',
      titulo: tle.campos.paciente,
      celula: (i) => (
        <>
          <Link
            to={`/pacientes/${i.pacienteId}`}
            className="rounded font-medium hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {i.pacienteNome}
          </Link>
          {i.observacao && (
            <span className="block text-[12.5px] text-text-muted">{i.observacao}</span>
          )}
        </>
      ),
    },
    { id: 'destino', titulo: tle.campos.medico, celula: destinoDe },
    {
      id: 'periodos',
      titulo: tle.campos.periodos,
      celula: (i) => i.periodos.map((p) => tle.periodos[p]).join(', '),
    },
    {
      id: 'prioridade',
      titulo: tle.campos.prioridade,
      celula: (i) => <SeloPrioridade prioridade={i.prioridade} />,
    },
    {
      id: 'espera',
      titulo: tle.filtros.situacao,
      celula: (i) => (
        <>
          <span className="block">{tle.esperandoHa(i.diasEsperando)}</span>
          <span
            className={cn(
              'block text-[12.5px]',
              i.situacao === 'vencida' ? 'font-semibold text-warning' : 'text-text-muted',
            )}
          >
            {i.situacao === 'encerrada'
              ? tle.saiuEm(
                  formatarData(dataDoInstante(i.saida!.em)),
                  tle.motivosSaida[i.saida!.motivo] +
                    (i.saida!.detalhe ? ` (${i.saida!.detalhe})` : ''),
                )
              : i.situacao === 'vencida'
                ? tle.vencidaEm(formatarData(i.venceEm))
                : tle.venceEm(formatarData(i.venceEm))}
          </span>
        </>
      ),
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo={tle.titulo}
        descricao={tle.descricao}
        acoes={
          podeEditar && (
            <Button iconeEsquerda={<ListPlus size={18} />} onClick={() => setIncluindo(true)}>
              {tle.incluir}
            </Button>
          )
        }
      />

      <div className="space-y-5">
        <Card titulo={tle.vagasTitulo}>
          <p className="mb-3 text-[13.5px] text-text-muted">{tle.vagasDescricao}</p>
          {vagas.data && vagas.data.length === 0 ? (
            <p className="text-[14px] text-text-muted">{tle.vagasVazio}</p>
          ) : (
            <ul className="space-y-3">
              {(vagas.data ?? []).map((v) => (
                <Vaga
                  key={`${v.medicoId}-${v.inicio}`}
                  vaga={v}
                  destaque={filtros.vaga === v.consultaId}
                  podeAgendar={podeEditar}
                />
              ))}
            </ul>
          )}
        </Card>

        <Card titulo={tle.titulo}>
          <div className="mb-4 flex flex-wrap gap-3">
            <FiltroSelect
              rotulo={tle.filtros.situacao}
              valor={situacao ?? 'aguardando'}
              aoMudar={(valor) => definir({ situacao: valor })}
              opcoes={[
                { valor: 'aguardando', rotulo: tle.filtros.aguardando },
                { valor: 'encerradas', rotulo: tle.filtros.encerradas },
                { valor: 'todas', rotulo: tle.filtros.todas },
              ]}
            />
            <FiltroSelect
              rotulo={tle.campos.medico}
              valor={filtros.medico}
              aoMudar={(valor) => definir({ medico: valor })}
              opcoes={[
                { valor: '', rotulo: tle.filtros.todas },
                ...(medicos.data?.itens ?? []).map((m) => ({
                  valor: m.id,
                  rotulo: m.nomeExibicao,
                })),
              ]}
            />
            <FiltroSelect
              rotulo={tle.campos.departamento}
              valor={filtros.departamento}
              aoMudar={(valor) => definir({ departamento: valor })}
              opcoes={[
                { valor: '', rotulo: tle.filtros.todas },
                ...DEPARTAMENTOS.map((d) => ({ valor: d.id, rotulo: d.nome })),
              ]}
            />
          </div>
          <DataTable
            legenda={tle.legenda(lista.data?.length ?? 0)}
            colunas={colunas}
            linhas={lista.data}
            carregando={!lista.data && !lista.erro}
            erro={lista.erro}
            aoTentarNovamente={lista.recarregar}
            chave={(i) => i.id}
            nomeDaLinha={(i) => i.pacienteNome}
            mensagemVazia={
              filtros.medico || filtros.departamento || situacao !== 'aguardando'
                ? tle.vazioFiltro
                : tle.vazio
            }
            destacar={(i) => i.situacao === 'vencida'}
            acoes={(i) =>
              i.situacao === 'encerrada' ? null : (
                <MenuAcoes
                  nome={i.pacienteNome}
                  acoes={[
                    {
                      rotulo: tle.agendar,
                      icone: CalendarPlus,
                      href: linkAgendar(i.pacienteId, i.medicoId),
                      permissao: 'agenda.editar',
                    },
                    {
                      rotulo: tle.retirar,
                      icone: UserMinus,
                      aoClicar: () => setRetirando(i),
                      perigo: true,
                      permissao: 'agenda.editar',
                    },
                  ]}
                />
              )
            }
          />
        </Card>
      </div>

      <DialogoEspera
        aberto={incluindo}
        aoFechar={() => setIncluindo(false)}
        medicos={(medicos.data?.itens ?? []).map((m) => ({
          id: m.id,
          nomeExibicao: m.nomeExibicao,
        }))}
      />
      <DialogoRetirarEspera item={retirando} aoFechar={() => setRetirando(null)} />
    </>
  );
}
