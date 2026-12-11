/**
 * Fase 40 (BL-17.3) — Os campos de data e hora ligados ao react-hook-form (no lugar de
 * `<Input type="date" {...register('x')} />`). O texto incompleto vai para o formulário, para a
 * validação apontar o erro no campo.
 */
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { EntradaData, EntradaDataHora, EntradaHora } from './CampoTemporal';

interface Props<T extends FieldValues, N extends FieldPath<T>, C, X extends FieldValues> {
  control: Control<T, C, X>;
  name: N;
  min?: string;
  max?: string;
  disabled?: boolean;
}

function useCampo<T extends FieldValues, N extends FieldPath<T>, C, X extends FieldValues>(
  p: Props<T, N, C, X>,
) {
  const { field } = useController<T, N, X>({ control: p.control, name: p.name });
  return {
    name: field.name,
    valor: (field.value as string | undefined) ?? '',
    aoMudar: field.onChange as (v: string) => void,
    aoSair: field.onBlur,
    ref: field.ref,
    parcial: true,
    disabled: p.disabled,
  };
}

export function ControleData<
  T extends FieldValues,
  N extends FieldPath<T>,
  C,
  X extends FieldValues,
>(p: Props<T, N, C, X>) {
  return <EntradaData {...useCampo(p)} min={p.min} max={p.max} />;
}

export function ControleHora<
  T extends FieldValues,
  N extends FieldPath<T>,
  C,
  X extends FieldValues,
>(p: Props<T, N, C, X>) {
  return <EntradaHora {...useCampo(p)} />;
}

export function ControleDataHora<
  T extends FieldValues,
  N extends FieldPath<T>,
  C,
  X extends FieldValues,
>(p: Props<T, N, C, X>) {
  return <EntradaDataHora {...useCampo(p)} min={p.min} max={p.max} />;
}
