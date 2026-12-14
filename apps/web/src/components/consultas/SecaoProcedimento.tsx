/**
 * Fase 45 (BL-14.2–14.4, D48) — No agendamento: o procedimento TUSS (vazio: o padrão do tipo ou o
 * de antes), o aviso da carteirinha vencida antes do dia e, quando o plano do paciente exige
 * autorização para o procedimento, o número (sem ele, a consulta fica "aguardando autorização").
 */
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type { Consulta, Paciente, TipoConsulta } from '@medicore/dominio/types';
import {
  autorizacaoExigida,
  carteirinhaVencida,
  planoDoConvenio,
  procedimentoDoAgendamento,
} from '@medicore/dominio/utils/convenios';
import { dataValida, formatarData } from '@medicore/dominio/utils/datas';
import type { UseFormRegister } from 'react-hook-form';
import { useOperadoras, usePadroes } from '../../hooks/useConvenios';
import { AvisoConvenio } from '../convenios/AvisoConvenio';
import { DescricaoTuss } from '../convenios/DescricaoTuss';
import { Campo } from '../ui/form/Campo';
import { Input } from '../ui/form/Input';
import { SecaoFormulario } from '../ui/form/SecaoFormulario';
import type { ValoresConsulta } from './valoresConsulta';

const limpo = (codigo: string) => codigo.replace(/[\s.-]/g, '');

export function SecaoProcedimento({
  register,
  erroDe,
  paciente,
  consulta,
  tipo,
  data,
  codigo,
}: {
  register: UseFormRegister<ValoresConsulta>;
  erroDe: (campo: keyof ValoresConsulta) => string | undefined;
  paciente: Paciente | null | undefined;
  consulta?: Consulta;
  tipo: TipoConsulta;
  data: string;
  codigo: string;
}) {
  const operadoras = useOperadoras();
  const padroes = usePadroes();
  const convenio = paciente?.convenio;
  const escolhido = limpo(codigo ?? '');
  const efetivo =
    escolhido ||
    consulta?.procedimento?.codigo ||
    (padroes.data ? procedimentoDoAgendamento(padroes.data, tipo, undefined) : undefined);
  const exigida = autorizacaoExigida(operadoras.data ?? [], convenio, efetivo);
  const plano = exigida ? planoDoConvenio(operadoras.data ?? [], convenio) : undefined;
  const vencida =
    convenio?.tipo === 'convenio' && dataValida(data) && carteirinhaVencida(convenio, data);

  return (
    <SecaoFormulario titulo={tcv.secaoConsulta} colunas={2}>
      <Campo
        rotulo={tcv.procedimento}
        nome="procedimentoCodigo"
        erro={erroDe('procedimentoCodigo')}
        dica={
          escolhido ? (
            <DescricaoTuss codigo={escolhido} />
          ) : efetivo ? (
            <>
              {tcv.vemPadrao(efetivo)} <DescricaoTuss codigo={efetivo} />
            </>
          ) : (
            tcv.procedimentoDica
          )
        }
      >
        <Input
          {...register('procedimentoCodigo')}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder={efetivo}
          className="font-mono tabular-nums"
        />
      </Campo>
      {exigida && (
        <Campo
          rotulo={tcv.numeroAutorizacao}
          nome="numeroAutorizacao"
          erro={erroDe('numeroAutorizacao')}
          dica={tcv.numeroAutorizacaoDica}
        >
          <Input {...register('numeroAutorizacao')} autoComplete="off" maxLength={40} />
        </Campo>
      )}
      {(vencida || exigida) && (
        <div role="status" className="space-y-2 sm:col-span-2">
          {vencida && convenio?.tipo === 'convenio' && convenio.validade && (
            <AvisoConvenio>{tcv.carteirinhaVencida(formatarData(convenio.validade))}</AvisoConvenio>
          )}
          {exigida && plano && (
            <AvisoConvenio>
              {tcv.requerAutorizacao(plano.operadora.nome, plano.plano?.nome ?? '')}
            </AvisoConvenio>
          )}
        </div>
      )}
    </SecaoFormulario>
  );
}
