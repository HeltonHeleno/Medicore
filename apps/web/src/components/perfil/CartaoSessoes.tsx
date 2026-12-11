/** Fase 39 (BL-51.3) — Sessões abertas da conta: dispositivo, entrada, último uso; encerrar. */
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import type { SessaoAberta } from '@medicore/dominio/types';
import { formatarDataHora } from '@medicore/dominio/utils/datas';
import { LogOut } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../hooks/useToast';
import { encerrarOutrasSessoes, encerrarSessao, listarSessoes } from '../../services/perfil';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DataTable, type Coluna } from '../ui/lista/DataTable';
import { mensagem } from './erros';

export function CartaoSessoes({ versao }: { versao: number }) {
  const toast = useToast();
  const lista = useAsync(() => listarSessoes(), [versao]);
  const itens = lista.data?.itens;
  const outras = (itens ?? []).filter((s) => !s.atual).length;

  async function encerrar(fn: () => Promise<string>) {
    try {
      toast.sucesso(await fn());
    } catch (e) {
      toast.erro(mensagem(e, tpf.sessoes.naoEncontrada));
    }
    lista.recarregar();
  }

  const colunas: Coluna<SessaoAberta>[] = [
    {
      id: 'dispositivo',
      titulo: tpf.sessoes.colunas.dispositivo,
      celula: (s) => (
        <>
          {s.dispositivo}
          {s.atual && (
            <span className="ml-2 rounded-full bg-primary-light px-2 py-0.5 text-[12px] font-medium text-on-primary-light">
              {tpf.sessoes.atual}
            </span>
          )}
        </>
      ),
    },
    {
      id: 'criada',
      titulo: tpf.sessoes.colunas.criada,
      celula: (s) => <span className="tabular-nums">{formatarDataHora(s.criadaEm)}</span>,
    },
    {
      id: 'uso',
      titulo: tpf.sessoes.colunas.uso,
      celula: (s) => <span className="tabular-nums">{formatarDataHora(s.ultimoUsoEm)}</span>,
    },
  ];

  return (
    <Card
      titulo={tpf.sessoes.titulo}
      extra={
        outras > 0 && (
          <Button
            type="button"
            variante="contornoPerigo"
            tamanho="sm"
            iconeEsquerda={<LogOut size={16} />}
            onClick={() =>
              void encerrar(async () =>
                tpf.sessoes.encerradas((await encerrarOutrasSessoes()).encerradas),
              )
            }
          >
            {tpf.sessoes.encerrarOutras}
          </Button>
        )
      }
    >
      <p className="mb-3 text-[13.5px] text-text-muted">{tpf.sessoes.descricao}</p>
      <DataTable
        legenda={tpf.sessoes.titulo}
        colunas={colunas}
        linhas={itens ?? null}
        carregando={lista.carregando && !lista.data}
        erro={lista.erro}
        aoTentarNovamente={lista.recarregar}
        chave={(s) => s.id}
        nomeDaLinha={(s) => s.dispositivo}
        mensagemVazia={tpf.sessoes.nenhumaOutra}
        acoes={(s) =>
          s.atual ? null : (
            <Button
              type="button"
              variante="suave"
              tamanho="sm"
              aria-label={tpf.sessoes.encerrarDe(s.dispositivo)}
              onClick={() =>
                void encerrar(async () => {
                  await encerrarSessao(s.id);
                  return tpf.sessoes.encerrada;
                })
              }
            >
              {tpf.sessoes.encerrar}
            </Button>
          )
        }
      />
    </Card>
  );
}
