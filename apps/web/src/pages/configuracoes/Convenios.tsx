/**
 * Configurações › Convênios (Fase 45, BL-14.1, D48): as operadoras com o registro na ANS e os
 * planos; em cada plano, os procedimentos que exigem autorização prévia (BL-14.4). Administrador
 * e Gestão alteram (`convenios.editar`).
 */
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { OperadoraDetalhada } from '@medicore/dominio/types';
import { CirclePlus, Pencil, Power, PowerOff, Plus } from 'lucide-react';
import { useState } from 'react';
import { DialogoOperadora, type AlvoOperadora } from '../../components/convenios/DialogoOperadora';
import { DialogoPlano, type AlvoPlano } from '../../components/convenios/DialogoPlano';
import { BadgeSituacao } from '../../components/ui/BadgeSituacao';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { MenuAcoes, type AcaoMenu } from '../../components/ui/lista/MenuAcoes';
import { useConfirmar } from '../../hooks/useConfirmar';
import { useOperadoras } from '../../hooks/useConvenios';
import { usePermissao } from '../../hooks/useSessao';
import { useToast } from '../../hooks/useToast';
import { desativarOperadora, reativarOperadora } from '../../services/convenios';

export default function Convenios() {
  const podeEditar = usePermissao('convenios.editar');
  const operadoras = useOperadoras();
  const toast = useToast();
  const confirmar = useConfirmar();
  const [alvo, setAlvo] = useState<AlvoOperadora>(null);
  const [plano, setPlano] = useState<AlvoPlano | null>(null);

  async function alternar(o: OperadoraDetalhada) {
    try {
      if (o.ativa) {
        const ok = await confirmar({
          titulo: tcv.desativarTitulo(o.nome),
          mensagem: tcv.desativarDescricao,
          rotuloConfirmar: tcv.desativar,
          perigo: true,
        });
        if (!ok) return;
        await desativarOperadora(o.id, o.versao);
        toast.sucesso(tcv.desativada(o.nome));
      } else {
        await reativarOperadora(o.id, o.versao);
        toast.sucesso(tcv.reativada(o.nome));
      }
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    }
  }

  const colunas: Coluna<OperadoraDetalhada>[] = [
    {
      id: 'nome',
      titulo: tcv.campos.nome,
      celula: (o) => (
        <>
          <span className="font-medium">{o.nome}</span>
          <span className="block text-[12.5px] text-text-muted tabular-nums">
            {tcv.campos.registroAns}: {o.registroAns}
          </span>
        </>
      ),
    },
    {
      id: 'planos',
      titulo: tcv.campos.planos,
      celula: (o) =>
        o.planos.length === 0 ? (
          <span className="text-text-muted">{tcv.semPlanos}</span>
        ) : (
          <ul className="space-y-1" aria-label={tcv.legendaPlanos(o.nome)}>
            {o.planos.map((p) => (
              <li key={p.id}>
                <span className={p.ativo ? undefined : 'text-text-muted line-through'}>
                  {p.nome}
                </span>
                {!p.ativo && <span className="sr-only"> ({tcv.inativo})</span>}
                <span className="block text-[12.5px] text-text-muted">
                  {tcv.exigem(p.exigemAutorizacao.length)}
                  {p.exigemAutorizacao.length > 0 && (
                    <span className="tabular-nums">: {p.exigemAutorizacao.join(', ')}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
    {
      id: 'pacientes',
      titulo: tcv.campos.pacientes,
      className: 'text-right',
      celula: (o) => <span className="tabular-nums">{o.pacientes}</span>,
    },
    {
      id: 'situacao',
      titulo: tcv.campos.situacao,
      celula: (o) => <BadgeSituacao ativo={o.ativa} />,
    },
  ];

  const acoesDe = (o: OperadoraDetalhada): AcaoMenu[] => [
    {
      rotulo: tcv.editar,
      icone: Pencil,
      aoClicar: () => setAlvo(o),
      permissao: 'convenios.editar',
    },
    {
      rotulo: tcv.novoPlano,
      icone: CirclePlus,
      aoClicar: () => setPlano({ operadora: o, plano: null }),
      permissao: 'convenios.editar',
    },
    ...o.planos.map((p) => ({
      rotulo: tcv.editarPlanoDe(p.nome),
      icone: Pencil,
      aoClicar: () => setPlano({ operadora: o, plano: p }),
      permissao: 'convenios.editar' as const,
    })),
    {
      rotulo: o.ativa ? tcv.desativar : tcv.reativar,
      icone: o.ativa ? PowerOff : Power,
      aoClicar: () => void alternar(o),
      perigo: o.ativa,
      permissao: 'convenios.editar',
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo={tcv.titulo}
        descricao={tcv.descricao}
        acoes={
          podeEditar && (
            <Button iconeEsquerda={<Plus size={18} />} onClick={() => setAlvo('nova')}>
              {tcv.nova}
            </Button>
          )
        }
      />
      <Card>
        <DataTable
          legenda={tcv.legenda(operadoras.data?.length ?? 0)}
          colunas={colunas}
          linhas={operadoras.data}
          carregando={!operadoras.data && !operadoras.erro}
          erro={operadoras.erro}
          aoTentarNovamente={operadoras.recarregar}
          chave={(o) => o.id}
          nomeDaLinha={(o) => o.nome}
          mensagemVazia={tcv.vazio}
          acoes={podeEditar ? (o) => <MenuAcoes nome={o.nome} acoes={acoesDe(o)} /> : undefined}
        />
      </Card>
      <DialogoOperadora alvo={alvo} aoFechar={() => setAlvo(null)} />
      <DialogoPlano alvo={plano} aoFechar={() => setPlano(null)} />
    </>
  );
}
