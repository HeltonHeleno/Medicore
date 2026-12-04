/**
 * Fase 25 — Textos derivados dos cadastros, iguais no navegador e na API (listas, atividades,
 * pendências).
 */
import { t } from '../i18n/pt-BR';
import type { Disponibilidade, Medico, Paciente } from '../types';
import { diasDeAtendimento } from './agenda';

/** R-P6: nome social, quando houver, é o nome exibido. */
export const nomeExibicaoPaciente = (p: Pick<Paciente, 'nome' | 'nomeSocial'>) =>
  p.nomeSocial || p.nome;

export const nomeExibicaoMedico = (m: Pick<Medico, 'tratamento' | 'nome'>) =>
  `${m.tratamento} ${m.nome}`;

/**
 * "Seg a Sex · 08:00–17:00" (do começo da primeira janela ao fim da última, igual em todos os
 * dias) ou "Ter, Qua, Qui · horário varia por dia" (Fase 31: cada dia pode ter as suas janelas).
 */
export function resumirDisponibilidade(d: Disponibilidade): string {
  const dias = diasDeAtendimento(d);
  const nomes = t.diasSemanaCurto;
  const consecutivos =
    dias.length >= 3 && dias.every((dia, i) => i === 0 || dia === dias[i - 1]! + 1);
  const texto = consecutivos
    ? t.diasAte(nomes[dias[0]!], nomes[dias[dias.length - 1]!])
    : dias.map((dia) => nomes[dia]).join(', ');
  const faixas = new Set(
    dias.map((dia) => {
      const j = d.semana[dia]!;
      return `${j[0]!.inicio}–${j[j.length - 1]!.fim}`;
    }),
  );
  if (faixas.size === 0) return t.naoAtende;
  return `${texto} · ${faixas.size === 1 ? [...faixas][0] : t.horarioVariaPorDia}`;
}
