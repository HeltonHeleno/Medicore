import { CalendarX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tbl } from '@medicore/dominio/i18n/pt-BR/bloqueios';
import type { EntradaFormBloqueio } from '@medicore/dominio/schemas/bloqueio';
import { MOTIVOS_BLOQUEIO, type BloqueioAgenda } from '@medicore/dominio/types';
import { entradaDoBloqueio } from '@medicore/dominio/utils/bloqueios-texto';
import { hojeNoFuso } from '@medicore/dominio/utils/datas';
import { useToast } from '../../hooks/useToast';
import { bloquearAgenda, editarBloqueio, previaBloqueio } from '../../services/bloqueios';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { Select } from '../ui/form/Select';
import { Textarea } from '../ui/form/Textarea';

const b = tbl;
const d = b.dialogo;

export interface MedicoOpcao {
  id: string;
  nomeExibicao: string;
}

interface Props {
  aberto: boolean;
  aoFechar: () => void;
  /** Médicos ativos para escolher; sem a lista, o médico é fixo (`medicoFixo`). */
  medicos?: readonly MedicoOpcao[];
  /** Aberto do detalhe do médico: o bloqueio é dele. */
  medicoFixo?: MedicoOpcao;
  /** Encurtar ou corrigir um bloqueio existente. */
  bloqueio?: BloqueioAgenda;
  aoSalvar?: () => void;
  /** Fase 38 (BL-50.4): o motivo já escolhido num bloqueio novo (a aba Feriados usa "feriado"). */
  motivoPadrao?: string;
}

interface Valores {
  medicoId: string;
  de: string;
  horaDe: string;
  ate: string;
  horaAte: string;
  motivo: string;
  observacao: string;
}

const iniciais = (props: Props): Valores => {
  if (props.bloqueio) {
    const e = entradaDoBloqueio(props.bloqueio);
    return {
      medicoId: e.medicoId ?? '',
      de: e.de,
      horaDe: e.horaDe ?? '',
      ate: e.ate,
      horaAte: e.horaAte ?? '',
      motivo: e.motivo,
      observacao: e.observacao ?? '',
    };
  }
  const hoje = hojeNoFuso();
  return {
    medicoId: props.medicoFixo?.id ?? '',
    de: hoje,
    horaDe: '',
    ate: hoje,
    horaAte: '',
    motivo: props.motivoPadrao ?? 'ferias',
    observacao: '',
  };
};

/**
 * Fase 31 (BL-10.2, BL-10.4) — "Bloquear agenda": escopo, período (com hora opcional), motivo e
 * a prévia de quantas consultas o bloqueio atinge. Nenhuma é cancelada (R-AG2).
 */
export function DialogoBloqueio(props: Props) {
  const { aberto, aoFechar, medicos, medicoFixo, bloqueio, aoSalvar } = props;
  const toast = useToast();
  const [valores, setValores] = useState<Valores>(() => iniciais(props));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [previa, setPrevia] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Reabrir o diálogo começa de novo (outro bloqueio ou um novo).
  const [chave, setChave] = useState<string | null>(null);
  const chaveAtual = aberto ? (bloqueio?.id ?? 'novo') : null;
  if (chaveAtual !== chave) {
    setChave(chaveAtual);
    if (chaveAtual) {
      setValores(iniciais(props));
      setErros({});
      setPrevia(null);
      setEnviando(false);
    }
  }

  // O esquema confere o motivo e trata os campos vazios (horas e observação opcionais).
  const entrada = { ...valores, medicoId: valores.medicoId || null } as EntradaFormBloqueio;

  // BL-10.2 passo 1: a prévia acompanha o que foi digitado (sem gravar nada).
  const assinatura = JSON.stringify(entrada);
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    const id = setTimeout(() => {
      previaBloqueio(JSON.parse(assinatura) as EntradaFormBloqueio)
        .then((n) => vivo && setPrevia(n))
        .catch(() => vivo && setPrevia(null));
    }, 250);
    return () => {
      vivo = false;
      clearTimeout(id);
    };
  }, [aberto, assinatura]);

  const mudar = (campo: keyof Valores) => (valor: string) =>
    setValores((v) => ({ ...v, [campo]: valor }));

  async function salvar() {
    setEnviando(true);
    setErros({});
    try {
      const r = bloqueio
        ? await editarBloqueio(bloqueio.id, entrada, bloqueio.versao)
        : await bloquearAgenda(entrada);
      toast.sucesso(bloqueio ? b.alterado : b.bloqueado(r.consultasAtingidas));
      aoSalvar?.();
      aoFechar();
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito && e.campo) setErros({ [e.campo]: e.message });
      else if (e instanceof ErroNaoEncontrado) setErros({ medicoId: e.message });
      else toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={bloqueio ? d.tituloEditar : d.tituloNovo}
      descricao={medicoFixo?.nomeExibicao}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {d.cancelar}
          </Button>
          <Button disabled={enviando} onClick={() => void salvar()}>
            {bloqueio ? d.salvar : d.bloquear}
          </Button>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        {!medicoFixo && (
          <Campo
            rotulo={d.medico}
            nome="bloqueio.medicoId"
            erro={erros.medicoId}
            className="sm:col-span-2"
          >
            <Select
              vazia={d.hospitalTodoOpcao}
              value={valores.medicoId}
              onChange={(e) => mudar('medicoId')(e.target.value)}
              opcoes={(medicos ?? []).map((m) => ({ valor: m.id, rotulo: m.nomeExibicao }))}
            />
          </Campo>
        )}
        <Campo rotulo={d.de} nome="bloqueio.de" obrigatorio erro={erros.de}>
          <Input type="date" value={valores.de} onChange={(e) => mudar('de')(e.target.value)} />
        </Campo>
        <Campo rotulo={d.horaDe} nome="bloqueio.horaDe" dica={d.dicaHora} erro={erros.horaDe}>
          <Input
            type="time"
            step={300}
            value={valores.horaDe}
            onChange={(e) => mudar('horaDe')(e.target.value)}
          />
        </Campo>
        <Campo rotulo={d.ate} nome="bloqueio.ate" obrigatorio erro={erros.ate}>
          <Input type="date" value={valores.ate} onChange={(e) => mudar('ate')(e.target.value)} />
        </Campo>
        <Campo rotulo={d.horaAte} nome="bloqueio.horaAte" dica={d.dicaHora} erro={erros.horaAte}>
          <Input
            type="time"
            step={300}
            value={valores.horaAte}
            onChange={(e) => mudar('horaAte')(e.target.value)}
          />
        </Campo>
        <Campo rotulo={d.motivo} nome="bloqueio.motivo" obrigatorio erro={erros.motivo}>
          <Select
            vazia={false}
            value={valores.motivo}
            onChange={(e) => mudar('motivo')(e.target.value)}
            opcoes={MOTIVOS_BLOQUEIO.map((m) => ({ valor: m, rotulo: b.motivos[m] }))}
          />
        </Campo>
        <Campo
          rotulo={d.observacao}
          nome="bloqueio.observacao"
          erro={erros.observacao}
          className="sm:col-span-2"
        >
          <Textarea
            rows={2}
            maxLength={300}
            value={valores.observacao}
            onChange={(e) => mudar('observacao')(e.target.value)}
          />
        </Campo>
        <p
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-border bg-bg px-4 py-3 text-[14px] sm:col-span-2"
        >
          <CalendarX size={18} aria-hidden className="mt-0.5 shrink-0 text-warning" />
          <span>{previa === null ? '…' : d.previa(previa)}</span>
        </p>
        {/* Enter no formulário envia */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
