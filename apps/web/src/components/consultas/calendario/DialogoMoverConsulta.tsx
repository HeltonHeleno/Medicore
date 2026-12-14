import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tca } from '@medicore/dominio/i18n/pt-BR/calendario-agenda';
import type { ConsultaDetalhada } from '@medicore/dominio/types';
import {
  dataDoInstante,
  dataValida,
  formatarDataHora,
  horaDoInstante,
  hojeNoFuso,
} from '@medicore/dominio/utils/datas';
import { useId, useState } from 'react';
import { useHorariosLivres } from '../../../hooks/useDados';
import { reagendarConsulta } from '../../../services/consultas';
import { Button } from '../../ui/Button';
import { EntradaData } from '../../ui/form/CampoTemporal';
import { Modal } from '../../ui/feedback/Modal';
import { SeletorHorario } from '../SeletorHorario';

interface Props {
  consulta: ConsultaDetalhada | null;
  aoFechar: () => void;
  aoMovida: (consulta: ConsultaDetalhada) => void;
}

/**
 * Fase 43 (BL-11.3, D46) — "Mover para…": a alternativa por teclado ao arrastar. Escolhe o dia e
 * um horário livre (a mesma grade do agendamento, A19); grava pelo P10 com a mesma duração, tipo
 * e motivo. Se o horário acabou de ser ocupado (E-04), avisa e mostra a grade de novo.
 */
export function DialogoMoverConsulta({ consulta, aoFechar, aoMovida }: Props) {
  const idData = useId();
  const [data, setData] = useState(() => (consulta ? dataDoInstante(consulta.inicio) : ''));
  const [hora, setHora] = useState('');
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);
  // Outra consulta escolhida: volta ao dia dela, sem horário (ajuste durante a renderização).
  const [anterior, setAnterior] = useState(consulta);
  if (consulta !== anterior) {
    setAnterior(consulta);
    if (consulta) {
      setData(dataDoInstante(consulta.inicio));
      setHora('');
      setErro(undefined);
    }
  }

  const ok = Boolean(consulta && dataValida(data));
  const horarios = useHorariosLivres(
    ok && consulta
      ? {
          medicoId: consulta.medicoId,
          data,
          duracaoMin: consulta.duracaoMin,
          pacienteId: consulta.pacienteId,
          ignorarConsultaId: consulta.id,
        }
      : {},
  );

  async function mover() {
    if (!consulta) return;
    if (!hora) {
      setErro(tca.escolhaHorario);
      return;
    }
    setSalvando(true);
    try {
      const nova = await reagendarConsulta(
        consulta.id,
        {
          pacienteId: consulta.pacienteId,
          medicoId: consulta.medicoId,
          data,
          hora,
          duracaoMin: consulta.duracaoMin,
          tipo: consulta.tipo,
          motivo: consulta.motivo,
        },
        consulta.versao,
      );
      aoMovida(nova);
    } catch (e) {
      if (e instanceof ErroConflito || e instanceof ErroValidacao) {
        setErro(e instanceof ErroValidacao ? (Object.values(e.campos)[0] ?? e.message) : e.message);
        setHora('');
        horarios.recarregar();
      } else {
        setErro(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto={consulta !== null}
      aoFechar={aoFechar}
      titulo={consulta ? tca.moverTitulo(consulta.pacienteNome) : ''}
      descricao={
        consulta ? tca.moverDescricao(formatarDataHora(consulta.inicio), consulta.medicoNome) : ''
      }
      tamanho="lg"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={() => void mover()} disabled={salvando} aria-busy={salvando}>
            {salvando ? t.formulario.salvando : tca.confirmarMover}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={idData} className="text-[13.5px] font-medium text-text">
            {tca.novaData}
          </label>
          <EntradaData
            id={idData}
            valor={data}
            min={hojeNoFuso()}
            aoMudar={(v) => {
              setData(v);
              setHora('');
              setErro(undefined);
            }}
            className="w-[11.5rem]"
          />
        </div>
        <SeletorHorario
          horarios={ok ? horarios.data : null}
          carregando={horarios.carregando || horarios.atualizando}
          valor={hora}
          aoMudar={(h) => {
            setHora(h);
            setErro(undefined);
          }}
          horarioAtual={
            consulta && data === dataDoInstante(consulta.inicio)
              ? horaDoInstante(consulta.inicio)
              : undefined
          }
          erro={erro}
          semParametros={!ok}
        />
      </div>
    </Modal>
  );
}
