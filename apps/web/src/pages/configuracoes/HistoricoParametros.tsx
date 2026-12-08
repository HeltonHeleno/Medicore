/**
 * Configurações › Histórico (Fase 38, BL-50.3): quem mudou cada parâmetro, de quanto para quanto e
 * quando (Administrador e Gestão). A mudança também entra na auditoria (BL-03).
 */
import {
  PARAMETROS,
  ehChaveParametro,
  type ChaveParametro,
} from '@medicore/dominio/config/parametros';
import { tcf, valorDoParametro } from '@medicore/dominio/i18n/pt-BR/configuracoes';
import type { MudancaParametro } from '@medicore/dominio/types';
import { formatarDataHora } from '@medicore/dominio/utils/datas';
import { Card } from '../../components/ui/Card';
import { FiltroSelect } from '../../components/ui/lista/BarraFiltros';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { useAsync } from '../../hooks/useAsync';
import { useFiltrosUrl } from '../../hooks/useFiltrosUrl';
import { historicoParametros } from '../../services/parametros';

const h = tcf.historico;
const nome = (c: string) => (ehChaveParametro(c) ? tcf.itens[c].nome : c);
const valor = (c: string, n: number) => (ehChaveParametro(c) ? valorDoParametro(c, n) : String(n));

const colunas: Coluna<MudancaParametro>[] = [
  {
    id: 'em',
    titulo: h.colunas.em,
    celula: (m) => <span className="tabular-nums">{formatarDataHora(m.em)}</span>,
  },
  { id: 'parametro', titulo: h.colunas.parametro, celula: (m) => nome(m.chave) },
  {
    id: 'de',
    titulo: h.colunas.de,
    className: 'text-right',
    celula: (m) => <span className="tabular-nums">{valor(m.chave, m.de)}</span>,
  },
  {
    id: 'para',
    titulo: h.colunas.para,
    className: 'text-right',
    celula: (m) => <span className="font-semibold tabular-nums">{valor(m.chave, m.para)}</span>,
  },
  { id: 'quem', titulo: h.colunas.quem, celula: (m) => m.usuarioNome },
];

export default function HistoricoParametros() {
  const { filtros, definir } = useFiltrosUrl({ parametro: '' });
  const chave = ehChaveParametro(filtros.parametro) ? filtros.parametro : undefined;
  const dados = useAsync(() => historicoParametros(chave), [chave]);
  return (
    <>
      <CabecalhoPagina titulo={h.titulo} descricao={h.descricao} />
      <Card
        titulo={tcf.abas.historico}
        extra={
          <FiltroSelect
            rotulo={h.filtro}
            valor={chave ?? ''}
            aoMudar={(v) => definir({ parametro: v })}
            opcoes={[
              { valor: '', rotulo: h.todos },
              ...(Object.keys(PARAMETROS) as ChaveParametro[]).map((c) => ({
                valor: c,
                rotulo: tcf.itens[c].nome,
              })),
            ]}
          />
        }
      >
        <DataTable
          legenda={h.titulo}
          colunas={colunas}
          linhas={dados.data?.itens ?? null}
          carregando={dados.carregando && !dados.data}
          erro={dados.erro}
          aoTentarNovamente={dados.recarregar}
          chave={(m) => m.id}
          nomeDaLinha={(m) => `${nome(m.chave)}, ${formatarDataHora(m.em)}`}
          mensagemVazia={h.vazio}
        />
      </Card>
    </>
  );
}
