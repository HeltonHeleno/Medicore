import type { z } from 'zod';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import { tl } from '@medicore/dominio/i18n/pt-BR/leitos';
import {
  esquemaLeito,
  PERFIS_LEITO,
  type DadosLeitoValidados,
} from '@medicore/dominio/schemas/estrutura';
import type { LeitoDaEstrutura } from '@medicore/dominio/types';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { useToast } from '../../hooks/useToast';
import { editarLeito } from '../../services/estrutura';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';
import { Select } from '../ui/form/Select';

interface Valores {
  codigo: string;
  quarto: string;
  perfil: string;
  isolamento: boolean;
}

const c = tes.campos;

/** Fase 34 (BL-30.2): editar um leito. O código fica travado depois do primeiro uso (R-ES1). */
export function DialogoLeito({
  leito,
  aoFechar,
}: {
  leito: LeitoDaEstrutura;
  aoFechar: () => void;
}) {
  const toast = useToast();
  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaLeito as unknown as z.ZodType<DadosLeitoValidados, Valores>,
    valoresIniciais: {
      codigo: leito.codigo,
      quarto: leito.quarto ?? '',
      perfil: leito.perfil,
      isolamento: leito.isolamento,
    },
    rotulos: { codigo: c.codigoLeito, quarto: c.quarto, perfil: c.perfil },
    aoEnviar: async (dados) => {
      const l = await editarLeito(leito.id, dados, leito.versao);
      toast.sucesso(tes.avisos.leitoSalvo(l.codigo));
      aoFechar();
    },
  });
  const { register, formState } = form;
  const erro = (campo: keyof Valores) => formState.errors[campo]?.message;

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={tes.dialogos.editarLeito(leito.codigo)}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-leito" disabled={enviando}>
            {enviando ? t.formulario.salvando : tes.dialogos.salvar}
          </Button>
        </>
      }
    >
      <form id="form-leito" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            rotulo={c.codigoLeito}
            nome="codigo"
            obrigatorio
            dica={leito.usado ? c.codigoBloqueado : undefined}
            erro={erro('codigo')}
          >
            <Input
              {...register('codigo')}
              readOnly={leito.usado}
              maxLength={20}
              autoComplete="off"
              className="uppercase"
            />
          </Campo>
          <Campo rotulo={c.quarto} nome="quarto" erro={erro('quarto')}>
            <Input {...register('quarto')} maxLength={20} autoComplete="off" />
          </Campo>
          <Campo rotulo={c.perfil} nome="perfil" obrigatorio erro={erro('perfil')}>
            <Select
              vazia={false}
              {...register('perfil')}
              opcoes={PERFIS_LEITO.map((x) => ({ valor: x, rotulo: tl.perfis[x] }))}
            />
          </Campo>
        </div>
        <Checkbox rotulo={c.isolamento} {...register('isolamento')} />
      </form>
    </Modal>
  );
}
