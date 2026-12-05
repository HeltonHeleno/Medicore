import type { z } from 'zod';
import { DEPARTAMENTOS } from '@medicore/dominio/config/departamentos';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tes } from '@medicore/dominio/i18n/pt-BR/estrutura';
import {
  esquemaSetor,
  TIPOS_SETOR,
  type DadosSetorValidados,
} from '@medicore/dominio/schemas/estrutura';
import type { Setor } from '@medicore/dominio/types';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { useToast } from '../../hooks/useToast';
import { criarSetor, editarSetor } from '../../services/estrutura';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';
import { Select } from '../ui/form/Select';

interface Valores {
  nome: string;
  tipo: string;
  ordem: string;
  departamentoId: string;
}

const c = tes.campos;

/**
 * Fase 34 (BL-30.1): novo setor ou edição de um setor (nome único, tipo, ordem no mapa e o
 * departamento dos médicos). Montado só enquanto aberto; recebe o setor na versão da tela.
 */
export function DialogoSetor({
  setor,
  proximaOrdem,
  aoFechar,
}: {
  setor?: Setor;
  proximaOrdem: number;
  aoFechar: () => void;
}) {
  const toast = useToast();
  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaSetor as unknown as z.ZodType<DadosSetorValidados, Valores>,
    valoresIniciais: {
      nome: setor?.nome ?? '',
      tipo: setor?.tipo ?? 'internacao',
      ordem: String(setor?.ordem ?? proximaOrdem),
      departamentoId: setor?.departamentoId ?? '',
    },
    rotulos: { nome: c.nome, tipo: c.tipo, ordem: c.ordem, departamentoId: c.departamento },
    aoEnviar: async (dados) => {
      if (setor) {
        const s = await editarSetor(setor.id, dados, setor.versao);
        toast.sucesso(tes.avisos.setorSalvo(s.nome));
      } else {
        const s = await criarSetor(dados);
        toast.sucesso(tes.avisos.setorCriado(s.nome));
      }
      aoFechar();
    },
  });
  const { register, formState } = form;
  const erro = (campo: keyof Valores) => formState.errors[campo]?.message;
  const titulo = setor ? tes.dialogos.editarSetor(setor.nome) : tes.dialogos.novoSetor;

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={titulo}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-setor" disabled={enviando}>
            {enviando
              ? t.formulario.salvando
              : setor
                ? tes.dialogos.salvar
                : tes.dialogos.criarSetor}
          </Button>
        </>
      }
    >
      <form id="form-setor" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <Campo rotulo={c.nome} nome="nome" obrigatorio erro={erro('nome')}>
          <Input {...register('nome')} maxLength={60} autoComplete="off" />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo={c.tipo} nome="tipo" obrigatorio erro={erro('tipo')}>
            <Select
              vazia={false}
              {...register('tipo')}
              opcoes={TIPOS_SETOR.map((x) => ({ valor: x, rotulo: tes.tipos[x] }))}
            />
          </Campo>
          <Campo rotulo={c.ordem} nome="ordem" obrigatorio dica={c.ordemDica} erro={erro('ordem')}>
            <Input {...register('ordem')} type="number" min={1} max={99} inputMode="numeric" />
          </Campo>
        </div>
        <Campo
          rotulo={c.departamento}
          nome="departamentoId"
          dica={c.departamentoDica}
          erro={erro('departamentoId')}
        >
          <Select
            {...register('departamentoId')}
            vazia={c.semDepartamento}
            opcoes={DEPARTAMENTOS.map((d) => ({ valor: d.id, rotulo: d.nome }))}
          />
        </Campo>
      </form>
    </Modal>
  );
}
