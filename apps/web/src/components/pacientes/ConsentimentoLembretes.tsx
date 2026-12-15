/**
 * Fase 46 (BL-15.1, R-LB1) — Os canais em que o paciente aceita receber lembretes de consulta, com
 * o registro de quando e quem marcou. Nenhum marcado: não recebe.
 */
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import {
  CANAIS_LEMBRETE,
  type CanalLembrete,
  type ConsentimentoContato,
} from '@medicore/dominio/types';
import { textoConsentimento } from '@medicore/dominio/utils/lembretes';
import { useId } from 'react';
import { Checkbox } from '../ui/form/Checkbox';
import { idDoCampo } from '../ui/form/estilos';

export function ConsentimentoLembretes({
  valor,
  aoMudar,
  erro,
  registro,
}: {
  valor: CanalLembrete[];
  aoMudar: (canais: CanalLembrete[]) => void;
  erro?: string;
  registro?: ConsentimentoContato;
}) {
  const idDica = useId();
  const idErro = idDoCampo('contatoLembretes');
  return (
    <fieldset
      id={idErro}
      tabIndex={-1}
      className="flex flex-col gap-2 outline-none sm:col-span-full"
      aria-describedby={`${idDica}${erro ? ` ${idErro}-erro` : ''}`}
      aria-invalid={erro ? true : undefined}
    >
      <legend className="mb-1 text-[13.5px] font-medium text-text">{tlb.consentimento}</legend>
      <div className="flex flex-wrap gap-5">
        {CANAIS_LEMBRETE.map((canal) => (
          <Checkbox
            key={canal}
            name={`lembrete-${canal}`}
            rotulo={tlb.aceitaPor(tlb.canais[canal])}
            checked={valor.includes(canal)}
            onChange={(e) =>
              aoMudar(
                e.target.checked
                  ? CANAIS_LEMBRETE.filter((c) => c === canal || valor.includes(c))
                  : valor.filter((c) => c !== canal),
              )
            }
          />
        ))}
      </div>
      <p id={idDica} className="text-[12.5px] text-text-muted">
        {tlb.consentimentoDica} {registro && textoConsentimento(registro)}
      </p>
      {erro && (
        <p id={`${idErro}-erro`} className="text-[12.5px] font-medium text-danger">
          {erro}
        </p>
      )}
    </fieldset>
  );
}
