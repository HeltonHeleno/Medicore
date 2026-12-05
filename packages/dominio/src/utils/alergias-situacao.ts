/**
 * Fase 33 (BL-18) — A situação das alergias do paciente (R-AL2, R-F15), sem o catálogo: as
 * listas e os resumos usam só isto, que fica no pacote inicial.
 */
import type { AlergiaPaciente, Paciente } from '../types/paciente';

type ComAlergias = Pick<
  Paciente,
  'alergias' | 'alergiasLista' | 'semAlergiasConhecidas' | 'alergiasRevisadas'
>;

export const alergiasAtivas = (p: ComAlergias): AlergiaPaciente[] =>
  (p.alergiasLista ?? []).filter((a) => a.situacao === 'ativa');

/** O texto antigo que ainda pede revisão (BL-18.4), ou `undefined`. */
export const textoARevisar = (p: ComAlergias): string | undefined =>
  p.alergias?.trim() && !p.alergiasRevisadas ? p.alergias.trim() : undefined;

export interface SituacaoAlergias {
  ativas: AlergiaPaciente[];
  textoARevisar?: string;
  /** R-AL2: registrado e sem nenhuma alergia ativa. */
  semAlergiasConhecidas: boolean;
  /** R-F15: nada registrado — diferente de "sem alergias conhecidas". */
  naoInformadas: boolean;
  temAlergia: boolean;
  anafilaxia: boolean;
}

export function situacaoAlergias(p: ComAlergias): SituacaoAlergias {
  const ativas = alergiasAtivas(p);
  const texto = textoARevisar(p);
  const temAlergia = ativas.length > 0 || Boolean(texto);
  const sem = !temAlergia && Boolean(p.semAlergiasConhecidas);
  return {
    ativas,
    ...(texto ? { textoARevisar: texto } : {}),
    semAlergiasConhecidas: sem,
    naoInformadas: !temAlergia && !sem,
    temAlergia,
    anafilaxia: ativas.some((a) => a.gravidade === 'anafilaxia'),
  };
}

/**
 * As alergias em uma linha, para os resumos das telas operacionais: as ativas (nome da
 * substância) e o texto antigo ainda não revisado. `undefined` quando não há nenhuma.
 */
export function textoAlergias(p: ComAlergias): string | undefined {
  const s = situacaoAlergias(p);
  const partes = [
    ...s.ativas.map((a) => a.substancia.nome),
    ...(s.textoARevisar ? [s.textoARevisar] : []),
  ];
  return partes.length ? partes.join('; ') : undefined;
}

/**
 * Os campos de alergia dos registros detalhados (consulta, atendimento, internação): o resumo
 * em texto e, quando registrado, "sem alergias conhecidas" (R-AL2 ≠ R-F15).
 */
export function alergiasDoPaciente(p: ComAlergias | undefined): {
  pacienteAlergias?: string;
  pacienteSemAlergias?: boolean;
} {
  if (!p) return {};
  const texto = textoAlergias(p);
  if (texto) return { pacienteAlergias: texto };
  return situacaoAlergias(p).semAlergiasConhecidas ? { pacienteSemAlergias: true } : {};
}
