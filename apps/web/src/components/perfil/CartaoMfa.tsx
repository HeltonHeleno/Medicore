/**
 * Fase 39 (BL-51.3) — Segundo fator: ativar, trocar o aplicativo, gerar códigos novos e (se o perfil
 * não exigir) desligar. Cada ação pede a senha; o segredo novo só vale depois do primeiro código.
 */
import { ta } from '@medicore/dominio/i18n/pt-BR/acesso';
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import type { PerfilUsuario } from '@medicore/dominio/types';
import { Check, Copy, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { usePerguntar } from '../../hooks/useConfirmar';
import { useToast } from '../../hooks/useToast';
import { concluirMfa, desligarMfa, iniciarMfa, novosCodigos } from '../../services/perfil';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { errosDosCampos, mensagem } from './erros';

type Acao = 'ativar' | 'trocar' | 'codigos' | 'desligar';
type Etapa =
  | { tipo: 'senha'; acao: Acao }
  | { tipo: 'codigo'; acao: Acao; segredo: string; qrSvg: string }
  | { tipo: 'codigos'; codigos: string[] };

export function CartaoMfa({ perfil, aoMudar }: { perfil: PerfilUsuario; aoMudar: () => void }) {
  const toast = useToast();
  const perguntar = usePerguntar();
  const [etapa, setEtapa] = useState<Etapa | null>(null);
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [copiados, setCopiados] = useState(false);

  const fechar = () => {
    setEtapa(null);
    setValor('');
    setErro(undefined);
    setCopiados(false);
  };
  const abrir = (acao: Acao) => {
    fechar();
    setEtapa({ tipo: 'senha', acao });
  };

  async function pedirDesligar() {
    const r = await perguntar({
      titulo: tpf.mfa.confirmarDesligarTitulo,
      mensagem: tpf.mfa.confirmarDesligarTexto,
      rotuloConfirmar: tpf.mfa.desligar,
      perigo: true,
    });
    if (r.confirmado) abrir('desligar');
  }

  async function avancar() {
    if (!etapa || etapa.tipo === 'codigos') return;
    setEnviando(true);
    setErro(undefined);
    try {
      if (etapa.tipo === 'senha') {
        if (etapa.acao === 'codigos') {
          setEtapa({ tipo: 'codigos', codigos: (await novosCodigos(valor)).codigos });
          aoMudar();
        } else if (etapa.acao === 'desligar') {
          await desligarMfa(valor);
          toast.sucesso(tpf.mfa.desligado);
          fechar();
          aoMudar();
        } else {
          setEtapa({ tipo: 'codigo', acao: etapa.acao, ...(await iniciarMfa(valor)) });
        }
      } else {
        const { codigos } = await concluirMfa(valor);
        toast.sucesso(etapa.acao === 'trocar' ? tpf.mfa.trocado : tpf.mfa.ligado);
        setEtapa({ tipo: 'codigos', codigos });
        aoMudar();
      }
      setValor('');
    } catch (e) {
      const campos = errosDosCampos(e);
      setErro(campos ? Object.values(campos)[0] : mensagem(e, tpf.falha));
    } finally {
      setEnviando(false);
    }
  }

  const desligavel = perfil.mfaAtivo && !perfil.mfaExigido;

  return (
    <Card titulo={tpf.mfa.titulo}>
      <p className="text-[14px]">{perfil.mfaAtivo ? tpf.mfa.ativo : tpf.mfa.inativo}</p>
      {perfil.mfaExigido && <p className="mt-1 text-[13.5px] text-text-muted">{tpf.mfa.exigido}</p>}
      {perfil.mfaAtivo && (
        <p className="mt-1 text-[13.5px] text-text-muted">
          {tpf.mfa.codigosRestantes(perfil.codigosRestantes)}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {perfil.mfaAtivo ? (
          <>
            <Button
              type="button"
              variante="contorno"
              iconeEsquerda={<ShieldCheck size={17} />}
              onClick={() => abrir('trocar')}
            >
              {tpf.mfa.trocar}
            </Button>
            <Button type="button" variante="contorno" onClick={() => abrir('codigos')}>
              {tpf.mfa.novosCodigos}
            </Button>
            {desligavel && (
              <Button
                type="button"
                variante="contornoPerigo"
                iconeEsquerda={<ShieldOff size={17} />}
                onClick={() => void pedirDesligar()}
              >
                {tpf.mfa.desligar}
              </Button>
            )}
          </>
        ) : (
          <Button
            type="button"
            iconeEsquerda={<ShieldCheck size={17} />}
            onClick={() => abrir('ativar')}
          >
            {tpf.mfa.ativar}
          </Button>
        )}
      </div>

      <Modal
        aberto={etapa !== null}
        aoFechar={fechar}
        titulo={
          etapa?.tipo === 'codigos'
            ? tpf.mfa.codigosTitulo
            : etapa?.acao === 'desligar'
              ? tpf.mfa.desligar
              : etapa?.acao === 'codigos'
                ? tpf.mfa.novosCodigos
                : etapa?.acao === 'trocar'
                  ? tpf.mfa.trocar
                  : tpf.mfa.ativar
        }
        rodape={
          etapa?.tipo === 'codigos' ? (
            <>
              <Button
                type="button"
                variante="contorno"
                iconeEsquerda={copiados ? <Check size={16} /> : <Copy size={16} />}
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(etapa.codigos.join('\n'))
                    .then(() => setCopiados(true))
                    .catch(() => {})
                }
              >
                {copiados ? tpf.mfa.copiados : tpf.mfa.copiar}
              </Button>
              <Button type="button" onClick={fechar}>
                {tpf.mfa.guardei}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variante="contorno" onClick={fechar}>
                {tpf.mfa.cancelar}
              </Button>
              <Button type="submit" form="form-mfa-perfil" disabled={enviando}>
                {etapa?.tipo === 'codigo' ? tpf.mfa.confirmar : tpf.mfa.continuar}
              </Button>
            </>
          )
        }
      >
        {etapa?.tipo === 'codigos' ? (
          <div className="space-y-3">
            <p className="text-[14px] text-text-muted">{tpf.mfa.codigosTexto}</p>
            <ul
              aria-label={tpf.mfa.codigosTitulo}
              className="grid grid-cols-2 gap-2 rounded-md border border-border bg-bg p-3 font-mono text-[14px]"
            >
              {etapa.codigos.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        ) : (
          etapa && (
            <form
              id="form-mfa-perfil"
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void avancar();
              }}
            >
              {etapa.tipo === 'senha' ? (
                <Campo
                  rotulo={tpf.senha.atual}
                  nome="senhaMfa"
                  obrigatorio
                  erro={erro}
                  dica={tpf.mfa.senhaParaContinuar}
                >
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={valor}
                    autoFocus
                    onChange={(e) => setValor(e.target.value)}
                  />
                </Campo>
              ) : (
                <>
                  <p className="text-[14px]">{tpf.mfa.passo1}</p>
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(etapa.qrSvg)}`}
                    alt={ta.mfa.qrRotulo}
                    width={176}
                    height={176}
                    className="mx-auto rounded-md bg-white p-2"
                  />
                  <p className="text-[13px] text-text-muted">
                    {tpf.mfa.chaveManual}{' '}
                    <code className="font-mono break-all text-text" data-testid="chave-mfa-perfil">
                      {etapa.segredo}
                    </code>
                  </p>
                  <Campo rotulo={tpf.mfa.codigo} nome="codigoMfa" obrigatorio erro={erro}>
                    <Input
                      value={valor}
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={6}
                      autoFocus
                      className="tracking-[0.2em]"
                      onChange={(e) => setValor(e.target.value)}
                    />
                  </Campo>
                </>
              )}
            </form>
          )
        )}
      </Modal>
    </Card>
  );
}
