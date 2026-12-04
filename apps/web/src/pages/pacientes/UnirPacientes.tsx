import { AlertTriangle, ArrowLeftRight, GitMerge } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tdoc } from '@medicore/dominio/i18n/pt-BR/documentos';
import type { Paciente, PreviaUniao } from '@medicore/dominio/types';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { formatarData } from '@medicore/dominio/utils/datas';
import { rotuloDocumentoOculto } from '@medicore/dominio/utils/documentos-texto';
import { mascararTelefone } from '@medicore/dominio/utils/mascaras';
import { textoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { somarTextos, type CampoUniao, type LadoUniao } from '@medicore/dominio/utils/uniao';
import { ComboboxPaciente, type OpcaoPaciente } from '../../components/pacientes/ComboboxPaciente';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { Campo } from '../../components/ui/form/Campo';
import { RadioGroup } from '../../components/ui/form/RadioGroup';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useConfirmar } from '../../hooks/useConfirmar';
import { useToast } from '../../hooks/useToast';
import { previaUniao, unirPacientes } from '../../services/uniao';

const u = tdoc.uniao;
const p = t.pacientes;
const c = p.campos;

const ROTULO: Record<CampoUniao, string> = {
  nome: c.nome,
  nomeSocial: c.nomeSocial,
  identificacao: tdoc.detalhe.documento,
  dataNascimento: c.dataNascimento,
  sexo: c.sexo,
  telefone: c.telefone,
  email: c.email,
  endereco: p.secoes.endereco,
  convenio: p.cards.convenio,
  responsavel: p.cards.responsavel,
  tipoSanguineo: c.tipoSanguineo,
  contatoEmergencia: p.cards.emergencia,
};

/** O valor de um campo, em texto, para a comparação lado a lado. */
function texto(pac: Paciente, campo: CampoUniao): string {
  switch (campo) {
    case 'identificacao':
      return rotuloDocumentoOculto(pac);
    case 'dataNascimento':
      return formatarData(pac.dataNascimento);
    case 'sexo':
      return p.sexos[pac.sexo];
    case 'telefone':
      return pac.telefone ? mascararTelefone(pac.telefone) : '';
    case 'endereco':
      return pac.endereco ? p.enderecoFormatado(pac.endereco) : '';
    case 'convenio':
      return pac.convenio.tipo === 'convenio'
        ? `${pac.convenio.nome} · ${pac.convenio.carteirinha}`
        : c.particular;
    case 'responsavel':
      return pac.responsavel ? `${pac.responsavel.nome} (${pac.responsavel.parentesco})` : '';
    case 'contatoEmergencia':
      return pac.contatoEmergencia
        ? `${pac.contatoEmergencia.nome} (${pac.contatoEmergencia.parentesco})`
        : '';
    default:
      return (pac[campo] as string | undefined) ?? '';
  }
}

/**
 * Fase 32 (BL-13.4) — /pacientes/:id/unir?outro=… Compara os dois cadastros lado a lado,
 * deixa escolher campo a campo, mostra o que passa para o que fica e os conflitos (E-14).
 */
export default function UnirPacientes() {
  const { id = '' } = useParams();
  const [busca, setBusca] = useSearchParams();
  const outroId = busca.get('outro') ?? '';
  const navigate = useNavigate();
  const confirmar = useConfirmar();
  const toast = useToast();
  const [escolhas, setEscolhas] = useState<Partial<Record<CampoUniao, LadoUniao>>>({});
  const [enviando, setEnviando] = useState(false);
  const [escolhido, setEscolhido] = useState<OpcaoPaciente | null>(null);

  const previa = useAsync<PreviaUniao | null>(
    () => (outroId ? previaUniao(id, outroId) : Promise.resolve(null)),
    [id, outroId],
  );

  const escolher = (o: OpcaoPaciente | null) => {
    setEscolhido(o);
    if (o && o.id !== id) {
      setEscolhas({});
      setBusca({ outro: o.id }, { replace: true });
    }
  };

  const cabecalho = <CabecalhoPagina titulo={u.titulo} breadcrumbFinal={u.link} />;

  if (!outroId) {
    return (
      <>
        {cabecalho}
        <Card>
          <Campo
            rotulo={u.escolherOutro}
            nome="outro"
            dica={u.escolherOutroAjuda}
            erro={escolhido?.id === id ? u.erros.mesmo : undefined}
          >
            <ComboboxPaciente name="outro" valor={escolhido} aoMudar={escolher} />
          </Campo>
        </Card>
      </>
    );
  }
  if (previa.erro) return <ErrorState aoTentarNovamente={previa.recarregar} />;
  if (!previa.data) {
    return (
      <>
        {cabecalho}
        <div aria-busy="true">
          <SkeletonLinhas />
        </div>
      </>
    );
  }

  const { manter, outro, divergentes, padrao, resumo, conflitos } = previa.data;
  const final = { ...padrao, ...escolhas } as Record<CampoUniao, LadoUniao>;
  const campos = divergentes as CampoUniao[];
  const iguais = 12 - campos.length;
  // Fase 33: as alergias registradas dos dois e o texto antigo ainda não revisado.
  const alergias = somarTextos(textoAlergias(manter), textoAlergias(outro));
  const observacoes = somarTextos(manter.observacoes, outro.observacoes);
  const movidos = (Object.keys(resumo) as (keyof typeof resumo)[]).filter((k) => resumo[k] > 0);
  const nomeManter = nomeExibicaoPaciente(manter);
  const nomeOutro = nomeExibicaoPaciente(outro);

  async function unir() {
    const ok = await confirmar({
      titulo: u.confirmarTitulo,
      mensagem: u.confirmarMensagem(nomeOutro, nomeManter),
      rotuloConfirmar: u.confirmar,
      perigo: true,
    });
    if (!ok) return;
    setEnviando(true);
    try {
      await unirPacientes(
        manter.id,
        { outroId: outro.id, versaoOutro: outro.versao, escolhas },
        manter.versao,
      );
      toast.sucesso(u.sucesso(nomeManter));
      navigate(`/pacientes/${manter.id}`);
    } catch (e) {
      setEnviando(false);
      toast.erro(e instanceof Error ? e.message : t.erros.inesperadoTitulo);
      previa.recarregar();
    }
  }

  const lado = (titulo: string, pac: Paciente, destaque: boolean) => (
    <div
      className={
        destaque
          ? 'rounded-[var(--radius-card)] border-2 border-primary bg-card p-4'
          : 'rounded-[var(--radius-card)] border border-border bg-card p-4'
      }
    >
      <p className="text-[12.5px] font-medium tracking-wide text-text-muted uppercase">{titulo}</p>
      <Link
        to={`/pacientes/${pac.id}`}
        className="mt-1 block text-[16px] font-semibold text-text hover:underline"
      >
        {nomeExibicaoPaciente(pac)}
      </Link>
      <p className="text-[13.5px] text-text-muted">
        {formatarData(pac.dataNascimento)} ·{' '}
        <span className="tabular-nums">{rotuloDocumentoOculto(pac)}</span>
        {!pac.ativo && ` · ${p.inativo}`}
      </p>
    </div>
  );

  return (
    <>
      {cabecalho}
      <div className="space-y-5">
        <p className="text-[14px] text-text-muted">{u.descricao}</p>
        <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
          {lado(u.fica, manter, true)}
          <Button
            variante="contorno"
            iconeEsquerda={<ArrowLeftRight size={16} />}
            onClick={() => {
              setEscolhas({});
              navigate(`/pacientes/${outro.id}/unir?outro=${manter.id}`, { replace: true });
            }}
          >
            {u.trocar}
          </Button>
          {lado(u.sai, outro, false)}
        </div>

        {conflitos.length > 0 && (
          <div
            role="alert"
            className="rounded-[var(--radius-card)] border border-danger/40 bg-danger-bg px-4 py-3"
          >
            <p className="flex items-center gap-2 font-semibold text-danger">
              <AlertTriangle size={16} aria-hidden />
              {u.conflitosTitulo}
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-6 text-[14px]">
              {conflitos.map((x) => (
                <li key={`${x.tipo}-${x.manter}`}>
                  {u.conflito[x.tipo as keyof typeof u.conflito] ?? x.tipo}
                </li>
              ))}
            </ul>
          </div>
        )}

        <Card titulo={u.campo}>
          {campos.length > 0 && (
            <div className="space-y-4">
              {campos.map((campo) => (
                <RadioGroup<LadoUniao>
                  key={campo}
                  legenda={ROTULO[campo]}
                  nome={`campo-${campo}`}
                  horizontal
                  valor={final[campo]}
                  aoMudar={(v) => setEscolhas((e) => ({ ...e, [campo]: v }))}
                  opcoes={[
                    { valor: 'manter', rotulo: texto(manter, campo) || u.vazio },
                    { valor: 'outro', rotulo: texto(outro, campo) || u.vazio },
                  ]}
                />
              ))}
            </div>
          )}
          <p className="mt-4 text-[13.5px] text-text-muted">{u.iguais(iguais)}</p>
          {(alergias || observacoes) && (
            <dl className="mt-3 grid gap-x-4 gap-y-1 text-[14px] sm:grid-cols-[auto_1fr]">
              {alergias && (
                <>
                  <dt className="font-medium">
                    {c.alergias} ({u.somados})
                  </dt>
                  <dd>{alergias}</dd>
                </>
              )}
              {observacoes && (
                <>
                  <dt className="font-medium">
                    {c.observacoes} ({u.somados})
                  </dt>
                  <dd>{observacoes}</dd>
                </>
              )}
            </dl>
          )}
        </Card>

        <Card titulo={u.resumoTitulo}>
          {movidos.length === 0 ? (
            <p className="text-[14px] text-text-muted">{u.nadaAMover}</p>
          ) : (
            <ul className="list-disc space-y-1 pl-6 text-[14px]">
              {movidos.map((k) => (
                <li key={k}>{u.resumo[k](resumo[k])}</li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-wrap justify-end gap-3">
          <Button variante="contorno" onClick={() => navigate(`/pacientes/${manter.id}`)}>
            {t.formulario.cancelar}
          </Button>
          <Button
            iconeEsquerda={<GitMerge size={16} />}
            disabled={enviando || conflitos.length > 0 || Boolean(manter.unidoA || outro.unidoA)}
            onClick={() => void unir()}
          >
            {enviando ? t.formulario.salvando : u.confirmar}
          </Button>
        </div>
      </div>
    </>
  );
}
