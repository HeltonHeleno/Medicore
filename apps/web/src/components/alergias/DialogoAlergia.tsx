import { Controller, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tal } from '@medicore/dominio/i18n/pt-BR/alergias';
import { esquemaAlergia, type DadosAlergiaValidados } from '@medicore/dominio/schemas/alergia';
import {
  GRAVIDADES_ALERGIA,
  ORIGENS_ALERGIA,
  TIPOS_ALERGIA,
  type Paciente,
} from '@medicore/dominio/types';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { useToast } from '../../hooks/useToast';
import { registrarAlergia } from '../../services/alergias';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';
import { Select } from '../ui/form/Select';
import { CampoSubstancia } from './CampoSubstancia';

interface Valores {
  substancia: { codigo?: string; nome: string };
  tipo: string;
  reacao: string;
  gravidade: string;
  origem: string;
}

const c = tal.campos;

/**
 * Fase 33 (BL-18.1): registrar uma alergia. Quem abre monta o diálogo só enquanto ele está
 * aberto (o formulário começa limpo) e passa o paciente na versão da tela (R-G1).
 */
export function DialogoAlergia({
  paciente,
  aoFechar,
  aoSalvar,
}: {
  paciente: Paciente;
  aoFechar: () => void;
  aoSalvar?: (p: Paciente) => void;
}) {
  const toast = useToast();
  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaAlergia as unknown as z.ZodType<DadosAlergiaValidados, Valores>,
    valoresIniciais: {
      substancia: { nome: '' },
      tipo: '',
      reacao: '',
      gravidade: '',
      origem: 'relatada',
    },
    rotulos: {
      'substancia.nome': c.substancia,
      tipo: c.tipo,
      reacao: c.reacao,
      gravidade: c.gravidade,
      origem: c.origem,
    },
    aoEnviar: async (dados) => {
      const p = await registrarAlergia(paciente.id, dados, paciente.versao);
      toast.sucesso(tal.sucesso.registrada(dados.substancia.nome));
      aoSalvar?.(p);
      aoFechar();
    },
  });
  const { register, control, formState, setValue, getValues } = form;
  const substancia = useWatch({ control, name: 'substancia' });
  const erro = (campo: string) =>
    (campo === 'substancia.nome'
      ? formState.errors.substancia?.nome?.message
      : formState.errors[campo as keyof Valores]?.message) as string | undefined;

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={tal.registrar}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-alergia" disabled={enviando}>
            {enviando ? t.formulario.salvando : tal.registrar}
          </Button>
        </>
      }
    >
      <form id="form-alergia" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <Campo
          rotulo={c.substancia}
          nome="substancia.nome"
          obrigatorio
          dica={c.substanciaAjuda}
          erro={erro('substancia.nome')}
        >
          <Controller
            control={control}
            name="substancia"
            render={({ field }) => (
              <CampoSubstancia
                name="substancia"
                valor={field.value.nome ? field.value : null}
                aoMudar={(v) => {
                  field.onChange(v ? { codigo: v.codigo, nome: v.nome } : { nome: '' });
                  // O tipo vem do catálogo, se a pessoa ainda não escolheu.
                  if (v?.tipo && !getValues('tipo')) setValue('tipo', v.tipo);
                }}
              />
            )}
          />
        </Campo>
        {/* "não codificada": avisa que o alerta será pelo texto. */}
        {substancia?.nome && !substancia.codigo && (
          <p className="-mt-2 text-[13px] text-warning">{tal.naoCodificadaAjuda}</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo={c.tipo} nome="tipo" obrigatorio erro={erro('tipo')}>
            <Select
              {...register('tipo')}
              opcoes={TIPOS_ALERGIA.map((x) => ({ valor: x, rotulo: tal.tipos[x] }))}
            />
          </Campo>
          <Campo rotulo={c.gravidade} nome="gravidade" obrigatorio erro={erro('gravidade')}>
            <Select
              {...register('gravidade')}
              opcoes={GRAVIDADES_ALERGIA.map((x) => ({ valor: x, rotulo: tal.gravidades[x] }))}
            />
          </Campo>
          <Campo rotulo={c.origem} nome="origem" obrigatorio erro={erro('origem')}>
            <Select
              {...register('origem')}
              vazia={false}
              opcoes={ORIGENS_ALERGIA.map((x) => ({ valor: x, rotulo: tal.origens[x] }))}
            />
          </Campo>
          <Campo rotulo={c.reacao} nome="reacao" dica={c.reacaoAjuda} erro={erro('reacao')}>
            <Input {...register('reacao')} maxLength={200} autoComplete="off" />
          </Campo>
        </div>
      </form>
    </Modal>
  );
}
