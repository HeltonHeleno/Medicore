/** Fase 36 — Valores dos filtros na URL e os atalhos de período. */
import { trl } from '@medicore/dominio/i18n/pt-BR/relatorios';
import { somarDias } from '@medicore/dominio/utils/datas';

const fl = trl.filtros;

export type ValoresFiltro = {
  de: string;
  ate: string;
  setorId: string;
  cor: string;
  medicamentoId: string;
  lista: string;
  medicoId: string;
  departamentoId: string;
};

export const FILTROS_VAZIOS: ValoresFiltro = {
  de: '',
  ate: '',
  setorId: '',
  cor: '',
  medicamentoId: '',
  lista: '',
  medicoId: '',
  departamentoId: '',
};

export const LISTAS = ['A1', 'A2', 'A3', 'B1', 'B2', 'C1', 'C5'] as const;

/** Os atalhos de período (todos terminam hoje, menos o mês passado). */
export function atalhosDePeriodo(hoje: string) {
  const inicioMes = `${hoje.slice(0, 8)}01`;
  const fimMesPassado = somarDias(inicioMes, -1);
  return [
    { rotulo: fl.ultimos(7), de: somarDias(hoje, -6), ate: hoje },
    { rotulo: fl.ultimos(30), de: somarDias(hoje, -29), ate: hoje },
    { rotulo: fl.esteMes, de: inicioMes, ate: hoje },
    { rotulo: fl.mesPassado, de: `${fimMesPassado.slice(0, 8)}01`, ate: fimMesPassado },
    { rotulo: fl.ultimos12, de: somarDias(hoje, -364), ate: hoje },
  ];
}
