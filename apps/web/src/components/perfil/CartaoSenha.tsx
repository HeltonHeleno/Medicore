/** Fase 39 (BL-51.2) — Trocar a senha: a atual confere; as outras sessões são encerradas. */
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { trocarSenha } from '../../services/perfil';
import { CamposSenhaNova } from '../acesso/CamposSenhaNova';
import { problemaLocal, type SenhaNova } from '../acesso/senha-nova';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { errosDosCampos, mensagem } from './erros';

export function CartaoSenha({ email, aoTrocar }: { email: string; aoTrocar: () => void }) {
  const toast = useToast();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState<SenhaNova>({ senha: '', confirmacao: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const local = problemaLocal(nova);
    if (!atual || local) {
      return setErros({
        ...(!atual ? { senhaAtual: tpf.senha.incorreta } : {}),
        ...(local ? { senhaNova: local } : {}),
      });
    }
    setErros({});
    setEnviando(true);
    try {
      const { encerradas } = await trocarSenha(atual, nova.senha);
      toast.sucesso(tpf.senha.salva(encerradas));
      setAtual('');
      setNova({ senha: '', confirmacao: '' });
      aoTrocar();
    } catch (e) {
      const campos = errosDosCampos(e);
      if (campos) setErros(campos);
      else toast.erro(mensagem(e, tpf.falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card titulo={tpf.senha.titulo}>
      <p className="mb-4 text-[13.5px] text-text-muted">{tpf.senha.descricao}</p>
      <form
        noValidate
        className="grid max-w-md gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        <Campo rotulo={tpf.senha.atual} nome="senhaAtual" obrigatorio erro={erros.senhaAtual}>
          <Input
            type="password"
            autoComplete="current-password"
            value={atual}
            onChange={(e) => setAtual(e.target.value)}
          />
        </Campo>
        <CamposSenhaNova valor={nova} aoMudar={setNova} erro={erros.senhaNova} email={email} />
        <div>
          <Button type="submit" iconeEsquerda={<KeyRound size={17} />} disabled={enviando}>
            {tpf.senha.salvar}
          </Button>
        </div>
      </form>
    </Card>
  );
}
