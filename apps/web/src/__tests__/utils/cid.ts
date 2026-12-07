import { within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** Fase 35: escolhe o CID principal (ou o campo pedido) pela busca do combobox. */
export async function escolherCid(
  user: UserEvent,
  container: HTMLElement,
  codigo: string,
  campo: RegExp = /^CID principal/,
) {
  const caixa = within(container).getByRole('combobox', { name: campo });
  await user.clear(caixa);
  await user.type(caixa, codigo);
  await user.click(
    await within(container).findByRole('option', {
      name: new RegExp(`^${codigo.replace('.', '\\.')} `),
    }),
  );
}
