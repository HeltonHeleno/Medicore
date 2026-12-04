import { t } from '@medicore/dominio/i18n/pt-BR';
import { resumirDisponibilidade } from '../../services/medicos';
import type { Disponibilidade } from '@medicore/dominio/types';
import { horariosPorDiaDaSemana } from '@medicore/dominio/utils/agenda';
import { minutosDaHora } from '@medicore/dominio/utils/datas';
import type { ValoresMedico } from './valoresMedico';

const m = t.medicos;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Disponibilidade válida a partir dos valores do formulário, ou `null` se ainda não dá para
 * calcular (nenhum dia, hora incompleta ou janela com o fim antes do início).
 */
export function disponibilidadeDosValores(
  v: ValoresMedico['disponibilidade'],
): Disponibilidade | null {
  const janelas = v.semana.flat();
  if (janelas.length === 0) return null;
  const valida = (j: { inicio: string; fim: string }) =>
    HORA.test(j.inicio) && HORA.test(j.fim) && minutosDaHora(j.fim) > minutosDaHora(j.inicio);
  if (!janelas.every(valida)) return null;
  return {
    semana: v.semana.map((js) =>
      [...js].sort((a, b) => minutosDaHora(a.inicio) - minutosDaHora(b.inicio)),
    ),
    duracaoPadraoMin: v.duracaoPadraoMin as Disponibilidade['duracaoPadraoMin'],
  };
}

/** "Seg a Sex · 08:00–17:00 · 70 horários de 30 min por semana" (A19 sem consultas). */
export function textoPrevia(d: Disponibilidade): string {
  const total = horariosPorDiaDaSemana(d).reduce((a, b) => a + b, 0);
  return [resumirDisponibilidade(d), m.previa.horarios(total, d.duracaoPadraoMin)].join(' · ');
}
