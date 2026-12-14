import { useState } from 'react';
import { DEPARTAMENTOS } from '@medicore/dominio/config/departamentos';
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tle } from '@medicore/dominio/i18n/pt-BR/espera';
import {
  PERIODOS_ESPERA,
  PRIORIDADES_ESPERA,
  type PeriodoEspera,
  type PrioridadeEspera,
} from '@medicore/dominio/types';
import { useToast } from '../../hooks/useToast';
import { incluirEspera } from '../../services/espera';
import { ComboboxPaciente, type OpcaoPaciente } from '../pacientes/ComboboxPaciente';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Select } from '../ui/form/Select';
import { Textarea } from '../ui/form/Textarea';

const c = tle.campos;

export interface MedicoOpcao {
  id: string;
  nomeExibicao: string;
}

interface Props {
  aberto: boolean;
  aoFechar: () => void;
  medicos: readonly MedicoOpcao[];
}

interface Valores {
  medicoId: string;
  departamentoId: string;
  periodos: PeriodoEspera[];
  prioridade: PrioridadeEspera;
  observacao: string;
}

const INICIAIS: Valores = {
  medicoId: '',
  departamentoId: '',
  periodos: ['manha', 'tarde'],
  prioridade: 'normal',
  observacao: '',
};

/**
 * Fase 44 (BL-12.2) — "Incluir na lista de espera": paciente, médico (ou qualquer médico de um
 * departamento), períodos aceitos, prioridade e uma observação sem dado clínico.
 */
export function DialogoEspera({ aberto, aoFechar, medicos }: Props) {
  const toast = useToast();
  const [paciente, setPaciente] = useState<OpcaoPaciente | null>(null);
  const [valores, setValores] = useState<Valores>(INICIAIS);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  // Reabrir começa de novo.
  const [estavaAberto, setEstavaAberto] = useState(aberto);
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto);
    if (aberto) {
      setPaciente(null);
      setValores(INICIAIS);
      setErros({});
      setEnviando(false);
    }
  }

  const mudar = <K extends keyof Valores>(campo: K, valor: Valores[K]) =>
    setValores((v) => ({ ...v, [campo]: valor }));

  async function salvar() {
    setEnviando(true);
    setErros({});
    try {
      const item = await incluirEspera({
        pacienteId: paciente?.id ?? '',
        medicoId: valores.medicoId || null,
        departamentoId: valores.medicoId ? undefined : valores.departamentoId,
        periodos: valores.periodos,
        prioridade: valores.prioridade,
        observacao: valores.observacao,
      });
      toast.sucesso(tle.incluido(item.pacienteNome));
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito && e.campo) setErros({ [e.campo]: e.message });
      else if (e instanceof ErroNaoEncontrado) setErros({ pacienteId: e.message });
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={tle.incluirTitulo}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button onClick={() => void salvar()} disabled={enviando} aria-busy={enviando}>
            {enviando ? tle.incluindo : tle.incluir}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Campo
          rotulo={c.paciente}
          nome="pacienteId"
          obrigatorio
          erro={erros.pacienteId}
          className="sm:col-span-2"
        >
          <ComboboxPaciente valor={paciente} aoMudar={setPaciente} />
        </Campo>
        <Campo rotulo={c.medico} nome="medicoId" erro={erros.medicoId}>
          <Select
            vazia={c.qualquerMedico}
            value={valores.medicoId}
            onChange={(e) => mudar('medicoId', e.target.value)}
            opcoes={medicos.map((m) => ({ valor: m.id, rotulo: m.nomeExibicao }))}
          />
        </Campo>
        {!valores.medicoId && (
          <Campo
            rotulo={c.departamento}
            nome="departamentoId"
            obrigatorio
            erro={erros.departamentoId}
          >
            <Select
              value={valores.departamentoId}
              onChange={(e) => mudar('departamentoId', e.target.value)}
              opcoes={DEPARTAMENTOS.map((d) => ({ valor: d.id, rotulo: d.nome }))}
            />
          </Campo>
        )}
        <fieldset
          className="flex flex-col gap-2 sm:col-span-2"
          aria-describedby={erros.periodos ? 'espera-periodos-erro' : undefined}
        >
          <legend className="mb-1 text-[13.5px] font-medium text-text">
            {c.periodos}
            <span aria-hidden className="ml-0.5 text-danger">
              *
            </span>
            <span className="sr-only">{` (${t.formulario.obrigatorio})`}</span>
          </legend>
          <div className="flex flex-wrap gap-5">
            {PERIODOS_ESPERA.map((p) => (
              <Checkbox
                key={p}
                name={`periodo-${p}`}
                rotulo={tle.periodos[p]}
                checked={valores.periodos.includes(p)}
                onChange={(e) =>
                  mudar(
                    'periodos',
                    e.target.checked
                      ? [...valores.periodos, p]
                      : valores.periodos.filter((x) => x !== p),
                  )
                }
              />
            ))}
          </div>
          {erros.periodos && (
            <p id="espera-periodos-erro" className="text-[12.5px] font-medium text-danger">
              {erros.periodos}
            </p>
          )}
        </fieldset>
        <Campo rotulo={c.prioridade} nome="prioridade" obrigatorio erro={erros.prioridade}>
          <Select
            vazia={false}
            value={valores.prioridade}
            onChange={(e) => mudar('prioridade', e.target.value as PrioridadeEspera)}
            opcoes={PRIORIDADES_ESPERA.map((p) => ({ valor: p, rotulo: tle.prioridades[p] }))}
          />
        </Campo>
        <Campo
          rotulo={c.observacao}
          nome="observacao"
          dica={c.observacaoDica}
          erro={erros.observacao}
          className="sm:col-span-2"
        >
          <Textarea
            value={valores.observacao}
            onChange={(e) => mudar('observacao', e.target.value)}
            maxLength={300}
            rows={2}
          />
        </Campo>
      </form>
    </Modal>
  );
}
