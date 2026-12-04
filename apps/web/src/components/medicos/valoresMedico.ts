import type { JanelaAtendimento, Medico, Tratamento } from '@medicore/dominio/types';

/** Forma dos valores no formulário de médico (tudo controlado). */
export interface ValoresMedico {
  tratamento: Tratamento | '';
  nome: string;
  crm: { numero: string; uf: string };
  telefone: string;
  email: string;
  departamentoId: string;
  disponibilidade: {
    /** Fase 31 (D36): domingo (0) a sábado (6), cada dia com 0 a 3 janelas. */
    semana: JanelaAtendimento[][];
    duracaoPadraoMin: number;
  };
}

const MANHA_E_TARDE: JanelaAtendimento[] = [
  { inicio: '08:00', fim: '12:00' },
  { inicio: '13:00', fim: '17:00' },
];

/** Valores iniciais: os do médico em edição ou um padrão (Seg–Sex, 08–12 e 13–17, 30 min). */
export function valoresDoMedico(m?: Medico): ValoresMedico {
  return {
    tratamento: m?.tratamento ?? '',
    nome: m?.nome ?? '',
    crm: { numero: m?.crm.numero ?? '', uf: m?.crm.uf ?? '' },
    telefone: m?.telefone ?? '',
    email: m?.email ?? '',
    departamentoId: m?.departamentoId ?? '',
    disponibilidade: m
      ? {
          semana: m.disponibilidade.semana.map((janelas) => janelas.map((j) => ({ ...j }))),
          duracaoPadraoMin: m.disponibilidade.duracaoPadraoMin,
        }
      : {
          semana: Array.from({ length: 7 }, (_, dia) =>
            dia >= 1 && dia <= 5 ? MANHA_E_TARDE.map((j) => ({ ...j })) : [],
          ),
          duracaoPadraoMin: 30,
        },
  };
}
