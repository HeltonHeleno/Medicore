/** Fase 39 (BL-51.1) — Dados da conta: nome de exibição, telefone e foto. */
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import { nomesPerfis } from '@medicore/dominio/i18n/pt-BR/perfis';
import type { PerfilUsuario } from '@medicore/dominio/types';
import { mascararTelefone } from '@medicore/dominio/utils/mascaras';
import { ImagePlus, Save, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { urlDaFoto } from '../../services/acesso';
import { editarPerfil, removerFoto, trocarFoto } from '../../services/perfil';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { errosDosCampos, mensagem } from './erros';
import { problemaDoArquivo, reduzirFoto } from './reduzir-foto';

export function CartaoDados({
  perfil,
  aoMudar,
}: {
  perfil: PerfilUsuario;
  aoMudar: (p: PerfilUsuario) => void;
}) {
  const toast = useToast();
  const [nomeExibicao, setNomeExibicao] = useState(perfil.nomeExibicao ?? '');
  const [telefone, setTelefone] = useState(
    perfil.telefone ? mascararTelefone(perfil.telefone) : '',
  );
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroFoto, setErroFoto] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const nome = perfil.nomeExibicao ?? perfil.nome;

  async function salvar() {
    setOcupado(true);
    setErros({});
    try {
      aoMudar(await editarPerfil({ nomeExibicao, telefone }));
      toast.sucesso(tpf.dados.salvo);
    } catch (e) {
      const campos = errosDosCampos(e);
      if (campos) setErros(campos);
      else toast.erro(mensagem(e, tpf.falha));
    } finally {
      setOcupado(false);
    }
  }

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    setErroFoto(undefined);
    const problema = problemaDoArquivo(arquivo);
    if (problema) return setErroFoto(problema);
    setOcupado(true);
    try {
      aoMudar(await trocarFoto(await reduzirFoto(arquivo)));
      toast.sucesso(tpf.foto.salva);
    } catch (e) {
      setErroFoto(errosDosCampos(e)?.foto ?? mensagem(e, tpf.foto.ilegivel));
    } finally {
      setOcupado(false);
      if (arquivoRef.current) arquivoRef.current.value = '';
    }
  }

  async function semFoto() {
    setOcupado(true);
    try {
      aoMudar(await removerFoto());
      toast.sucesso(tpf.foto.removida);
    } catch (e) {
      toast.erro(mensagem(e, tpf.falha));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card titulo={tpf.dados.titulo}>
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="flex shrink-0 flex-col items-center gap-3 md:w-48">
          <Avatar
            nome={nome}
            url={perfil.fotoEm ? urlDaFoto(perfil.fotoEm) : undefined}
            tamanho={96}
          />
          <input
            ref={arquivoRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="arquivo-foto"
            onChange={(e) => void escolher(e.target.files?.[0])}
          />
          <Button
            type="button"
            variante="contorno"
            tamanho="sm"
            iconeEsquerda={<ImagePlus size={16} />}
            disabled={ocupado}
            onClick={() => arquivoRef.current?.click()}
          >
            {perfil.fotoEm ? tpf.foto.trocar : tpf.foto.escolher}
          </Button>
          {perfil.fotoEm && (
            <Button
              type="button"
              variante="suave"
              tamanho="sm"
              iconeEsquerda={<Trash2 size={16} />}
              disabled={ocupado}
              onClick={() => void semFoto()}
            >
              {tpf.foto.remover}
            </Button>
          )}
          <p className="text-center text-[12.5px] text-text-muted">
            {perfil.fotoEm ? tpf.foto.ajuda : tpf.foto.semFoto}
          </p>
          {erroFoto && (
            <p role="alert" className="text-center text-[13px] text-danger">
              {erroFoto}
            </p>
          )}
        </div>

        <form
          noValidate
          className="grid flex-1 gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar();
          }}
        >
          <Campo rotulo={tpf.dados.nome} nome="nome" dica={tpf.dados.nomeAjuda}>
            <Input value={perfil.nome} readOnly />
          </Campo>
          <Campo rotulo={tpf.dados.email} nome="email" dica={tpf.dados.emailAjuda}>
            <Input value={perfil.email} readOnly />
          </Campo>
          <Campo
            rotulo={tpf.dados.nomeExibicao}
            nome="nomeExibicao"
            dica={tpf.dados.nomeExibicaoAjuda}
            erro={erros.nomeExibicao}
          >
            <Input
              value={nomeExibicao}
              maxLength={80}
              autoComplete="nickname"
              onChange={(e) => setNomeExibicao(e.target.value)}
            />
          </Campo>
          <Campo rotulo={tpf.dados.telefone} nome="telefone" erro={erros.telefone}>
            <Input
              value={telefone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
            />
          </Campo>
          <div className="md:col-span-2">
            <p className="text-[13px] font-medium text-text-muted">{tpf.dados.perfis}</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label={tpf.dados.perfis}>
              {perfil.perfis.map((p) => (
                <li
                  key={p}
                  className="rounded-full bg-primary-light px-2.5 py-0.5 text-[12.5px] font-medium text-on-primary-light"
                >
                  {nomesPerfis[p]}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-end md:col-span-2">
            <Button type="submit" iconeEsquerda={<Save size={17} />} disabled={ocupado}>
              {tpf.dados.salvar}
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
