import { MAXIMO_SECUNDARIOS } from '@medicore/dominio/schemas/cid10';

/** Os erros do react-hook-form em `diagnostico` no formato do campo (`diagnostico.principal`…). */
export function errosDoDiagnostico(erros?: {
  principal?: { message?: string };
  secundarios?: { message?: string } & Record<number, { message?: string } | undefined>;
}): Record<string, string | undefined> {
  const r: Record<string, string | undefined> = {
    'diagnostico.principal': erros?.principal?.message,
    'diagnostico.secundarios': erros?.secundarios?.message,
  };
  for (let i = 0; i < MAXIMO_SECUNDARIOS; i++)
    r[`diagnostico.secundarios.${i}`] = erros?.secundarios?.[i]?.message;
  return r;
}
