import type { z } from 'zod';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import { esquemaDesativar } from '@medicore/dominio/schemas/estrutura';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';

/** Fase 34 (BL-30.3, D39): desativar setor ou leito, com motivo; nada é excluído. */
export function DialogoDesativar({
  titulo,
  descricao,
  aoFechar,
  aoDesativar,
}: {
  titulo: string;
  descricao: string;
  aoFechar: () => void;
  /** Grava; erros do serviço aparecem no diálogo. */
  aoDesativar: (motivo: string) => Promise<void>;
}) {
  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaDesativar as unknown as z.ZodType<{ motivo: string }, { motivo: string }>,
    valoresIniciais: { motivo: '' },
    rotulos: { motivo: tes.campos.motivo },
    aoEnviar: async ({ motivo }) => {
      await aoDesativar(motivo);
      aoFechar();
    },
  });
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={titulo}
      descricao={descricao}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-desativar" variante="perigo" disabled={enviando}>
            {enviando ? t.formulario.salvando : tes.acoes.desativar}
          </Button>
        </>
      }
    >
      <form id="form-desativar" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <Campo
          rotulo={tes.campos.motivo}
          nome="motivo"
          obrigatorio
          erro={form.formState.errors.motivo?.message}
        >
          <Input {...form.register('motivo')} maxLength={200} autoComplete="off" />
        </Campo>
      </form>
    </Modal>
  );
}
