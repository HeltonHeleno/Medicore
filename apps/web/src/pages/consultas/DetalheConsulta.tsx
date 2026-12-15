import { ArrowLeft, CalendarClock, CalendarX, FileCheck } from 'lucide-react';
import { useState } from 'react';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { CardLembretes } from '../../components/consultas/CardLembretes';
import { SeloConfirmada } from '../../components/consultas/SeloConfirmada';
import type { ConsultaDetalhada } from '@medicore/dominio/types';
import { aguardandoAutorizacao } from '@medicore/dominio/utils/convenios';
import { SePode } from '../../components/acesso/SePode';
import { SeloAutorizacao } from '../../components/consultas/SeloAutorizacao';
import { DialogoAutorizacao } from '../../components/convenios/DialogoAutorizacao';
import { Button } from '../../components/ui/Button';
import { Link, useParams } from 'react-router-dom';
import { AcoesConsulta } from '../../components/consultas/AcoesConsulta';
import { LinhaDoTempoConsulta } from '../../components/consultas/LinhaDoTempoConsulta';
import { AlertaAlergias } from '../../components/pacientes/AlertaAlergias';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DescricaoLista } from '../../components/ui/lista/DescricaoLista';
import { NaoEncontrado } from '../../components/ui/NaoEncontrado';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SeloEncaixe } from '../../components/consultas/SeloEncaixe';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import { useAcoesConsulta } from '../../hooks/useAcoesConsulta';
import { useConsulta } from '../../hooks/useDados';
import { useVoltarPara } from '../../hooks/useFiltrosUrl';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { ErroNaoEncontrado } from '@medicore/dominio/erros';
import {
  dataDoInstante,
  formatarDataExtenso,
  formatarDataHora,
  horaDoInstante,
} from '@medicore/dominio/utils/datas';

const a = t.agenda;
const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const classeLink =
  'rounded font-medium text-on-primary-light underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none';

/** /consultas/:id — dados, histórico (eventos) e ações conforme o status. */
export default function DetalheConsulta() {
  const { id = '' } = useParams();
  const { data: c, erro, recarregar } = useConsulta(id);
  const acoes = useAcoesConsulta();
  const [autorizar, setAutorizar] = useState<ConsultaDetalhada | null>(null);
  const voltarPara = useVoltarPara(
    c ? `/consultas?data=${dataDoInstante(c.inicio)}` : '/consultas',
  );

  if (erro instanceof ErroNaoEncontrado) {
    return (
      <NaoEncontrado
        titulo={t.erros.consultaNaoEncontrada}
        descricao={a.naoEncontradaDescricao}
        voltarPara="/consultas"
        rotuloVoltar={a.voltarAgenda}
      />
    );
  }
  if (erro) return <ErrorState aoTentarNovamente={recarregar} />;
  if (!c) return <SkeletonLinhas />;

  const titulo = a.tituloDetalhe(c.pacienteNome);
  const aguardando = aguardandoAutorizacao(c);

  return (
    <>
      <Link
        to={voltarPara}
        className="mb-3 inline-flex items-center gap-1.5 rounded text-[13.5px] text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <ArrowLeft size={15} aria-hidden />
        {a.voltarAgenda}
      </Link>
      <CabecalhoPagina
        titulo={titulo}
        breadcrumbFinal={titulo}
        aoLadoDoTitulo={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} />
            {c.encaixe && <SeloEncaixe />}
            {aguardando && <SeloAutorizacao />}
            {c.confirmacao && c.status === 'agendada' && <SeloConfirmada />}
          </span>
        }
        descricao={`${capitalizar(formatarDataExtenso(dataDoInstante(c.inicio)))} · ${horaDoInstante(c.inicio)}–${horaDoInstante(c.fim)}`}
      />

      <div className="space-y-5">
        {c.atrasada && (
          <p className="flex items-center gap-2 rounded-[var(--radius-card)] border border-danger/30 bg-danger-bg px-4 py-3 text-[14px] font-medium text-danger">
            <CalendarClock size={17} aria-hidden />
            {a.aguardandoRegistro}
          </p>
        )}
        {c.emBloqueio && (
          <p className="flex items-center gap-2 rounded-[var(--radius-card)] border border-warning/40 bg-card px-4 py-3 text-[14px] font-medium text-warning">
            <CalendarX size={17} aria-hidden />
            {a.emBloqueioDetalhe}
          </p>
        )}
        <AlertaAlergias alergias={c.pacienteAlergias} semAlergias={c.pacienteSemAlergias} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card titulo={a.cards.dados}>
            <DescricaoLista
              itens={[
                {
                  termo: a.cards.paciente,
                  descricao: (
                    <Link to={`/pacientes/${c.pacienteId}`} className={classeLink}>
                      {c.pacienteNome}
                    </Link>
                  ),
                },
                {
                  termo: a.campoMedico,
                  descricao: (
                    <Link to={`/medicos/${c.medicoId}`} className={classeLink}>
                      {c.medicoNome}
                    </Link>
                  ),
                },
                { termo: a.campoDepartamento, descricao: c.departamentoNome },
                {
                  termo: a.campoData,
                  descricao: capitalizar(formatarDataExtenso(dataDoInstante(c.inicio))),
                },
                {
                  termo: a.campoHorario,
                  descricao: `${horaDoInstante(c.inicio)}–${horaDoInstante(c.fim)} (${a.minutos(c.duracaoMin)})`,
                },
                { termo: a.campoTipo, descricao: a.tipos[c.tipo] },
                ...(c.encaixe
                  ? [
                      {
                        termo: tle.encaixe,
                        descricao: c.encaixe.justificativa,
                        largo: true,
                      },
                    ]
                  : []),
                ...(c.procedimento
                  ? [
                      {
                        termo: tcv.procedimento,
                        descricao: `${c.procedimento.codigo} — ${c.procedimento.descricao}`,
                        largo: true,
                      },
                    ]
                  : []),
                ...(c.autorizacao
                  ? [
                      {
                        termo: tcv.autorizacaoCampo,
                        descricao: c.autorizacao.numero ? (
                          tcv.autorizada(c.autorizacao.numero)
                        ) : (
                          <SeloAutorizacao />
                        ),
                      },
                    ]
                  : []),
                ...(c.confirmacao
                  ? [
                      {
                        termo: tlb.confirmacao,
                        descricao: tlb.confirmadaEm(
                          formatarDataHora(c.confirmacao.em),
                          tlb.origens[c.confirmacao.origem],
                        ),
                      },
                    ]
                  : []),
                { termo: a.campoSituacao, descricao: <StatusBadge status={c.status} /> },
                { termo: a.campoMotivo, descricao: c.motivo, largo: true },
                ...(c.motivoCancelamento
                  ? [
                      {
                        termo: a.campoMotivoCancelamento,
                        descricao: c.motivoCancelamento,
                        largo: true,
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
          <Card titulo={a.cards.acoes}>
            {aguardando && (
              <SePode acao="agenda.editar">
                <div className="mb-3">
                  <Button
                    variante="contorno"
                    iconeEsquerda={<FileCheck size={16} />}
                    onClick={() => setAutorizar(c)}
                  >
                    {tcv.informarAutorizacao}
                  </Button>
                </div>
              </SePode>
            )}
            <AcoesConsulta
              consulta={c}
              aoConcluir={() => void acoes.concluir(c)}
              aoFaltar={() => void acoes.faltou(c)}
              aoCancelar={() => acoes.cancelar(c)}
            />
          </Card>
        </div>

        <CardLembretes consultaId={c.id} />

        <Card titulo={a.cards.historico}>
          <LinhaDoTempoConsulta eventos={c.eventos} />
        </Card>
      </div>
      {acoes.dialogo}
      <DialogoAutorizacao consulta={autorizar} aoFechar={() => setAutorizar(null)} />
    </>
  );
}
