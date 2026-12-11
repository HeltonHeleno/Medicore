import { useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tdoc } from '@medicore/dominio/i18n/pt-BR/documentos';
import {
  esquemaRecemNascido,
  SEXOS,
  type DadosRecemNascido,
} from '@medicore/dominio/schemas/paciente';
import type { Paciente } from '@medicore/dominio/types';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { hojeNoFuso } from '@medicore/dominio/utils/datas';
import { useFormularioEntidade } from '../../hooks/useFormularioEntidade';
import { useToast } from '../../hooks/useToast';
import { cadastrarRecemNascido } from '../../services/pacientes';
import { Button } from '../ui/Button';
import { Modal } from '../ui/feedback/Modal';
import { Campo } from '../ui/form/Campo';
import { Checkbox } from '../ui/form/Checkbox';
import { Input } from '../ui/form/Input';
import { ResumoErros } from '../ui/form/ResumoErros';
import { Select } from '../ui/form/Select';
import { ControleData, ControleHora } from '../ui/form/ControlesTemporais';

interface Valores {
  nome: string;
  dataNascimento: string;
  horaNascimento: string;
  sexo: string;
  consentimentoLgpd: boolean;
}

const r = tdoc.rn;

/**
 * Fase 32 (BL-13.2): cadastra o recém-nascido a partir do detalhe da mãe. O resto do cadastro
 * (responsável, telefone, convênio, endereço) vem dela; ao terminar, abre o cadastro do bebê.
 * Quem abre monta o diálogo só enquanto ele está aberto (o formulário começa limpo).
 */
export function DialogoRecemNascido({
  mae,
  aberto,
  aoFechar,
}: {
  mae: Paciente;
  aberto: boolean;
  aoFechar: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const nomeMae = nomeExibicaoPaciente(mae);
  const padrao = t.identificacao.nomeRecemNascido(mae.nome);

  const { form, enviar, enviando, resumo, tentativa } = useFormularioEntidade({
    esquema: esquemaRecemNascido as unknown as z.ZodType<DadosRecemNascido, Valores>,
    valoresIniciais: {
      nome: '',
      dataNascimento: hojeNoFuso(),
      horaNascimento: '',
      sexo: '',
      consentimentoLgpd: false,
    },
    rotulos: {
      nome: r.nome,
      dataNascimento: t.pacientes.campos.dataNascimento,
      horaNascimento: tdoc.form.horaNascimento,
      sexo: t.pacientes.campos.sexo,
      consentimentoLgpd: t.pacientes.secoes.consentimento,
    },
    aoEnviar: async (dados) => {
      const bebe = await cadastrarRecemNascido(mae.id, dados);
      toast.sucesso(r.sucesso(bebe.nome));
      aoFechar();
      navigate(`/pacientes/${bebe.id}`);
    },
  });
  const { register, control, formState } = form;
  const erro = (campo: keyof Valores) => formState.errors[campo]?.message as string | undefined;

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={r.titulo}
      descricao={r.descricao(nomeMae)}
      rodape={
        <>
          <Button variante="contorno" onClick={aoFechar}>
            {t.formulario.cancelar}
          </Button>
          <Button type="submit" form="form-recem-nascido" disabled={enviando}>
            {enviando ? t.formulario.salvando : r.confirmar}
          </Button>
        </>
      }
    >
      <form id="form-recem-nascido" onSubmit={enviar} noValidate className="space-y-4">
        <ResumoErros erros={resumo} tentativa={tentativa} />
        <Campo rotulo={r.nome} nome="nome" dica={r.nomeAjuda(padrao)} erro={erro('nome')}>
          <Input {...register('nome')} autoComplete="off" maxLength={120} placeholder={padrao} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            rotulo={t.pacientes.campos.dataNascimento}
            nome="dataNascimento"
            obrigatorio
            erro={erro('dataNascimento')}
          >
            <ControleData control={control} name="dataNascimento" max={hojeNoFuso()} />
          </Campo>
          <Campo
            rotulo={tdoc.form.horaNascimento}
            nome="horaNascimento"
            erro={erro('horaNascimento')}
          >
            <ControleHora control={control} name="horaNascimento" />
          </Campo>
        </div>
        <Campo rotulo={t.pacientes.campos.sexo} nome="sexo" obrigatorio erro={erro('sexo')}>
          <Select
            {...register('sexo')}
            opcoes={SEXOS.map((s) => ({ valor: s, rotulo: t.pacientes.sexos[s] }))}
          />
        </Campo>
        <Checkbox
          {...register('consentimentoLgpd')}
          rotulo={r.consentimento}
          erro={erro('consentimentoLgpd')}
        />
      </form>
    </Modal>
  );
}
