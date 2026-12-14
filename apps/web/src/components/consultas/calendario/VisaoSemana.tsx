import { t } from '@medicore/dominio/i18n/pt-BR';
import { tca } from '@medicore/dominio/i18n/pt-BR/calendario-agenda';
import { LIMITE_AGENDA } from '@medicore/dominio/contrato/cadastros';
import type { ConsultaDetalhada, HorarioAgenda, StatusConsulta } from '@medicore/dominio/types';
import {
  agruparPorCelula,
  bloqueiosPorDia,
  chaveCelula,
  diasDaSemana,
  horaParaSoltar,
  linhasDaGrade,
} from '@medicore/dominio/utils/calendario-agenda';
import {
  dataDoInstante,
  diaDaSemana,
  formatarData,
  horaDoInstante,
  hojeNoFuso,
} from '@medicore/dominio/utils/datas';
import { CalendarClock, Eye } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { useBloqueios } from '../../../hooks/useBloqueios';
import { useAgenda } from '../../../hooks/useDados';
import { CELULAR, useMidia } from '../../../hooks/useMidia';
import { usePode } from '../../../hooks/useSessao';
import { useToast } from '../../../hooks/useToast';
import { horariosLivres, reagendarConsulta } from '../../../services/consultas';
import { cn } from '../../../utils/cn';
import { Card } from '../../ui/Card';
import { EmptyState, ErrorState } from '../../ui/EmptyState';
import { MenuAcoes } from '../../ui/lista/MenuAcoes';
import { SkeletonLinhas } from '../../ui/Skeleton';
import { StatusBadge } from '../../ui/StatusBadge';
import { aguardandoAutorizacao } from '@medicore/dominio/utils/convenios';
import { SeloAutorizacao } from '../SeloAutorizacao';
import { SeloEncaixe } from '../SeloEncaixe';
import { ListaAgenda, type AcoesItemAgenda } from '../ListaAgenda';
import { DialogoMoverConsulta } from './DialogoMoverConsulta';

export interface PropsVisaoCalendario {
  /** Qualquer dia da semana (ou do mês) mostrada. */
  data: string;
  medicoId?: string;
  departamentoId?: string;
  /** Texto do filtro para a legenda (", de Dr. Paulo Mendes"). */
  filtroLegenda: string;
  acoes: AcoesItemAgenda;
}

const bordaStatus: Record<StatusConsulta, string> = {
  agendada: 'border-l-primary',
  concluida: 'border-l-text-muted',
  cancelada: 'border-l-danger',
  faltou: 'border-l-warning',
};

/** `16/11` */
const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

const quando = (data: string, hora: string) =>
  `${tca.diasDaSemana[diaDaSemana(data)]}, ${ddmm(data)} às ${hora}`;

/**
 * Fase 43 (BL-11.1, BL-11.3, D46) — Visão da semana: uma tabela (dias nas colunas, faixas de 30 min
 * nas linhas) com as consultas como blocos. Consulta agendada pode ser **arrastada** para um
 * horário livre (as células onde cabe ficam marcadas durante o arraste) ou movida pelo menu
 * "Mover para…" (teclado). No celular, vira a lista do dia, com os 7 dias para escolher.
 */
export default function VisaoSemana({
  data,
  medicoId,
  departamentoId,
  filtroLegenda,
  acoes,
}: PropsVisaoCalendario) {
  const celular = useMidia(CELULAR);
  const dias = diasDaSemana(data);
  const hoje = hojeNoFuso();
  const agenda = useAgenda({ de: dias[0], ate: dias[6], medicoId, departamentoId });
  const bloqueios = useBloqueios({ vigentes: false, medicoId });
  const podeFazer = usePode();
  const toast = useToast();
  const podeMover = podeFazer('agenda.editar');
  const [movendo, setMovendo] = useState<ConsultaDetalhada | null>(null);
  const [arrastando, setArrastando] = useState<ConsultaDetalhada | null>(null);
  const [livres, setLivres] = useState<Map<string, HorarioAgenda[]>>(new Map());
  // No celular, abre no dia da URL (hoje, em "Esta semana").
  const [diaCelular, setDiaCelular] = useState(data);
  const diaNoCelular = dias.includes(diaCelular) ? diaCelular : data;

  if (agenda.erro) return <ErrorState aoTentarNovamente={agenda.recarregar} />;
  if (!agenda.data) return <SkeletonLinhas />;

  const consultas = agenda.data;
  const porDia = bloqueiosPorDia(bloqueios.data ?? [], dias, medicoId);
  const legenda = tca.legendaSemana(formatarData(dias[0]!), formatarData(dias[6]!), filtroLegenda);
  const dialogo = (
    <DialogoMoverConsulta
      consulta={movendo}
      aoFechar={() => setMovendo(null)}
      aoMovida={(c) => {
        setMovendo(null);
        toast.sucesso(tca.movida(quando(diaDe(c), horaDoInstante(c.inicio))));
      }}
    />
  );

  if (celular) {
    const doDia = consultas.filter((c) => diaDe(c) === diaNoCelular);
    return (
      <div className="space-y-4">
        <div role="group" aria-label={tca.diaNoCelular} className="grid grid-cols-7 gap-1">
          {dias.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={d === diaNoCelular}
              onClick={() => setDiaCelular(d)}
              className={cn(
                'flex flex-col items-center rounded-lg border px-1 py-1.5 text-[12px]',
                'focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                d === diaNoCelular
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border bg-card text-text',
                porDia.has(d) && d !== diaNoCelular && 'bg-bg',
              )}
            >
              <span className="sr-only">{`${tca.diasDaSemana[i]} ${formatarData(d)}`}</span>
              <span aria-hidden>{tca.diasDaSemanaCurtos[i]}</span>
              <span aria-hidden className="text-[14px] font-semibold">
                {d.slice(8)}
              </span>
            </button>
          ))}
        </div>
        {porDia.get(diaNoCelular) && (
          <p className="text-[13.5px] text-text-muted">
            {rotuloBloqueio(porDia.get(diaNoCelular)!)}
          </p>
        )}
        {doDia.length === 0 ? (
          <Card>
            <EmptyState mensagem={t.agenda.vazioDia(formatarData(diaNoCelular))} />
          </Card>
        ) : (
          <ListaAgenda consultas={doDia} visao="horario" variosDias={false} acoes={acoes} />
        )}
        {dialogo}
      </div>
    );
  }

  const linhas = linhasDaGrade(consultas);
  const celulas = agruparPorCelula(consultas);

  async function comecarArraste(e: DragEvent, c: ConsultaDetalhada) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', c.id);
    setArrastando(c);
    setLivres(new Map());
    const grades = await Promise.all(
      dias.map((d) =>
        d < hoje
          ? Promise.resolve([] as HorarioAgenda[])
          : horariosLivres(c.medicoId, d, c.duracaoMin, c.pacienteId, c.id).catch(() => []),
      ),
    );
    setLivres(new Map(dias.map((d, i) => [d, grades[i]!])));
  }

  async function soltar(dia: string, linha: string) {
    const c = arrastando;
    setArrastando(null);
    if (!c) return;
    const hora = horaParaSoltar(livres.get(dia) ?? [], linha);
    if (!hora) {
      toast.erro(tca.semHorarioNaLinha);
      return;
    }
    if (dia === diaDe(c) && hora === horaDoInstante(c.inicio)) return;
    try {
      await reagendarConsulta(
        c.id,
        {
          pacienteId: c.pacienteId,
          medicoId: c.medicoId,
          data: dia,
          hora,
          duracaoMin: c.duracaoMin,
          tipo: c.tipo,
          motivo: c.motivo,
        },
        c.versao,
      );
      toast.sucesso(tca.movida(quando(dia, hora)));
    } catch (erro) {
      toast.erro(erro instanceof Error ? erro.message : String(erro));
    }
  }

  return (
    <div className="space-y-3">
      {consultas.length >= LIMITE_AGENDA && (
        <p className="rounded-lg border border-warning/40 bg-card px-4 py-3 text-[13.5px] text-warning">
          {tca.limiteAtingido}
        </p>
      )}
      {podeMover && <p className="text-[13px] text-text-muted">{tca.arrastarDica}</p>}
      <div
        className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-card"
        role="region"
        aria-label={legenda}
        tabIndex={0}
      >
        <table className="w-full min-w-[920px] table-fixed border-collapse text-[13px]">
          <caption className="sr-only">{legenda}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="w-16 border-b border-border px-2 py-2 text-left text-[12px] font-medium text-text-muted"
              >
                {tca.horario}
              </th>
              {dias.map((d, i) => {
                const b = porDia.get(d);
                return (
                  <th
                    key={d}
                    scope="col"
                    className={cn(
                      'border-b border-l border-border px-2 py-2 text-left align-top font-medium',
                      d === hoje && 'bg-primary-light/50',
                    )}
                  >
                    <span className="block text-[12px] text-text-muted capitalize">
                      {tca.diasDaSemanaCurtos[i]}
                      {d === hoje && <span className="sr-only">, {tca.hoje}</span>}
                    </span>
                    <span className="text-[14px] text-text">{ddmm(d)}</span>
                    {b && (
                      <span className="mt-1 block text-[11.5px] font-normal text-text-muted">
                        {rotuloBloqueio(b)}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha}>
                <th
                  scope="row"
                  className="border-b border-border px-2 py-1 text-left align-top text-[12px] font-normal text-text-muted tabular-nums"
                >
                  {linha}
                </th>
                {dias.map((d) => {
                  const lista = celulas.get(chaveCelula(d, linha)) ?? [];
                  const soltavel =
                    arrastando !== null && horaParaSoltar(livres.get(d) ?? [], linha) !== null;
                  return (
                    <td
                      key={d}
                      data-dia={d}
                      data-linha={linha}
                      data-soltavel={soltavel || undefined}
                      onDragOver={(e) => {
                        if (arrastando) {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = soltavel ? 'move' : 'none';
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        void soltar(d, linha);
                      }}
                      title={soltavel ? tca.soltarAqui : undefined}
                      className={cn(
                        'h-9 border-b border-l border-border p-1 align-top',
                        porDia.get(d)?.diaInteiro && 'bg-bg',
                        soltavel &&
                          'bg-primary-light/40 outline-1 -outline-offset-1 outline-primary outline-dashed',
                      )}
                    >
                      <div className="space-y-1">
                        {lista.map((c) => (
                          <Bloco
                            key={c.id}
                            consulta={c}
                            comMedico={!medicoId}
                            podeMover={podeMover && c.status === 'agendada'}
                            aoArrastar={(e) => void comecarArraste(e, c)}
                            aoSoltarFora={() => setArrastando(null)}
                            aoMover={() => setMovendo(c)}
                          />
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialogo}
    </div>
  );
}

const diaDe = (c: { inicio: string }) => dataDoInstante(c.inicio);

function rotuloBloqueio(b: { motivo: keyof typeof tca.motivo; diaInteiro: boolean }) {
  const m = tca.motivo[b.motivo];
  return b.diaInteiro ? m : tca.bloqueioParcial(m);
}

function Bloco({
  consulta: c,
  comMedico,
  podeMover,
  aoArrastar,
  aoSoltarFora,
  aoMover,
}: {
  consulta: ConsultaDetalhada;
  comMedico: boolean;
  podeMover: boolean;
  aoArrastar: (e: DragEvent) => void;
  aoSoltarFora: () => void;
  aoMover: () => void;
}) {
  const hora = horaDoInstante(c.inicio);
  return (
    <div
      data-consulta={c.id}
      draggable={podeMover}
      onDragStart={podeMover ? aoArrastar : undefined}
      onDragEnd={aoSoltarFora}
      className={cn(
        'flex items-start gap-1 rounded-md border border-l-4 border-border bg-card px-1.5 py-1',
        bordaStatus[c.status],
        podeMover && 'cursor-grab active:cursor-grabbing',
      )}
    >
      <Link
        to={`/consultas/${c.id}`}
        className="min-w-0 flex-1 rounded focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        draggable={false}
      >
        <span className="block truncate font-medium">
          <span className="tabular-nums">{hora}</span> {c.pacienteNome}
        </span>
        {/* O nome acessível vem do texto visível (axe label-content-name-mismatch). */}
        {comMedico && (
          <span className="block truncate text-[11.5px] text-text-muted">
            <span className="sr-only">, </span>
            {c.medicoNome}
          </span>
        )}
        <span className="sr-only">, </span>
        <StatusBadge status={c.status} className="mt-0.5 px-1.5 py-0.5 text-[11px]" />
        {c.encaixe && (
          <>
            <span className="sr-only">, </span>
            <SeloEncaixe className="mt-0.5 px-1.5 text-[11px]" />
          </>
        )}
        {aguardandoAutorizacao(c) && (
          <>
            <span className="sr-only">, </span>
            <SeloAutorizacao className="mt-0.5 px-1.5 text-[11px]" />
          </>
        )}
      </Link>
      <MenuAcoes
        nome={`${c.pacienteNome}, ${hora}`}
        acoes={[
          { rotulo: t.agenda.acoes.ver, icone: Eye, href: `/consultas/${c.id}` },
          ...(podeMover
            ? [{ rotulo: tca.moverPara, icone: CalendarClock, aoClicar: aoMover }]
            : []),
        ]}
      />
    </div>
  );
}
