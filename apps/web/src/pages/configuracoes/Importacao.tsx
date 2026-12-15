/**
 * Configurações › Importação (Fase 47, BL-16.1, BL-16.2, D50): baixar o modelo, enviar o arquivo,
 * ver cada linha conferida (pré-visualização) e gravar só as válidas, de uma vez, com o relatório
 * para baixar. Só o Administrador (`cadastros.importar`).
 */
import { IMPORTACAO_MAX_LINHAS } from '@medicore/dominio/config/limites';
import { ErroValidacao } from '@medicore/dominio/erros';
import { tim } from '@medicore/dominio/i18n/pt-BR/importacao';
import { modeloCsv } from '@medicore/dominio/importacao/colunas';
import { decodificarArquivo } from '@medicore/dominio/importacao/csv';
import { relatorioImportacao } from '@medicore/dominio/importacao/relatorio';
import {
  TIPOS_IMPORTACAO,
  type LinhaImportacao,
  type PreviaImportacao,
  type ResultadoImportacao,
  type TipoImportacao,
} from '@medicore/dominio/types/importacao';
import { AlertTriangle, FileDown, Upload } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { salvarArquivo } from '../../components/relatorios/salvar-arquivo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { classesControle } from '../../components/ui/form/estilos';
import { RadioGroup } from '../../components/ui/form/RadioGroup';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { useConfirmar } from '../../hooks/useConfirmar';
import { useToast } from '../../hooks/useToast';
import { importarCadastros, previaImportacao } from '../../services/importacao';

/** A tabela mostra só as linhas com erro ou aviso (até este número); o relatório traz todas. */
const MOSTRAR = 200;

const problemas = (ps: LinhaImportacao['erros']) =>
  ps.map((p) => (p.coluna ? `${p.coluna}: ${p.mensagem}` : p.mensagem)).join(' · ');

/** Depois de gravar, a situação diz o que aconteceu (importada ou não). */
const colunas = (gravado: boolean): Coluna<LinhaImportacao>[] => [
  {
    id: 'linha',
    titulo: tim.colunas.linha,
    celula: (l) => <span className="tabular-nums">{l.linha}</span>,
    className: 'w-16',
  },
  { id: 'nome', titulo: tim.colunas.nome, celula: (l) => l.nome || '—' },
  {
    id: 'situacao',
    titulo: tim.colunas.situacao,
    celula: (l) => (
      <span className={l.valida ? 'text-primary' : 'font-medium text-danger'}>
        {gravado
          ? l.valida
            ? tim.situacoes.importada
            : tim.situacoes.recusada
          : l.valida
            ? tim.situacoes.valida
            : tim.situacoes.invalida}
      </span>
    ),
  },
  {
    id: 'problemas',
    titulo: tim.colunas.problemas,
    celula: (l) => <span className="text-[13.5px]">{problemas(l.erros) || '—'}</span>,
  },
  {
    id: 'avisos',
    titulo: tim.colunas.avisos,
    celula: (l) => (
      <span className="text-[13.5px] text-text-muted">{problemas(l.avisos) || '—'}</span>
    ),
  },
];

interface Arquivo {
  nome: string;
  conteudo: string;
}

export default function Importacao() {
  const toast = useToast();
  const confirmar = useConfirmar();
  const idArquivo = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [tipo, setTipo] = useState<TipoImportacao>('pacientes');
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [previa, setPrevia] = useState<PreviaImportacao | ResultadoImportacao | null>(null);
  const [ocupado, setOcupado] = useState<'conferindo' | 'importando' | null>(null);

  const recomecar = (novoTipo = tipo) => {
    setTipo(novoTipo);
    setArquivo(null);
    setPrevia(null);
    if (entrada.current) entrada.current.value = '';
  };

  async function escolher(f: File | undefined) {
    if (!f) return;
    setOcupado('conferindo');
    setPrevia(null);
    try {
      const conteudo = decodificarArquivo(new Uint8Array(await f.arrayBuffer()));
      setArquivo({ nome: f.name, conteudo });
      setPrevia(await previaImportacao(tipo, conteudo));
    } catch (e) {
      toast.erro(e instanceof ErroValidacao ? e.message : tim.falhaLeitura);
      setArquivo(null);
    } finally {
      setOcupado(null);
    }
  }

  async function importar() {
    if (!arquivo || !previa) return;
    const ok = await confirmar({
      titulo: tim.confirmarTitulo,
      mensagem: tim.confirmarTexto(previa.validas, tipo),
      rotuloConfirmar: tim.importar(previa.validas),
    });
    if (!ok) return;
    setOcupado('importando');
    try {
      const r = await importarCadastros(tipo, arquivo.conteudo);
      setPrevia(r);
      const falhas = previa.validas - r.importadas;
      toast.sucesso(
        falhas > 0 ? tim.importadasComFalha(r.importadas, falhas) : tim.importadas(r.importadas),
      );
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  const baixarModelo = () => {
    const m = modeloCsv(tipo);
    salvarArquivo(m);
    toast.sucesso(tim.modeloBaixado(m.nome));
  };
  const baixarRelatorio = () => {
    if (!previa) return;
    const r = relatorioImportacao(previa);
    salvarArquivo(r);
    toast.sucesso(tim.relatorioBaixado(r.nome));
  };

  const gravado = previa !== null && 'importadas' in previa;
  const comProblema = previa?.linhas.filter((l) => !l.valida || l.avisos.length > 0) ?? [];

  return (
    <>
      <CabecalhoPagina titulo={tim.titulo} descricao={tim.descricao} />
      <Card className="space-y-4">
        <RadioGroup
          legenda={tim.tipo}
          nome="tipo-importacao"
          horizontal
          opcoes={TIPOS_IMPORTACAO.map((v) => ({ valor: v, rotulo: tim.tipos[v] }))}
          valor={tipo}
          aoMudar={(v) => recomecar(v)}
          desabilitado={ocupado !== null}
        />
        <div>
          <Button variante="contorno" iconeEsquerda={<FileDown size={18} />} onClick={baixarModelo}>
            {tim.baixarModelo}
          </Button>
        </div>
        <div className="flex max-w-xl flex-col gap-1.5">
          <label htmlFor={idArquivo} className="text-[13.5px] font-medium text-text">
            {tim.arquivo}
          </label>
          <input
            ref={entrada}
            id={idArquivo}
            type="file"
            accept=".csv,text/csv"
            aria-describedby={`${idArquivo}-dica`}
            disabled={ocupado !== null}
            onChange={(e) => void escolher(e.target.files?.[0])}
            className={`${classesControle} file:mr-3 file:rounded-md file:border-0 file:bg-bg file:px-3 file:py-1.5 file:text-[13.5px] file:font-medium file:text-text`}
          />
          <p id={`${idArquivo}-dica`} className="text-[12.5px] text-text-muted">
            {tim.arquivoDica(IMPORTACAO_MAX_LINHAS)}
          </p>
        </div>
        {ocupado === 'conferindo' && (
          <p role="status" className="text-[14px] text-text-muted">
            {tim.conferindo}
          </p>
        )}
      </Card>

      {previa && (
        <Card className="mt-4 space-y-4">
          <h2 className="text-[16px] font-semibold">{gravado ? tim.resultado : tim.previa}</h2>
          {previa.problemaArquivo ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-danger/40 px-3 py-2 text-[14px]"
            >
              <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0 text-danger" />
              <span>{previa.problemaArquivo}</span>
            </p>
          ) : (
            <p role="status" className="text-[14px]">
              {gravado
                ? tim.importadas((previa as ResultadoImportacao).importadas)
                : tim.resumo(previa.total, previa.validas, previa.invalidas)}
            </p>
          )}
          {previa.colunasIgnoradas.length > 0 && (
            <p className="text-[13.5px] text-text-muted">
              {tim.colunasIgnoradas(previa.colunasIgnoradas)}
            </p>
          )}
          {previa.linhas.length > 0 && (
            <>
              <p className="text-[13.5px] text-text-muted">
                {comProblema.length === 0
                  ? tim.semProblemas
                  : tim.soProblemas(Math.min(comProblema.length, MOSTRAR), previa.total)}
              </p>
              {comProblema.length > 0 && (
                <DataTable
                  legenda={gravado ? tim.resultado : tim.previa}
                  colunas={colunas(gravado)}
                  linhas={comProblema.slice(0, MOSTRAR)}
                  chave={(l) => String(l.linha)}
                  nomeDaLinha={(l) => `${tim.colunas.linha} ${l.linha}`}
                />
              )}
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {!gravado && !previa.problemaArquivo && (
              <Button
                iconeEsquerda={<Upload size={18} />}
                disabled={previa.validas === 0 || ocupado !== null}
                aria-busy={ocupado === 'importando' || undefined}
                onClick={() => void importar()}
              >
                {ocupado === 'importando'
                  ? tim.importando
                  : previa.validas === 0
                    ? tim.nadaParaImportar
                    : tim.importar(previa.validas)}
              </Button>
            )}
            <Button
              variante="contorno"
              iconeEsquerda={<FileDown size={18} />}
              onClick={baixarRelatorio}
            >
              {tim.baixarRelatorio}
            </Button>
            {arquivo && (
              <Button variante="contorno" onClick={() => recomecar()} disabled={ocupado !== null}>
                {tim.trocarArquivo}
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
