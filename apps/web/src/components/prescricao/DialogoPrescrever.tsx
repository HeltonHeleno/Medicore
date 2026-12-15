import { OctagonAlert, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import {
  esquemaPrescricao,
  MAX_ITENS_PRESCRICAO,
  type EntradaItemPrescricao,
} from '@medicore/dominio/schemas/prescricao';
import type {
  EstoqueMedicamento,
  InternacaoDetalhada,
  Paciente,
  PrescricaoDetalhada,
  UnidadeDose,
  Via,
} from '@medicore/dominio/types';
import { INTERVALOS_H, UNIDADES_DOSE, VIAS } from '@medicore/dominio/types/prescricao';
import { gerarId } from '@medicore/dominio/utils/id';
import { alertasDoItem, nomeDoMedicamento } from '@medicore/dominio/utils/prescricao';
import { useColecao } from '../../hooks/useColecao';
import { useListaMedicos } from '../../hooks/useDados';
import { useEstoque } from '../../hooks/useDadosOperacoes';
import { useSessao } from '../../hooks/useSessao';
import { COM_LOGIN } from '../../services/acesso';
import { obterPaciente } from '../../services/pacientes';
import { ASSINATURA_COM_SENHA, prescrever, renovar } from '../../services/prescricao';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Input } from '../ui/form/Input';
import { Select } from '../ui/form/Select';
import { Textarea } from '../ui/form/Textarea';
import { SkeletonLinhas } from '../ui/Skeleton';

/** Um item como está na tela. */
interface ItemTela {
  chave: string;
  medicamentoId: string;
  dose: string;
  unidade: UnidadeDose | '';
  via: Via | '';
  /** `h8` (a cada 8 h), `unica` ou `se_necessario`. */
  frequencia: string;
  condicao: string;
  duracaoDias: string;
  observacao: string;
  justificativaAlergia: string;
  justificativaDose: string;
}

const itemVazio = (): ItemTela => ({
  chave: gerarId(),
  medicamentoId: '',
  dose: '',
  unidade: '',
  via: '',
  frequencia: '',
  condicao: '',
  duracaoDias: '',
  observacao: '',
  justificativaAlergia: '',
  justificativaDose: '',
});

/** Renovação: os itens que não foram suspensos, iguais. */
const itensDe = (p: PrescricaoDetalhada): ItemTela[] =>
  p.itens
    .filter((i) => !i.suspensao)
    .map((i) => ({
      ...itemVazio(),
      medicamentoId: i.medicamentoId,
      dose: String(i.dose).replace('.', ','),
      unidade: i.unidade,
      via: i.via,
      frequencia: i.frequencia.tipo === 'intervalo' ? `h${i.frequencia.horas}` : i.frequencia.tipo,
      condicao: i.frequencia.tipo === 'se_necessario' ? i.frequencia.condicao : '',
      duracaoDias: i.duracaoDias ? String(i.duracaoDias) : '',
      observacao: i.observacao ?? '',
      justificativaAlergia: i.alertas.alergia?.justificativa ?? '',
      justificativaDose: i.alertas.doseMaxima?.justificativa ?? '',
    }));

const numero = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(',', '.')));

function paraEntrada(i: ItemTela): EntradaItemPrescricao {
  const frequencia = i.frequencia.startsWith('h')
    ? { tipo: 'intervalo' as const, horas: Number(i.frequencia.slice(1)) }
    : i.frequencia === 'unica'
      ? { tipo: 'unica' as const }
      : i.frequencia === 'se_necessario'
        ? { tipo: 'se_necessario' as const, condicao: i.condicao }
        : (undefined as never);
  return {
    medicamentoId: i.medicamentoId,
    dose: i.dose.trim() === '' ? (undefined as never) : numero(i.dose),
    unidade: (i.unidade || undefined) as never,
    via: (i.via || undefined) as never,
    frequencia,
    duracaoDias: i.duracaoDias,
    observacao: i.observacao,
    justificativaAlergia: i.justificativaAlergia,
    justificativaDose: i.justificativaDose,
  } as EntradaItemPrescricao;
}

const OPCOES_FREQUENCIA = [
  ...INTERVALOS_H.map((h) => ({ valor: `h${h}`, rotulo: tpr.frequencias.intervalo(h) })),
  { valor: 'unica', rotulo: tpr.frequencias.unica },
  { valor: 'se_necessario', rotulo: tpr.frequencias.se_necessario },
];

interface DialogoPrescreverProps {
  internacao: InternacaoDetalhada | null;
  /** Renovar esta prescrição (os itens vêm dela); sem ela, prescrever do zero. */
  renovando?: PrescricaoDetalhada | null;
  aoFechar: () => void;
  aoAssinar: (p: PrescricaoDetalhada) => void;
  aoErro: (e: unknown) => void;
}

/**
 * BL-21.1 (D51): os itens (medicamento, dose, via, frequência, duração), os alertas de cada item
 * (alergia, dose acima da máxima, controlado) e a assinatura — com login, a senha e o código do
 * autenticador; sem login (demonstração), o médico escolhido e a confirmação.
 */
export function DialogoPrescrever({
  internacao,
  renovando,
  aoFechar,
  aoAssinar,
  aoErro,
}: DialogoPrescreverProps) {
  const aberto = internacao !== null;
  const sessao = useSessao();
  const estoque = useEstoque({ status: 'ativos', porPagina: 500 });
  const medicos = useListaMedicos({ status: 'ativos', porPagina: 200 });
  const paciente = useColecao<Paciente | null>(
    () => (internacao ? obterPaciente(internacao.pacienteId) : Promise.resolve(null)),
    [internacao?.pacienteId],
  );
  const [itens, setItens] = useState<ItemTela[]>([itemVazio()]);
  const [medicoId, setMedicoId] = useState('');
  const [confirmo, setConfirmo] = useState(false);
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const chave = `${internacao?.id ?? ''}|${renovando?.id ?? ''}`;
  const [chaveAntes, setChaveAntes] = useState<string | null>(null);
  if (aberto && chave !== chaveAntes) {
    setChaveAntes(chave);
    setItens(renovando ? itensDe(renovando) : [itemVazio()]);
    setMedicoId(renovando?.responsavelId ?? internacao?.medicoResponsavelId ?? '');
    setConfirmo(false);
    setSenha('');
    setCodigo('');
    setErros({});
    setEnviando(false);
  }
  if (!aberto && chaveAntes !== null) setChaveAntes(null);

  const lista: readonly EstoqueMedicamento[] = estoque.data?.itens ?? [];
  const medicamento = (id: string) => lista.find((e) => e.medicamento.id === id)?.medicamento;
  const mudar = (i: number, m: Partial<ItemTela>) =>
    setItens((atual) => atual.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const erro = (campo: string) => erros[campo];
  // D51: com login, a senha (e o MFA); a conta de demonstração não tem senha e confirma na tela.
  const comLogin = ASSINATURA_COM_SENHA && COM_LOGIN;
  const comSenha = comLogin && !sessao?.usuario.demonstracao;

  async function assinar() {
    if (!internacao) return;
    const entrada = {
      internacaoId: internacao.id,
      ...(comLogin ? {} : { medicoId }),
      itens: itens.map(paraEntrada),
    };
    // Os erros dos itens na tela, antes de assinar (o serviço confere de novo).
    const r = esquemaPrescricao.safeParse(entrada);
    const novos: Record<string, string> = r.success ? {} : ErroValidacao.deZod(r.error).campos;
    if (comSenha) {
      if (!senha) novos.senha = t.validacao.obrigatorio;
    } else {
      if (!comLogin && !medicoId) novos.medicoId = t.validacao.selecione;
      if (!confirmo) novos.confirmo = t.validacao.obrigatorio;
    }
    if (Object.keys(novos).length) {
      setErros(novos);
      return;
    }
    setEnviando(true);
    setErros({});
    const assinatura = comSenha
      ? { senha, ...(codigo.trim() ? { codigo: codigo.trim() } : {}) }
      : {};
    try {
      const p = renovando
        ? await renovar(renovando.id, entrada, assinatura, renovando.versao)
        : await prescrever(entrada, assinatura);
      aoAssinar(p);
    } catch (e) {
      setEnviando(false);
      if (e instanceof ErroValidacao) setErros(e.campos);
      else if (e instanceof ErroConflito && e.campo) setErros({ [e.campo]: e.message });
      else aoErro(e);
    }
  }

  const carregando = !estoque.data || !medicos.data || paciente.data === null;
  const titulo = renovando ? tpr.renovar : tpr.prescrever;

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={titulo}
      descricao={internacao ? `${internacao.pacienteNome} · ${internacao.leitoCodigo}` : undefined}
      tamanho="lg"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button disabled={enviando || carregando} onClick={() => void assinar()}>
            {enviando ? t.formulario.salvando : tpr.assinar}
          </Button>
        </>
      }
    >
      {carregando ? (
        <SkeletonLinhas linhas={6} />
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void assinar();
          }}
          className="space-y-4"
        >
          {erro('internacaoId') && (
            <p role="alert" className="text-[14px] font-medium text-danger">
              {erro('internacaoId')}
            </p>
          )}
          {itens.map((item, i) => {
            const m = medicamento(item.medicamentoId);
            const p = `itens.${i}`;
            const alertas =
              m && paciente.data
                ? alertasDoItem(
                    { dose: numero(item.dose), unidade: (item.unidade || 'mg') as UnidadeDose },
                    m,
                    paciente.data,
                  )
                : undefined;
            const temDoseMax = !!alertas?.doseMaxima && !!item.unidade;
            return (
              <fieldset
                key={item.chave}
                className="min-w-0 space-y-3 rounded-lg border border-border p-3 sm:p-4"
              >
                <legend className="px-1 text-[14px] font-semibold">{tpr.item(i + 1)}</legend>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                  <Campo
                    rotulo={tpr.campos.medicamento}
                    nome={`${p}.medicamentoId`}
                    obrigatorio
                    erro={erro(`${p}.medicamentoId`)}
                  >
                    <Select
                      value={item.medicamentoId}
                      onChange={(e) =>
                        mudar(i, {
                          medicamentoId: e.target.value,
                          justificativaAlergia: '',
                          justificativaDose: '',
                        })
                      }
                      opcoes={lista.map((e) => ({
                        valor: e.medicamento.id,
                        rotulo: nomeDoMedicamento(e.medicamento),
                      }))}
                    />
                  </Campo>
                  {itens.length > 1 && (
                    <Button
                      variante="suave"
                      tamanho="sm"
                      onClick={() => setItens((a) => a.filter((_, j) => j !== i))}
                      aria-label={tpr.removerItem(i + 1)}
                      className="sm:mt-6"
                    >
                      <Trash2 size={16} aria-hidden />
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Campo
                    rotulo={tpr.campos.dose}
                    nome={`${p}.dose`}
                    obrigatorio
                    erro={erro(`${p}.dose`)}
                  >
                    <Input
                      inputMode="decimal"
                      autoComplete="off"
                      value={item.dose}
                      onChange={(e) => mudar(i, { dose: e.target.value })}
                    />
                  </Campo>
                  <Campo
                    rotulo={tpr.campos.unidade}
                    nome={`${p}.unidade`}
                    obrigatorio
                    erro={erro(`${p}.unidade`)}
                  >
                    <Select
                      value={item.unidade}
                      onChange={(e) => mudar(i, { unidade: e.target.value as UnidadeDose })}
                      opcoes={UNIDADES_DOSE.map((u) => ({ valor: u, rotulo: tpr.unidades[u] }))}
                    />
                  </Campo>
                  <Campo
                    rotulo={tpr.campos.via}
                    nome={`${p}.via`}
                    obrigatorio
                    erro={erro(`${p}.via`)}
                  >
                    <Select
                      value={item.via}
                      onChange={(e) => mudar(i, { via: e.target.value as Via })}
                      opcoes={VIAS.map((v) => ({ valor: v, rotulo: tpr.vias[v] }))}
                    />
                  </Campo>
                  <Campo
                    rotulo={tpr.campos.frequencia}
                    nome={`${p}.frequencia`}
                    obrigatorio
                    erro={erro(`${p}.frequencia`) ?? erro(`${p}.frequencia.horas`)}
                  >
                    <Select
                      value={item.frequencia}
                      onChange={(e) => mudar(i, { frequencia: e.target.value })}
                      opcoes={OPCOES_FREQUENCIA}
                    />
                  </Campo>
                  {item.frequencia === 'se_necessario' && (
                    <Campo
                      rotulo={tpr.campos.condicao}
                      nome={`${p}.frequencia.condicao`}
                      obrigatorio
                      erro={erro(`${p}.frequencia.condicao`)}
                    >
                      <Input
                        maxLength={120}
                        value={item.condicao}
                        onChange={(e) => mudar(i, { condicao: e.target.value })}
                      />
                    </Campo>
                  )}
                  <Campo
                    rotulo={tpr.campos.duracao}
                    nome={`${p}.duracaoDias`}
                    erro={erro(`${p}.duracaoDias`)}
                  >
                    <Input
                      inputMode="numeric"
                      autoComplete="off"
                      value={item.duracaoDias}
                      onChange={(e) => mudar(i, { duracaoDias: e.target.value })}
                    />
                  </Campo>
                </div>
                <Campo
                  rotulo={tpr.campos.observacao}
                  nome={`${p}.observacao`}
                  erro={erro(`${p}.observacao`)}
                >
                  <Input
                    maxLength={300}
                    value={item.observacao}
                    onChange={(e) => mudar(i, { observacao: e.target.value })}
                  />
                </Campo>

                {alertas?.alergia && (
                  <div className="space-y-2 rounded-lg border border-danger/40 bg-danger-bg p-3">
                    <p className="flex items-start gap-2 text-[13.5px] font-semibold text-danger">
                      <OctagonAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
                      {tpr.alertaAlergia(alertas.alergia)}
                    </p>
                    <Campo
                      rotulo={tpr.justificativa}
                      nome={`${p}.justificativaAlergia`}
                      obrigatorio
                      erro={erro(`${p}.justificativaAlergia`)}
                    >
                      <Textarea
                        rows={2}
                        maxLength={300}
                        value={item.justificativaAlergia}
                        onChange={(e) => mudar(i, { justificativaAlergia: e.target.value })}
                      />
                    </Campo>
                  </div>
                )}
                {temDoseMax && (
                  <div className="space-y-2 rounded-lg border border-warning/50 p-3">
                    <p className="flex items-start gap-2 text-[13.5px] font-semibold text-warning">
                      <ShieldAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
                      {tpr.alertaDoseMaxima(alertas!.doseMaxima!)}
                    </p>
                    <Campo
                      rotulo={tpr.justificativa}
                      nome={`${p}.justificativaDose`}
                      obrigatorio
                      erro={erro(`${p}.justificativaDose`)}
                    >
                      <Textarea
                        rows={2}
                        maxLength={300}
                        value={item.justificativaDose}
                        onChange={(e) => mudar(i, { justificativaDose: e.target.value })}
                      />
                    </Campo>
                  </div>
                )}
                {alertas?.controlado && (
                  <p className="flex items-start gap-2 text-[13px] text-text-muted">
                    <ShieldAlert size={15} aria-hidden className="mt-0.5 shrink-0 text-warning" />
                    {tpr.alertaControlado(alertas.controlado)}
                  </p>
                )}
              </fieldset>
            );
          })}
          <Button
            variante="contorno"
            iconeEsquerda={<Plus size={17} />}
            disabled={itens.length >= MAX_ITENS_PRESCRICAO}
            onClick={() => setItens((a) => [...a, itemVazio()])}
          >
            {tpr.adicionarItem}
          </Button>

          <fieldset className="min-w-0 space-y-3 rounded-lg border border-border bg-bg p-3 sm:p-4">
            <legend className="px-1 text-[14px] font-semibold">{tpr.assinarTitulo}</legend>
            <p className="text-[13.5px] text-text-muted">{tpr.assinarTexto(itens.length)}</p>
            {comSenha ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo
                  rotulo={tpr.senha}
                  nome="senha"
                  obrigatorio
                  dica={
                    (sessao?.usuario.nomeExibicao ?? sessao?.usuario.nome)
                      ? tpr.assinandoComo(sessao.usuario.nomeExibicao ?? sessao.usuario.nome)
                      : undefined
                  }
                  erro={erro('senha')}
                >
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                  />
                </Campo>
                <Campo
                  rotulo={tpr.codigoMfa}
                  nome="codigo"
                  dica={tpr.codigoDica}
                  erro={erro('codigo')}
                >
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                  />
                </Campo>
              </div>
            ) : (
              <>
                <Campo
                  rotulo={tpr.medicoQueAssina}
                  nome="medicoId"
                  obrigatorio
                  erro={erro('medicoId')}
                >
                  <Select
                    value={medicoId}
                    onChange={(e) => setMedicoId(e.target.value)}
                    opcoes={(medicos.data?.itens ?? []).map((m) => ({
                      valor: m.id,
                      rotulo: m.nomeExibicao,
                    }))}
                  />
                </Campo>
                <Checkbox
                  name="confirmo"
                  rotulo={tpr.confirmarSemLogin}
                  checked={confirmo}
                  onChange={(e) => setConfirmo(e.target.checked)}
                  erro={erro('confirmo')}
                />
              </>
            )}
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
