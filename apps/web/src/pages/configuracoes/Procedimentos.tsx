/**
 * Configurações › Procedimentos (Fase 45, BL-14.3, D48): a tabela TUSS em vigor (versão e busca) e
 * o procedimento que entra sozinho em cada tipo de consulta. Na amostra que vem com o sistema, o
 * aviso de que o faturamento importa a tabela oficial (`tuss:importar`).
 */
import { ErroValidacao } from '@medicore/dominio/erros';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import {
  TIPOS_CONSULTA,
  type PadroesProcedimento,
  type TipoConsulta,
} from '@medicore/dominio/types';
import { VERSAO_TUSS_AMOSTRA } from '@medicore/dominio/dados/tuss-amostra';
import { Save, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { AvisoConvenio } from '../../components/convenios/AvisoConvenio';
import { DescricaoTuss } from '../../components/convenios/DescricaoTuss';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Campo } from '../../components/ui/form/Campo';
import { Input } from '../../components/ui/form/Input';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable } from '../../components/ui/lista/DataTable';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useBuscaTuss, usePadroes, useVersaoTuss } from '../../hooks/useConvenios';
import { usePermissao } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import { salvarPadroes } from '../../services/convenios';

export default function Procedimentos() {
  const versao = useVersaoTuss();
  return (
    <>
      <CabecalhoPagina titulo={tcv.procedimentosTitulo} descricao={tcv.procedimentosDescricao} />
      {versao.data && (
        <div className="space-y-2">
          <p className="text-[14px]">{tcv.versaoTabela(versao.data.versao, versao.data.codigos)}</p>
          {versao.data.versao === VERSAO_TUSS_AMOSTRA && (
            <AvisoConvenio>{tcv.amostraAviso}</AvisoConvenio>
          )}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Padroes />
        <Busca />
      </div>
    </>
  );
}

function Padroes() {
  const podeEditar = usePermissao('convenios.editar');
  const padroes = usePadroes();
  const toast = useToast();
  const [digitados, setDigitados] = useState<Partial<PadroesProcedimento>>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  // O que acabou de ser salvo vale até a lista recarregar (sem voltar ao valor antigo no meio).
  const [salvos, setSalvos] = useState<PadroesProcedimento | null>(null);
  const [carregados, setCarregados] = useState(padroes.data);
  if (padroes.data !== carregados) {
    setCarregados(padroes.data);
    setSalvos(null);
  }

  if (!padroes.data) {
    return (
      <Card titulo={tcv.padroesTitulo}>
        <div aria-busy="true">
          <SkeletonLinhas linhas={4} />
        </div>
      </Card>
    );
  }
  const atuais = salvos ?? padroes.data;
  const valor = (tipo: TipoConsulta) =>
    tipo in digitados ? (digitados[tipo] ?? '') : (atuais[tipo] ?? '');

  async function salvar() {
    setSalvando(true);
    setErros({});
    const novos = Object.fromEntries(
      TIPOS_CONSULTA.map((tipo) => [tipo, valor(tipo).replace(/[\s.-]/g, '') || null]),
    ) as PadroesProcedimento;
    try {
      setSalvos(await salvarPadroes(novos));
      setDigitados({});
      toast.sucesso(tcv.padroesSalvos);
    } catch (e) {
      if (e instanceof ErroValidacao) setErros(e.campos);
      else toast.erro(e instanceof Error ? e.message : String(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card titulo={tcv.padroesTitulo}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
        className="space-y-4"
      >
        {TIPOS_CONSULTA.map((tipo) => (
          <Campo
            key={tipo}
            rotulo={tcv.padraoDe(tcv.tipos[tipo])}
            nome={tipo}
            erro={erros[tipo]}
            dica={<DescricaoTuss codigo={valor(tipo)} vazio={tcv.semPadrao} />}
          >
            <Input
              value={valor(tipo)}
              onChange={(e) => setDigitados((d) => ({ ...d, [tipo]: e.target.value }))}
              inputMode="numeric"
              maxLength={10}
              readOnly={!podeEditar}
              className="font-mono tabular-nums"
            />
          </Campo>
        ))}
        {podeEditar && (
          <Button
            type="submit"
            iconeEsquerda={<Save size={18} />}
            disabled={salvando || Object.keys(digitados).length === 0}
            aria-busy={salvando}
          >
            {salvando ? tcv.salvando : tcv.salvar}
          </Button>
        )}
      </form>
    </Card>
  );
}

function Busca() {
  const [termo, setTermo] = useState('');
  const resultados = useBuscaTuss(termo);
  const idStatus = useId();
  const lista = resultados.data ?? [];
  return (
    <Card titulo={tcv.consultarTabela}>
      <div className="space-y-3">
        <Campo rotulo={tcv.buscar} nome="buscaTuss" dica={tcv.buscarDica}>
          <Input
            type="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            maxLength={80}
            aria-controls={idStatus}
          />
        </Campo>
        <p id={idStatus} role="status" className="text-[13px] text-text-muted">
          {termo.trim() === '' ? (
            <span className="inline-flex items-center gap-1">
              <Search size={14} aria-hidden />
              {tcv.buscarDica}
            </span>
          ) : lista.length === 0 ? (
            tcv.semResultado
          ) : (
            tcv.resultados(lista.length)
          )}
        </p>
        {lista.length > 0 && (
          <DataTable
            legenda={tcv.procedimentosTitulo}
            colunas={[
              {
                id: 'codigo',
                titulo: tcv.campos.codigo,
                celula: (p) => <span className="font-mono tabular-nums">{p.codigo}</span>,
              },
              { id: 'descricao', titulo: tcv.campos.descricao, celula: (p) => p.descricao },
            ]}
            linhas={lista}
            chave={(p) => p.codigo}
            nomeDaLinha={(p) => `${p.codigo} ${p.descricao}`}
          />
        )}
      </div>
    </Card>
  );
}
