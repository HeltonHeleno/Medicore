/**
 * Configurações › Parâmetros (Fase 38, BL-50.1, BL-50.2). Os prazos e limites das regras, por
 * grupo. O Administrador altera (faixa e ordem conferidas antes, R-CF1; confirmação com o efeito de
 * cada mudança); a Gestão só lê. A mudança vale a partir da próxima operação (R-CF2).
 */
import {
  conferirParametros,
  GRUPOS_PARAMETRO,
  PARAMETROS,
  type ChaveParametro,
} from '@medicore/dominio/config/parametros';
import { ErroConcorrencia, ErroValidacao } from '@medicore/dominio/erros';
import {
  efeitoDaMudanca,
  mensagemDaFalha,
  tcf,
  valorDoParametro,
} from '@medicore/dominio/i18n/pt-BR/configuracoes';
import { formatarDataHora } from '@medicore/dominio/utils/datas';
import { Save, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { Campo } from '../../components/ui/form/Campo';
import { Input } from '../../components/ui/form/Input';
import { ResumoErros } from '../../components/ui/form/ResumoErros';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { usePerguntar } from '../../hooks/useConfirmar';
import { usePermissao } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import { alterarParametros, obterParametros } from '../../services/parametros';

const p = tcf.parametros;
const CHAVES = Object.keys(PARAMETROS) as ChaveParametro[];
const nomeDoCampo = (c: ChaveParametro) => `parametro.${c}`;

export default function Parametros() {
  const podeEditar = usePermissao('parametros.editar');
  const toast = useToast();
  const perguntar = usePerguntar();
  const [versao, setVersao] = useState(0);
  const dados = useAsync(() => obterParametros(), [versao]);
  /** O que foi digitado (só os campos mexidos). */
  const [digitados, setDigitados] = useState<Partial<Record<ChaveParametro, string>>>({});
  const [erros, setErros] = useState<Partial<Record<ChaveParametro, string>>>({});
  const [tentativa, setTentativa] = useState(0);
  const [salvando, setSalvando] = useState(false);

  const valores = dados.data?.valores ?? {};
  const atual = (c: ChaveParametro) => valores[c] ?? PARAMETROS[c].padrao;
  const texto = (c: ChaveParametro) => digitados[c] ?? String(atual(c));
  const mudadas = CHAVES.filter(
    (c) => digitados[c] !== undefined && digitados[c] !== String(atual(c)),
  );

  const descartar = () => {
    setDigitados({});
    setErros({});
  };

  async function salvar() {
    setTentativa((n) => n + 1);
    // R-CF1 antes de perguntar: número inteiro, faixa e ordem dos tempos-alvo.
    const novos: Partial<Record<ChaveParametro, number>> = {};
    const falhas: Partial<Record<ChaveParametro, string>> = {};
    for (const c of mudadas) {
      const bruto = digitados[c]!.trim();
      const n = Number(bruto);
      if (bruto === '' || !Number.isFinite(n)) falhas[c] = tcf.falhas.parametro_inteiro;
      else novos[c] = n;
    }
    const atuais = Object.fromEntries(CHAVES.map((c) => [c, atual(c)])) as Record<
      ChaveParametro,
      number
    >;
    for (const [c, f] of Object.entries(conferirParametros(novos, atuais)) as [
      ChaveParametro,
      Parameters<typeof mensagemDaFalha>[1],
    ][]) {
      falhas[c] ??= mensagemDaFalha(c, f);
    }
    setErros(falhas);
    if (Object.keys(falhas).length) return;

    const lista = Object.keys(novos) as ChaveParametro[];
    const r = await perguntar({
      titulo: p.confirmarTitulo,
      mensagem: (
        <>
          <ul className="mb-2 list-disc space-y-1 pl-5">
            {lista.map((c) => (
              <li key={c}>{efeitoDaMudanca(c, atual(c), novos[c]!)}</li>
            ))}
          </ul>
          {p.confirmarTexto}
        </>
      ),
      rotuloConfirmar: p.confirmar,
    });
    if (!r.confirmado) return;
    setSalvando(true);
    try {
      await alterarParametros({
        mudancas: lista.map((c) => ({ chave: c, de: atual(c), para: novos[c]! })),
      });
      toast.sucesso(p.salvo(lista.length));
      descartar();
      setVersao((v) => v + 1);
    } catch (e) {
      if (e instanceof ErroConcorrencia) {
        toast.erro(p.conflito);
        descartar();
        setVersao((v) => v + 1);
      } else if (e instanceof ErroValidacao) {
        setErros(e.campos as Partial<Record<ChaveParametro, string>>);
      } else {
        toast.erro(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setSalvando(false);
    }
  }

  const listaErros = (Object.entries(erros) as [ChaveParametro, string][]).map(([c, mensagem]) => ({
    campo: nomeDoCampo(c),
    mensagem,
    rotulo: tcf.itens[c]?.nome,
  }));

  return (
    <>
      <CabecalhoPagina
        titulo={tcf.abas.parametros}
        descricao={
          <>
            {p.descricao}
            {dados.data &&
              ` ${dados.data.atualizadoEm ? p.atualizadoEm(formatarDataHora(dados.data.atualizadoEm)) : p.todosNoPadrao}`}
          </>
        }
      />
      {!podeEditar && (
        <p role="note" className="mb-4 rounded-md bg-bg px-3 py-2 text-[13.5px] text-text-muted">
          {p.somenteLeitura}
        </p>
      )}
      {dados.carregando && !dados.data ? (
        <Card>
          <div aria-busy="true" aria-label={p.carregando}>
            <SkeletonLinhas linhas={6} />
          </div>
        </Card>
      ) : dados.erro ? (
        <Card>
          <ErrorState erro={dados.erro} mensagem={p.falha} aoTentarNovamente={dados.recarregar} />
        </Card>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void salvar();
          }}
          className="space-y-5"
        >
          <ResumoErros erros={listaErros} tentativa={tentativa} />
          {GRUPOS_PARAMETRO.map((grupo) => (
            <Card key={grupo} titulo={tcf.grupos[grupo]}>
              <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
                {CHAVES.filter((c) => PARAMETROS[c].grupo === grupo).map((c) => {
                  const d = PARAMETROS[c];
                  const mudado = atual(c) !== d.padrao;
                  return (
                    <Campo
                      key={c}
                      rotulo={tcf.itens[c].nome}
                      nome={nomeDoCampo(c)}
                      erro={erros[c]}
                      dica={
                        <>
                          {tcf.itens[c].ajuda}{' '}
                          {p.faixa(valorDoParametro(c, d.min), valorDoParametro(c, d.max))}.{' '}
                          {p.padrao(valorDoParametro(c, d.padrao))}.
                        </>
                      }
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-28 shrink-0">
                          <Input
                            type="number"
                            inputMode="numeric"
                            step={1}
                            min={d.min}
                            max={d.max}
                            className="tabular-nums"
                            readOnly={!podeEditar}
                            value={texto(c)}
                            onChange={(e) => setDigitados((x) => ({ ...x, [c]: e.target.value }))}
                          />
                        </div>
                        <span className="text-[13.5px] text-text-muted">
                          {tcf.sufixos[d.unidade]}
                        </span>
                        {mudado && (
                          <span className="rounded-full bg-primary-light px-2 py-0.5 text-[12px] font-medium text-on-primary-light">
                            {p.mudado}
                          </span>
                        )}
                      </div>
                    </Campo>
                  );
                })}
              </div>
            </Card>
          ))}
          {podeEditar && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variante="contorno"
                iconeEsquerda={<Undo2 size={17} />}
                disabled={mudadas.length === 0 || salvando}
                onClick={descartar}
              >
                {p.descartar}
              </Button>
              <Button
                type="submit"
                iconeEsquerda={<Save size={17} />}
                disabled={mudadas.length === 0 || salvando}
              >
                {p.salvar}
              </Button>
            </div>
          )}
        </form>
      )}
    </>
  );
}
