/**
 * /relatorios/:tipo (Fase 36, BL-40.1–40.6) — Filtros, resumo, tabelas com gráfico simples e
 * "Baixar" em CSV, Excel ou PDF. Os filtros ficam na URL (o link pode ser compartilhado).
 */
import { ErroValidacao } from '@medicore/dominio/erros';
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import { PERMISSAO_DO_TIPO } from '@medicore/dominio/relatorios/comum';
import { formatarGeradoEm, formatarValor } from '@medicore/dominio/relatorios/formatar';
import type { FiltrosRelatorio as Filtros, TipoRelatorio } from '@medicore/dominio/types';
import { TIPOS_RELATORIO } from '@medicore/dominio/types/relatorio';
import { Info } from 'lucide-react';
import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { BaixarRelatorio } from '../../components/relatorios/BaixarRelatorio';
import { FiltrosRelatorio } from '../../components/relatorios/FiltrosRelatorio';
import { FILTROS_VAZIOS } from '../../components/relatorios/filtros';
import { SecaoRelatorio } from '../../components/relatorios/SecaoRelatorio';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { NaoEncontrado } from '../../components/ui/NaoEncontrado';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useFiltrosUrl } from '../../hooks/useFiltrosUrl';
import { useRelogio } from '../../hooks/useRelogio';
import { usePode } from '../../hooks/useSessao';
import { gerarRelatorio } from '../../services/relatorios';

function Conteudo({ tipo }: { tipo: TipoRelatorio }) {
  const { hoje } = useRelogio();
  const { filtros: valores, definir } = useFiltrosUrl(FILTROS_VAZIOS);
  const filtros: Filtros = useMemo(
    () => Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== '')) as Filtros,
    [valores],
  );
  const chave = JSON.stringify(filtros);
  const estado = useAsync(() => gerarRelatorio(tipo, filtros), [tipo, chave]);
  const r = estado.data;
  const erros = estado.erro instanceof ErroValidacao ? estado.erro.campos : {};
  const nome = trl.tipos[tipo].nome;

  return (
    <>
      <CabecalhoPagina
        titulo={trl.tituloDo(nome)}
        descricao={trl.tipos[tipo].descricao}
        breadcrumbFinal={nome}
        acoes={<BaixarRelatorio tipo={tipo} filtros={filtros} desabilitado={!r} />}
      />
      <div className="space-y-5">
        <Card>
          <FiltrosRelatorio
            tipo={tipo}
            valores={valores}
            definir={definir}
            hoje={hoje}
            erros={erros}
          />
        </Card>

        {estado.carregando ? (
          <Card>
            <div aria-busy="true">
              <span className="sr-only">{trl.tela.gerando}</span>
              <SkeletonLinhas linhas={5} />
            </div>
          </Card>
        ) : estado.erro instanceof ErroValidacao ? null : estado.erro ? (
          <Card>
            <ErrorState erro={estado.erro} aoTentarNovamente={estado.recarregar} />
          </Card>
        ) : r ? (
          <>
            <Card titulo={trl.tela.resumo}>
              <p className="mb-3 text-[13px] text-text-muted">
                {r.filtros.map((f) => `${f.rotulo}: ${f.valor}`).join(' · ')} ·{' '}
                {trl.tela.geradoEm(formatarGeradoEm(r.geradoEm))}
              </p>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {r.resumo.map((i) => (
                  <div
                    key={i.rotulo}
                    className="flex flex-col rounded-lg border border-border px-3 py-2"
                  >
                    <dt className="text-[12.5px] font-medium text-text-muted">{i.rotulo}</dt>
                    <dd className="text-[20px] leading-tight font-bold tabular-nums">
                      {formatarValor(i.valor, i.tipo)}
                    </dd>
                    {i.ajuda && (
                      <dd className="mt-1 flex items-start gap-1 text-[12px] text-text-muted">
                        <Info size={13} aria-hidden className="mt-px shrink-0" />
                        {i.ajuda}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </Card>
            {r.secoes.map((s) => (
              <SecaoRelatorio key={s.id} secao={s} />
            ))}
          </>
        ) : (
          <EmptyState mensagem={trl.tela.semDados} />
        )}
      </div>
    </>
  );
}

export default function Relatorio() {
  const { tipo } = useParams();
  const podeFazer = usePode();
  if (!TIPOS_RELATORIO.includes(tipo as TipoRelatorio)) {
    return (
      <NaoEncontrado
        titulo={trl.erros.tipoDesconhecido}
        voltarPara="/relatorios"
        rotuloVoltar={trl.voltar}
      />
    );
  }
  const t2 = tipo as TipoRelatorio;
  if (!podeFazer(PERMISSAO_DO_TIPO[t2])) {
    return (
      <>
        <CabecalhoPagina
          titulo={trl.tituloDo(trl.tipos[t2].nome)}
          breadcrumbFinal={trl.tipos[t2].nome}
        />
        <EmptyState mensagem={trl.semPermissao} />
      </>
    );
  }
  return <Conteudo key={t2} tipo={t2} />;
}
