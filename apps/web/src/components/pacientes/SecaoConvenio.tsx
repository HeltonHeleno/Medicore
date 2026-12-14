/**
 * Fase 45 (BL-14.2, D48) — O convênio no formulário do paciente: a operadora cadastrada (ou
 * "Outra (não cadastrada)", com o nome em texto livre, como antes), o plano, a carteirinha e a
 * validade. O convênio antigo em texto livre aparece "a revisar", com a sugestão por nome.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { DadosPaciente } from '@medicore/dominio/schemas/paciente';
import type { Paciente } from '@medicore/dominio/types';
import { convenioARevisar, sugerirOperadora } from '@medicore/dominio/utils/convenios';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { useOperadoras } from '../../hooks/useConvenios';
import { AvisoConvenio } from '../convenios/AvisoConvenio';
import { Button } from '../ui/Button';
import { Campo } from '../ui/form/Campo';
import { ControleData } from '../ui/form/ControlesTemporais';
import { Input } from '../ui/form/Input';
import { RadioGroup } from '../ui/form/RadioGroup';
import { SecaoFormulario } from '../ui/form/SecaoFormulario';
import { Select } from '../ui/form/Select';
import type { ValoresPaciente } from './valoresPaciente';

const p = t.pacientes;
const c = p.campos;

export function SecaoConvenio({
  form,
  paciente,
  erroDe,
  vencido,
}: {
  form: UseFormReturn<ValoresPaciente, unknown, DadosPaciente>;
  paciente?: Paciente;
  erroDe: (caminho: string) => string | undefined;
  vencido: boolean;
}) {
  const { control, register, setValue } = form;
  const operadoras = useOperadoras();
  const [tipo, operadoraId, planoId, nome] = useWatch({
    control,
    name: ['convenio.tipo', 'convenio.operadoraId', 'convenio.planoId', 'convenio.nome'],
  });
  const lista = operadoras.data ?? [];
  const escolhida = lista.find((o) => o.id === operadoraId);
  // A desativada só aparece se já é a do paciente (R-CV3 aceita manter).
  const anterior = paciente?.convenio.tipo === 'convenio' ? paciente.convenio : undefined;
  const opcoesOperadora = lista
    .filter((o) => o.ativa || o.id === anterior?.operadoraId)
    .map((o) => ({ valor: o.id, rotulo: o.ativa ? o.nome : `${o.nome} (${tcv.inativa})` }));
  const opcoesPlano = (escolhida?.planos ?? [])
    .filter(
      (pl) => pl.ativo || (pl.id === anterior?.planoId && escolhida?.id === anterior?.operadoraId),
    )
    .map((pl) => ({ valor: pl.id, rotulo: pl.ativo ? pl.nome : `${pl.nome} (${tcv.inativo})` }));

  const aRevisar = tipo === 'convenio' && !operadoraId && convenioARevisar(paciente?.convenio);
  const sugestao = aRevisar ? sugerirOperadora(nome ?? '', lista) : undefined;

  const escolher = (id: string) => {
    setValue('convenio.operadoraId', id, { shouldDirty: true });
    setValue('convenio.planoId', '', { shouldDirty: true });
    const o = lista.find((x) => x.id === id);
    if (o) setValue('convenio.nome', o.nome, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <SecaoFormulario titulo={p.secoes.convenio} colunas={3}>
      <Controller
        control={control}
        name="convenio.tipo"
        render={({ field }) => (
          <RadioGroup
            legenda={c.tipoConvenio}
            nome="convenio.tipo"
            obrigatorio
            horizontal
            valor={field.value}
            aoMudar={field.onChange}
            aoSair={field.onBlur}
            opcoes={[
              { valor: 'particular', rotulo: c.particular },
              { valor: 'convenio', rotulo: c.convenio },
            ]}
            className="sm:col-span-full"
          />
        )}
      />
      {tipo === 'convenio' && (
        <>
          {aRevisar && (
            <div className="space-y-2 sm:col-span-full">
              <AvisoConvenio>
                <strong className="font-semibold">{tcv.aRevisar}.</strong>{' '}
                {tcv.aRevisarDica(anterior?.nome ?? nome ?? '')}
              </AvisoConvenio>
              {sugestao && (
                <Button variante="contorno" tamanho="sm" onClick={() => escolher(sugestao.id)}>
                  {tcv.usarSugestao(sugestao.nome)}
                </Button>
              )}
            </div>
          )}
          <Campo
            rotulo={tcv.operadora}
            nome="convenio.operadoraId"
            erro={erroDe('convenio.operadoraId')}
          >
            <Select
              value={operadoraId ?? ''}
              onChange={(e) => escolher(e.target.value)}
              opcoes={opcoesOperadora}
              vazia={tcv.operadoraNaoCadastrada}
            />
          </Campo>
          {operadoraId ? (
            <Campo rotulo={tcv.plano} nome="convenio.planoId" erro={erroDe('convenio.planoId')}>
              <Select
                {...register('convenio.planoId')}
                opcoes={opcoesPlano}
                vazia={tcv.semPlano}
                value={planoId ?? ''}
              />
            </Campo>
          ) : (
            <Campo
              rotulo={tcv.nomeConvenioLivre}
              nome="convenio.nome"
              obrigatorio
              erro={erroDe('convenio.nome')}
            >
              <Input {...register('convenio.nome')} autoComplete="off" maxLength={80} />
            </Campo>
          )}
          <Campo
            rotulo={c.carteirinha}
            nome="convenio.carteirinha"
            obrigatorio
            erro={erroDe('convenio.carteirinha')}
          >
            <Input {...register('convenio.carteirinha')} autoComplete="off" maxLength={30} />
          </Campo>
          <Campo
            rotulo={c.validade}
            nome="convenio.validade"
            erro={erroDe('convenio.validade')}
            dica={vencido ? <span className="text-warning">{p.convenioVencido}</span> : undefined}
          >
            <ControleData control={control} name="convenio.validade" />
          </Campo>
        </>
      )}
    </SecaoFormulario>
  );
}
