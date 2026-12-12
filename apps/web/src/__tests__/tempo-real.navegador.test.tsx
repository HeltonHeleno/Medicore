/** Fase 42 (BL-06) — No modo navegador não há canal: o estado é "local" e a faixa não aparece. */
import { render, screen } from '@testing-library/react';
import { FaixaTempoReal } from '../components/layout/FaixaTempoReal';
import { assinarEstadoTempoReal, estadoTempoReal } from '../services/tempo-real';

it('estado "local", sem faixa', () => {
  expect(estadoTempoReal()).toBe('local');
  assinarEstadoTempoReal(() => {})();
  render(<FaixaTempoReal />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
