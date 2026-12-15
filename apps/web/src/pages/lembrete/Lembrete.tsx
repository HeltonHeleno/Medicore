/**
 * Fase 46 (BL-15.3) — `/lembrete/:token`: a página do link do lembrete, pública (fora do layout,
 * sem login). Mostra o médico, a data e a hora — nunca o nome do paciente nem o motivo — e deixa
 * confirmar, cancelar (com uma segunda confirmação) ou não receber mais lembretes.
 */
import { ErroConflito, ErroNaoEncontrado } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import type { LembretePublico } from '@medicore/dominio/types';
import { dataDoInstante, formatarData, horaDoInstante } from '@medicore/dominio/utils/datas';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LayoutAcesso } from '../../components/acesso/LayoutAcesso';
import { Button } from '../../components/ui/Button';
import { obterLembretePublico, responderLembrete } from '../../services/lembretes';

const pb = tlb.publico;
type Acao = 'confirmar' | 'cancelar' | 'sair';

const mensagemDe = (e: unknown) =>
  e instanceof ErroNaoEncontrado || e instanceof ErroConflito
    ? e.message
    : e instanceof Error
      ? e.message
      : t.erros.inesperadoTitulo;

export default function Lembrete() {
  const { token = '' } = useParams();
  const [dados, setDados] = useState<LembretePublico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [cancelando, setCancelando] = useState(false);

  useEffect(() => {
    let vivo = true;
    obterLembretePublico(token)
      .then((d) => vivo && setDados(d))
      .catch(
        (e: unknown) => vivo && setErro(e instanceof ErroNaoEncontrado ? e.message : pb.invalido),
      );
    return () => {
      vivo = false;
    };
  }, [token]);

  async function responder(acao: Acao) {
    setEnviando(true);
    setErro(null);
    try {
      setDados(await responderLembrete(token, acao));
      setCancelando(false);
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setEnviando(false);
    }
  }

  const descricao = dados
    ? pb.descricao(
        dados.medicoNome,
        formatarData(dataDoInstante(dados.inicio)),
        horaDoInstante(dados.inicio),
      )
    : undefined;
  const aberta = dados && !dados.resposta && dados.situacaoConsulta !== 'encerrada';

  return (
    <LayoutAcesso titulo={pb.titulo} descricao={descricao}>
      <div className="space-y-4">
        {!dados && !erro && (
          <p role="status" aria-busy="true" className="text-[14px] text-text-muted">
            {pb.carregando}
          </p>
        )}
        <div role="status" className="space-y-2 text-[14.5px]">
          {erro && <p className="font-medium text-danger">{erro}</p>}
          {dados?.resposta && (
            <p className="font-medium text-primary">{pb.respondido[dados.resposta]}</p>
          )}
          {dados && !dados.resposta && dados.situacaoConsulta === 'encerrada' && (
            <p>{pb.encerrada}</p>
          )}
          {dados && !dados.resposta && dados.situacaoConsulta === 'confirmada' && (
            <p>{pb.respondido.confirmou}</p>
          )}
        </div>
        {aberta && !cancelando && (
          <div className="flex flex-col gap-2">
            {dados.situacaoConsulta === 'agendada' && (
              <Button
                onClick={() => void responder('confirmar')}
                disabled={enviando}
                aria-busy={enviando}
              >
                {pb.confirmar}
              </Button>
            )}
            <Button
              variante="contornoPerigo"
              onClick={() => setCancelando(true)}
              disabled={enviando}
            >
              {pb.cancelar}
            </Button>
          </div>
        )}
        {aberta && cancelando && (
          <div className="space-y-3 rounded-lg border border-danger/30 p-3">
            <p className="text-[14px]">{pb.confirmarCancelar}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variante="perigo"
                onClick={() => void responder('cancelar')}
                disabled={enviando}
                aria-busy={enviando}
              >
                {pb.cancelar}
              </Button>
              <Button variante="contorno" onClick={() => setCancelando(false)} disabled={enviando}>
                {pb.voltar}
              </Button>
            </div>
          </div>
        )}
        {dados && dados.resposta !== 'sair' && (
          <Button variante="suave" onClick={() => void responder('sair')} disabled={enviando}>
            {pb.sair}
          </Button>
        )}
      </div>
    </LayoutAcesso>
  );
}
