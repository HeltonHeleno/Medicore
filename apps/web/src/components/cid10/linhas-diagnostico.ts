import { tcid } from '@medicore/dominio/i18n/pt-BR/cid10';
import type { Diagnostico } from '@medicore/dominio/types';
import { rotuloCid } from '@medicore/dominio/utils/cid10';

/** Fase 35 (BL-23.3): as linhas do CID para a `DescricaoLista` dos detalhes. */
export function linhasDiagnostico(d?: Diagnostico) {
  if (!d) return [];
  return [
    { termo: tcid.campos.principal, descricao: rotuloCid(d.principal), largo: true },
    ...(d.secundarios.length
      ? [
          {
            termo: tcid.campos.secundarios,
            descricao: d.secundarios.map(rotuloCid).join('; '),
            largo: true,
          },
        ]
      : []),
  ];
}
