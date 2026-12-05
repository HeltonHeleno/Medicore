import type { z } from 'zod';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import { esquemaInativarAlergia } from '@medicore/dominio/schemas/alergia';
import type { AlergiaPaciente, Paciente } from '@medicore/dominio/types';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { useToast } from '../../hooks/useToast';
import { inativarAlergia } from '../../services/alergias';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';

/** Fase 33 (BL-18.3, R-AL3): inativar com motivo; a alergia fica no histórico. */
export function DialogoInativarAlergia({
  paciente,
  alergia,
  aoFechar,
  aoSalvar,
}: {
  paciente: Paciente;
  alergia: AlergiaPaciente;
  aoFechar: () => void;
  aoSalvar?: (p: Paciente) => void;
}) {
  const toast = useToast();
  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaInativarAlergia as unknown as z.ZodType<{ motivo: string }, { motivo: string }>,
    valoresIniciais: { motivo: '' },
    rotulos: { motivo: tal.campos.motivo },
    aoEnviar: async ({ motivo }) => {
      const p = await inativarAlergia(paciente.id, alergia.id, { motivo }, paciente.versao);
      toast.sucesso(tal.sucesso.inativada(alergia.substancia.nome));
      aoSalvar?.(p);
      aoFechar();
    },
  });
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={tal.inativarTitulo(alergia.substancia.nome)}
      descricao={tal.inativarDescricao}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-inativar-alergia" variante="perigo" disabled={enviando}>
            {enviando ? t.formulario.salvando : tal.inativar}
          </Button>
        </>
      }
    >
      <form id="form-inativar-alergia" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <Campo
          rotulo={tal.campos.motivo}
          nome="motivo"
          obrigatorio
          dica={tal.campos.motivoAjuda}
          erro={form.formState.errors.motivo?.message}
        >
          <Input {...form.register('motivo')} maxLength={200} autoComplete="off" />
        </Campo>
      </form>
    </Modal>
  );
}
