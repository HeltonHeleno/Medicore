import { BedDouble, Pencil, Plus, RotateCcw, Ban } from 'lucide-react';
import { useState } from 'react';
import { nomeDepartamento } from '@medicore/dominio/config/departamentos';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';
import type { LeitoDaEstrutura, Setor } from '@medicore/dominio/types';
import { dataDoInstante, formatarData } from '@medicore/dominio/utils/datas';
import { leitoAtivo, setorAtivo } from '@medicore/dominio/utils/estrutura';
import { SePode } from '../../components/acesso/SePode';
import { DialogoDesativar } from '../../components/estrutura/DialogoDesativar';
import { DialogoLeito } from '../../components/estrutura/DialogoLeito';
import { DialogoQuarto } from '../../components/estrutura/DialogoQuarto';
import { DialogoSetor } from '../../components/estrutura/DialogoSetor';
import { BadgeLeito } from '../../components/leitos/BadgeLeito';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Checkbox } from '../../components/ui/form/Checkbox';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { SkeletonLinhas } from '../../components/ui/Skeleton';
import { useConfirmar } from '../../hooks/useConfirmar';
import { useEstrutura } from '../../hooks/useDadosOperacoes';
import { usePode } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import {
  desativarLeito,
  desativarSetor,
  reativarLeito,
  reativarSetor,
} from '../../services/estrutura';

type Dialogo =
  | { tipo: 'setor'; setor?: Setor }
  | { tipo: 'quarto'; setor: Setor }
  | { tipo: 'leito'; leito: LeitoDaEstrutura }
  | { tipo: 'desativarSetor'; setor: Setor }
  | { tipo: 'desativarLeito'; leito: LeitoDaEstrutura };

const data = (iso: string) => formatarData(dataDoInstante(iso));
const a = tes.acoes;

/**
 * /leitos/estrutura — Fase 34 (BL-30, D39): setores, quartos e leitos editáveis pela tela.
 * Nada é excluído: o que sai de uso é desativado (com motivo) e continua no histórico. Todos
 * veem; criar, editar, desativar e reativar pedem `estrutura.editar` (NIR, Gestão, Administrador).
 */
export default function Estrutura() {
  const { data: estrutura, erro, recarregar } = useEstrutura();
  const [desativados, setDesativados] = useState(false);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const confirmar = useConfirmar();
  const toast = useToast();
  const pode = usePode();
  const editar = pode('estrutura.editar');
  const fechar = () => setDialogo(null);

  async function tentar(acao: () => Promise<unknown>, aviso: string) {
    try {
      await acao();
      toast.sucesso(aviso);
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    }
  }

  async function reativarO(setor: Setor) {
    const ok = await confirmar({
      titulo: tes.dialogos.reativarSetor(setor.nome),
      mensagem: tes.dialogos.reativarSetorTexto,
      rotuloConfirmar: a.reativar,
    });
    if (ok)
      await tentar(
        () => reativarSetor(setor.id, setor.versao),
        tes.avisos.setorReativado(setor.nome),
      );
  }

  async function reativarL(leito: LeitoDaEstrutura) {
    const ok = await confirmar({
      titulo: tes.dialogos.reativarLeito(leito.codigo),
      mensagem: tes.dialogos.reativarLeitoTexto,
      rotuloConfirmar: a.reativar,
    });
    if (ok)
      await tentar(
        () => reativarLeito(leito.id, leito.versao),
        tes.avisos.leitoReativado(leito.codigo),
      );
  }

  const setores = (estrutura?.setores ?? []).filter((s) => desativados || setorAtivo(s));
  const colunas: Coluna<LeitoDaEstrutura>[] = [
    {
      id: 'codigo',
      titulo: tes.colunas.codigo,
      celula: (l) => <span className="font-medium">{l.codigo}</span>,
    },
    { id: 'quarto', titulo: tes.colunas.quarto, celula: (l) => l.quarto ?? '—' },
    { id: 'perfil', titulo: tes.colunas.perfil, celula: (l) => tl.perfis[l.perfil] },
    {
      id: 'isolamento',
      titulo: tes.colunas.isolamento,
      celula: (l) => (l.isolamento ? tes.sim : tes.nao),
    },
    {
      id: 'situacao',
      titulo: tes.colunas.situacao,
      celula: (l) => (
        <span className="inline-flex flex-col gap-0.5">
          <BadgeLeito status={l.status} />
          {l.desativacao && (
            <span className="text-[12.5px] text-text-muted">
              {tes.desativadoEm(data(l.desativacao.em), l.desativacao.motivo)}
            </span>
          )}
        </span>
      ),
    },
  ];

  function acoesDoLeito(l: LeitoDaEstrutura, setor: Setor) {
    if (!editar) return null;
    return (
      <div className="flex justify-end gap-1.5 whitespace-nowrap">
        {leitoAtivo(l) ? (
          <>
            <Button
              variante="suave"
              tamanho="sm"
              iconeEsquerda={<Pencil size={14} />}
              aria-label={a.editarLeito(l.codigo)}
              onClick={() => setDialogo({ tipo: 'leito', leito: l })}
            >
              {a.editar}
            </Button>
            <Button
              variante="suave"
              tamanho="sm"
              iconeEsquerda={<Ban size={14} />}
              aria-label={a.desativarLeito(l.codigo)}
              onClick={() => setDialogo({ tipo: 'desativarLeito', leito: l })}
            >
              {a.desativar}
            </Button>
          </>
        ) : (
          setorAtivo(setor) && (
            <Button
              variante="suave"
              tamanho="sm"
              iconeEsquerda={<RotateCcw size={14} />}
              aria-label={a.reativarLeito(l.codigo)}
              onClick={() => reativarL(l)}
            >
              {a.reativar}
            </Button>
          )
        )}
      </div>
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo={tes.titulo}
        descricao={tes.descricao}
        acoes={
          <div className="flex flex-wrap items-center gap-3">
            <Checkbox
              rotulo={tes.mostrarDesativados}
              checked={desativados}
              onChange={(e) => setDesativados(e.target.checked)}
            />
            <SePode acao="estrutura.editar">
              <Button
                iconeEsquerda={<Plus size={16} />}
                onClick={() => setDialogo({ tipo: 'setor' })}
              >
                {tes.novoSetor}
              </Button>
            </SePode>
          </div>
        }
      />

      {erro ? (
        <ErrorState aoTentarNovamente={recarregar} />
      ) : !estrutura ? (
        <Card>
          <SkeletonLinhas linhas={6} />
        </Card>
      ) : setores.length === 0 ? (
        <EmptyState icone={BedDouble} mensagem={tes.semSetores} />
      ) : (
        <div className="space-y-5">
          {setores.map((setor) => {
            const doSetor = estrutura.leitos.filter(
              (l) => l.setorId === setor.id && (desativados || leitoAtivo(l)),
            );
            const ativos = estrutura.leitos.filter(
              (l) => l.setorId === setor.id && leitoAtivo(l),
            ).length;
            return (
              <Card
                key={setor.id}
                titulo={setor.nome}
                extra={
                  editar ? (
                    <div className="flex flex-wrap gap-1.5">
                      {setorAtivo(setor) ? (
                        <>
                          <Button
                            variante="contorno"
                            tamanho="sm"
                            iconeEsquerda={<Plus size={14} />}
                            aria-label={a.novoQuarto(setor.nome)}
                            onClick={() => setDialogo({ tipo: 'quarto', setor })}
                          >
                            {tes.novoQuarto}
                          </Button>
                          <Button
                            variante="suave"
                            tamanho="sm"
                            iconeEsquerda={<Pencil size={14} />}
                            aria-label={a.editarSetor(setor.nome)}
                            onClick={() => setDialogo({ tipo: 'setor', setor })}
                          >
                            {a.editar}
                          </Button>
                          <Button
                            variante="suave"
                            tamanho="sm"
                            iconeEsquerda={<Ban size={14} />}
                            aria-label={a.desativarSetor(setor.nome)}
                            onClick={() => setDialogo({ tipo: 'desativarSetor', setor })}
                          >
                            {a.desativar}
                          </Button>
                        </>
                      ) : (
                        <Button
                          variante="suave"
                          tamanho="sm"
                          iconeEsquerda={<RotateCcw size={14} />}
                          aria-label={a.reativarSetor(setor.nome)}
                          onClick={() => reativarO(setor)}
                        >
                          {a.reativar}
                        </Button>
                      )}
                    </div>
                  ) : undefined
                }
              >
                <p className="mb-3 text-[13.5px] text-text-muted">
                  {[
                    tes.resumoSetor(tes.tipos[setor.tipo], ativos, setor.ordem),
                    setor.departamentoId ? nomeDepartamento(setor.departamentoId) : undefined,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {setor.desativacao && (
                  <p className="mb-3 text-[13.5px] font-medium text-warning">
                    {tes.desativadoEm(data(setor.desativacao.em), setor.desativacao.motivo)}
                  </p>
                )}
                <DataTable
                  legenda={tes.legendaLeitos(setor.nome)}
                  colunas={colunas}
                  linhas={doSetor}
                  chave={(l) => l.id}
                  nomeDaLinha={(l) => l.codigo}
                  mensagemVazia={tes.semLeitos}
                  acoes={editar ? (l) => acoesDoLeito(l, setor) : undefined}
                />
              </Card>
            );
          })}
        </div>
      )}

      {dialogo?.tipo === 'setor' && (
        <DialogoSetor
          setor={dialogo.setor}
          proximaOrdem={Math.max(0, ...(estrutura?.setores ?? []).map((s) => s.ordem)) + 1}
          aoFechar={fechar}
        />
      )}
      {dialogo?.tipo === 'quarto' && (
        <DialogoQuarto
          setor={dialogo.setor}
          codigosExistentes={(estrutura?.leitos ?? []).map((l) => l.codigo)}
          aoFechar={fechar}
        />
      )}
      {dialogo?.tipo === 'leito' && <DialogoLeito leito={dialogo.leito} aoFechar={fechar} />}
      {dialogo?.tipo === 'desativarSetor' && (
        <DialogoDesativar
          titulo={tes.dialogos.desativarSetor(dialogo.setor.nome)}
          descricao={tes.dialogos.desativarSetorTexto}
          aoFechar={fechar}
          aoDesativar={async (motivo) => {
            await desativarSetor(dialogo.setor.id, { motivo }, dialogo.setor.versao);
            toast.sucesso(tes.avisos.setorDesativado(dialogo.setor.nome));
          }}
        />
      )}
      {dialogo?.tipo === 'desativarLeito' && (
        <DialogoDesativar
          titulo={tes.dialogos.desativarLeito(dialogo.leito.codigo)}
          descricao={tes.dialogos.desativarLeitoTexto}
          aoFechar={fechar}
          aoDesativar={async (motivo) => {
            await desativarLeito(dialogo.leito.id, { motivo }, dialogo.leito.versao);
            toast.sucesso(tes.avisos.leitoDesativado(dialogo.leito.codigo));
          }}
        />
      )}
    </>
  );
}
