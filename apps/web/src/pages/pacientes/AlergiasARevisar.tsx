import { ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { useAsync } from '../../hooks/useAsync';
import { pacientesComAlergiasARevisar } from '../../services/alergias';

type Linha = { id: string; nomeExibicao: string; texto: string };
const r = tal.revisar;

const colunas: Coluna<Linha>[] = [
  {
    id: 'paciente',
    titulo: r.colunas.paciente,
    celula: (l) => (
      <Link to={`/pacientes/${l.id}`} className="font-medium text-text hover:underline">
        {l.nomeExibicao}
      </Link>
    ),
  },
  { id: 'texto', titulo: r.colunas.texto, celula: (l) => l.texto },
  {
    id: 'acoes',
    titulo: r.colunas.acoes,
    className: 'text-right',
    celula: (l) => (
      <ButtonLink
        to={`/pacientes/${l.id}#alergias`}
        variante="contorno"
        tamanho="sm"
        iconeEsquerda={<ListChecks size={15} />}
        aria-label={`${r.acao}: ${l.nomeExibicao}`}
      >
        {r.acao}
      </ButtonLink>
    ),
  },
];

/**
 * /pacientes/alergias-a-revisar — Fase 33 (BL-18.4): os cadastros com alergias em texto antigo.
 * A revisão em si é feita no detalhe do paciente (cartão "Alergias").
 */
export default function AlergiasARevisar() {
  const lista = useAsync(() => pacientesComAlergiasARevisar(), []);
  return (
    <>
      <CabecalhoPagina
        titulo={t.pacientes.alergiasARevisarTitulo}
        descricao={r.listaDescricao}
        breadcrumbFinal={t.pacientes.alergiasARevisarLink}
      />
      <Card>
        {lista.data && (
          <p className="mb-3 text-[13.5px] text-text-muted">{r.total(lista.data.length)}</p>
        )}
        <DataTable<Linha>
          legenda={t.pacientes.alergiasARevisarTitulo}
          colunas={colunas}
          linhas={lista.data ?? null}
          chave={(l) => l.id}
          nomeDaLinha={(l) => l.nomeExibicao}
          carregando={!lista.data && !lista.erro}
          erro={lista.erro ?? undefined}
          aoTentarNovamente={lista.recarregar}
          mensagemVazia={r.listaVazia}
        />
      </Card>
    </>
  );
}
