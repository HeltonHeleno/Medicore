/**
 * Configurações › Painéis de chamada (Fase 50, BL-31.1, D53): as TVs da sala de espera da
 * emergência. Cada uma tem um link próprio (token de dispositivo, sem login de pessoa), que aparece
 * uma vez só, ao criar; revogar desliga a TV na hora. Só o Administrador. No modo navegador não há
 * login: a TV abre direto em `/painel-chamada`.
 */
import { novoPainel } from '@medicore/dominio/contrato/painel-chamada';
import { tpc } from '@medicore/dominio/i18n/pt-BR/painel-chamada';
import type { DispositivoPainel } from '@medicore/dominio/types/painel-chamada';
import { formatarDataHora } from '@medicore/dominio/utils/datas';
import { Copy, ExternalLink, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { classesBotao } from '../../components/ui/buttonStyles';
import { Card } from '../../components/ui/Card';
import { Campo } from '../../components/ui/form/Campo';
import { Input } from '../../components/ui/form/Input';
import { CabecalhoPagina } from '../../components/ui/lista/CabecalhoPagina';
import { DataTable, type Coluna } from '../../components/ui/lista/DataTable';
import { useAsync } from '../../hooks/useAsync';
import { useConfirmar } from '../../hooks/useConfirmar';
import { useToast } from '../../hooks/useToast';
import { COM_LOGIN } from '../../services/acesso';
import { criarPainel, listarPaineis, revogarPainel } from '../../services/painel-chamada';

const linkDoPainel = (token: string) => `${window.location.origin}/painel-chamada#${token}`;

export default function PaineisChamada() {
  return (
    <>
      <CabecalhoPagina titulo={tpc.aba} descricao={tpc.descricao} />
      {COM_LOGIN ? (
        <Gerenciar />
      ) : (
        <Card className="space-y-3">
          <p className="text-[14px]">{tpc.soModoApi}</p>
          <a
            href="/painel-chamada"
            target="_blank"
            rel="noopener"
            className={classesBotao({ variante: 'contorno' })}
          >
            <ExternalLink size={18} aria-hidden />
            {tpc.abrir}
          </a>
        </Card>
      )}
    </>
  );
}

function Gerenciar() {
  const toast = useToast();
  const confirmar = useConfirmar();
  const idLink = useId();
  const paineis = useAsync(listarPaineis);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [criando, setCriando] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  async function criar() {
    const r = novoPainel.safeParse({ nome });
    if (!r.success) {
      setErro(r.error.issues[0]!.message);
      return;
    }
    setErro(undefined);
    setCriando(true);
    try {
      const { painel, token } = await criarPainel(r.data.nome);
      setLink(linkDoPainel(token));
      setNome('');
      toast.sucesso(tpc.criado(painel.nome));
      paineis.recarregar();
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    } finally {
      setCriando(false);
    }
  }

  async function revogar(p: DispositivoPainel) {
    const ok = await confirmar({
      titulo: tpc.revogarTitulo(p.nome),
      mensagem: tpc.revogarTexto,
      rotuloConfirmar: tpc.revogar,
      perigo: true,
    });
    if (!ok) return;
    try {
      await revogarPainel(p.id);
      toast.sucesso(tpc.revogadoAviso(p.nome));
      paineis.recarregar();
    } catch (e) {
      toast.erro(e instanceof Error ? e.message : String(e));
    }
  }

  const colunas: Coluna<DispositivoPainel>[] = [
    {
      id: 'nome',
      titulo: tpc.colunas.nome,
      celula: (p) => <span className="font-medium">{p.nome}</span>,
    },
    {
      id: 'criado',
      titulo: tpc.colunas.criado,
      celula: (p) => (
        <span className="tabular-nums">
          {formatarDataHora(p.criadoEm)}
          {p.criadoPor ? ` · ${p.criadoPor}` : ''}
        </span>
      ),
    },
    {
      id: 'ativado',
      titulo: tpc.colunas.ativado,
      celula: (p) => (
        <span className="tabular-nums">
          {p.ativadoEm ? formatarDataHora(p.ativadoEm) : tpc.nunca}
        </span>
      ),
    },
    {
      id: 'situacao',
      titulo: tpc.colunas.situacao,
      celula: (p) =>
        p.revogadoEm ? (
          <span className="text-text-muted">{tpc.revogado}</span>
        ) : (
          <span className="font-medium text-primary">{tpc.ativo}</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h2 className="text-[16px] font-semibold">{tpc.novo}</h2>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void criar();
          }}
        >
          <Campo
            rotulo={tpc.nomeCampo}
            nome="nome-painel"
            obrigatorio
            dica={tpc.nomeDica}
            erro={erro}
            className="min-w-[260px] flex-1"
          >
            <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
          </Campo>
          <Button type="submit" iconeEsquerda={<Plus size={18} />} disabled={criando}>
            {tpc.criar}
          </Button>
        </form>
        {link && (
          <div
            className="space-y-2 rounded-lg border border-primary/50 p-3"
            role="region"
            aria-labelledby={`${idLink}-titulo`}
          >
            <h3 id={`${idLink}-titulo`} className="text-[14px] font-semibold">
              {tpc.linkTitulo}
            </h3>
            <p className="text-[13.5px] text-text-muted">{tpc.linkTexto}</p>
            <p className="rounded bg-bg px-2 py-1.5 font-mono text-[13px] break-all">{link}</p>
            <Button
              variante="contorno"
              tamanho="sm"
              iconeEsquerda={<Copy size={15} />}
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(link)
                  .then(() => toast.sucesso(tpc.copiado))
                  .catch(() => undefined)
              }
            >
              {tpc.copiar}
            </Button>
          </div>
        )}
      </Card>
      <Card>
        <DataTable
          legenda={tpc.aba}
          colunas={colunas}
          linhas={paineis.data}
          carregando={paineis.carregando}
          erro={paineis.erro}
          aoTentarNovamente={paineis.recarregar}
          chave={(p) => p.id}
          nomeDaLinha={(p) => p.nome}
          mensagemVazia={tpc.vazio}
          acoes={(p) =>
            p.revogadoEm ? null : (
              <Button variante="contorno" tamanho="sm" onClick={() => void revogar(p)}>
                {tpc.revogar}
              </Button>
            )
          }
        />
      </Card>
    </div>
  );
}
