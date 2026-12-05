import { useState, type FormEvent } from 'react';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { PERFIS_LEITO } from '@medicore/dominio/schemas/estrutura';
import type { PerfilLeito, Setor } from '@medicore/dominio/types';
import { prefixoDoSetor, sugerirCodigos } from '@medicore/dominio/utils/estrutura';
import { useToast } from '../../hooks/useToast';
import { criarLeitos } from '../../services/estrutura';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Input } from '../ui/form/Input';
import { Select } from '../ui/form/Select';
import { idDoCampo } from '../ui/form/estilos';

const c = tes.campos;
const MAXIMO = 20;

/**
 * Fase 34 (BL-30.2): um quarto com N leitos de uma vez. Os códigos são sugeridos pelo prefixo e
 * pelo quarto (`ENF-305A`, `ENF-305B`) e podem ser editados; mudar o quarto, a quantidade ou o
 * prefixo gera de novo. Erros do serviço (código repetido) aparecem no código certo.
 */
export function DialogoQuarto({
  setor,
  codigosExistentes,
  aoFechar,
}: {
  setor: Setor;
  codigosExistentes: readonly string[];
  aoFechar: () => void;
}) {
  const toast = useToast();
  const [quarto, setQuarto] = useState('');
  const [quantidade, setQuantidade] = useState('2');
  const [prefixo, setPrefixo] = useState(prefixoDoSetor(setor.nome));
  const [perfil, setPerfil] = useState<PerfilLeito>('adulto');
  const [isolamento, setIsolamento] = useState(false);
  const n = Math.min(MAXIMO, Math.max(1, Number.parseInt(quantidade, 10) || 1));
  const sugeridos = sugerirCodigos(prefixo || 'LT', quarto, n, codigosExistentes);
  const [editados, setEditados] = useState<Record<number, string>>({});
  const codigos = sugeridos.map((s, i) => editados[i] ?? s);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  // Mudar o que gera os códigos descarta as edições à mão (a lista é outra).
  const regenerar = (f: () => void) => {
    f();
    setEditados({});
  };

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErros({});
    try {
      const novos = await criarLeitos({
        setorId: setor.id,
        quarto,
        codigos,
        perfil,
        isolamento,
      });
      toast.sucesso(tes.avisos.leitosCriados(novos.length, setor.nome));
      aoFechar();
    } catch (erro) {
      const campos =
        erro instanceof ErroValidacao
          ? erro.campos
          : erro instanceof ErroConflito && erro.campo
            ? { [erro.campo]: erro.message }
            : null;
      if (!campos) {
        toast.erro(erro instanceof Error ? erro.message : String(erro));
      } else {
        setErros(campos);
        const primeiro = Object.keys(campos)[0];
        if (primeiro) document.getElementById(idDoCampo(primeiro))?.focus();
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={tes.dialogos.novoQuarto(setor.nome)}
      tamanho="lg"
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-quarto" disabled={enviando}>
            {enviando ? t.formulario.salvando : tes.dialogos.criarLeitos(n)}
          </Button>
        </>
      }
    >
      <form id="form-quarto" onSubmit={enviar} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo={c.quarto} nome="quarto" dica={c.quartoDica} erro={erros.quarto}>
            <Input
              value={quarto}
              onChange={(e) => regenerar(() => setQuarto(e.target.value))}
              maxLength={20}
              autoComplete="off"
            />
          </Campo>
          <Campo rotulo={c.quantidade} nome="quantidade" obrigatorio>
            <Input
              type="number"
              min={1}
              max={MAXIMO}
              inputMode="numeric"
              value={quantidade}
              onChange={(e) => regenerar(() => setQuantidade(e.target.value))}
            />
          </Campo>
          <Campo rotulo={c.prefixo} nome="prefixo" obrigatorio>
            <Input
              value={prefixo}
              onChange={(e) => regenerar(() => setPrefixo(e.target.value.toUpperCase()))}
              maxLength={8}
              autoComplete="off"
            />
          </Campo>
        </div>
        <fieldset>
          <legend className="mb-1 text-[14px] font-medium">{c.codigos}</legend>
          <p className="mb-2 text-[13px] text-text-muted">{c.codigosDica}</p>
          {erros.codigos && (
            <p role="alert" className="mb-2 text-[13px] font-medium text-danger">
              {erros.codigos}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            {codigos.map((codigo, i) => (
              <Campo
                key={i}
                rotulo={c.codigo(i + 1)}
                nome={`codigos.${i}`}
                erro={erros[`codigos.${i}`]}
              >
                <Input
                  value={codigo}
                  onChange={(e) =>
                    setEditados((x) => ({ ...x, [i]: e.target.value.toUpperCase() }))
                  }
                  maxLength={20}
                  autoComplete="off"
                />
              </Campo>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo={c.perfil} nome="perfil" obrigatorio>
            <Select
              vazia={false}
              value={perfil}
              onChange={(e) => setPerfil(e.target.value as PerfilLeito)}
              opcoes={PERFIS_LEITO.map((x) => ({ valor: x, rotulo: tl.perfis[x] }))}
            />
          </Campo>
        </div>
        <Checkbox
          rotulo={c.isolamento}
          checked={isolamento}
          onChange={(e) => setIsolamento(e.target.checked)}
        />
      </form>
    </Modal>
  );
}
