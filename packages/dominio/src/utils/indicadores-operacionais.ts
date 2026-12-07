/**
 * Indicadores de leitos e da emergência (A13, A14) — funções puras, usadas pelo Painel (navegador e
 * API) e pelos relatórios (Fase 36, R-RL1: um número só para a mesma pergunta). Até a Fase 35 elas
 * ficavam copiadas em `apps/web/src/services` e `apps/api/src/servicos/operacoes`.
 */
import { JANELA_ESPERA_MEDIA_H } from '../config/limites';
import { SETORES_PADRAO } from '../config/setores';
import type {
  Atendimento,
  CorRisco,
  Internacao,
  Leito,
  Setor,
  SetorInternacaoId,
  SolicitacaoLeito,
} from '../types';
import { CORES_RISCO } from '../types/emergencia';
import { dataDoInstante, somarDias } from './datas';
import { leitoAtivo, setoresAtivos } from './estrutura';
import { minutosDesde, permanencia } from './tempos';

// ───────────────────────── leitos (A13) ─────────────────────────

export interface OcupacaoSetor {
  setorId: SetorInternacaoId;
  nome: string;
  total: number;
  operacionais: number;
  ocupados: number;
  livres: number;
  higienizacao: number;
  reservados: number;
  bloqueados: number;
  /** Ocupados ÷ operacionais, arredondado (0–100). */
  percentual: number;
}

export interface IndicadoresLeitos {
  setores: OcupacaoSetor[];
  total: number;
  operacionais: number;
  ocupados: number;
  /** KPI "Leitos disponíveis": leitos livres dos setores de internação. */
  disponiveis: number;
  higienizacao: number;
  reservados: number;
  bloqueados: number;
  percentual: number;
  /** "UTI tendendo a X%" */
  previsaoUti: number;
  altasPrevistasHoje: number;
  /** Dias, internações encerradas nos últimos 30 dias (null sem base). */
  permanenciaMedia: number | null;
  /** M24: altas previstas para hoje e amanhã + leitos em higienização. */
  liberacoesPrevistas24h: number;
  /** Altas nos últimos 30 dias ÷ leitos operacionais. */
  giroLeito: number;
}

/** `a ÷ b` em porcentagem inteira (0 sem base). */
export const percentual = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const pct = percentual;

/**
 * R-RL1 (Fase 36): permanência média, em dias com uma casa, das internações encerradas (a mesma
 * conta do Painel e do relatório de leitos). `null` sem base de cálculo.
 */
export function permanenciaMedia(encerradas: readonly Internacao[]): number | null {
  if (encerradas.length === 0) return null;
  const soma = encerradas.reduce((s, i) => s + permanencia(i.inicio, i.alta!.em), 0);
  return Math.round((soma / encerradas.length) * 10) / 10;
}

/** R-RL1: giro de leito — altas ÷ leitos operacionais, com duas casas. */
export const giroLeito = (altas: number, operacionais: number) =>
  operacionais > 0 ? Math.round((altas / operacionais) * 100) / 100 : 0;

export function calcularIndicadoresLeitos(
  d: {
    leitos: readonly Leito[];
    internacoes: readonly Internacao[];
    solicitacoes: readonly SolicitacaoLeito[];
    /** Fase 34: os setores cadastrados (sem eles, os de partida). */
    setores?: readonly Setor[];
  },
  momento: Date,
): IndicadoresLeitos {
  const hoje = dataDoInstante(momento);
  // Fase 34 (R-ES2): só os setores de internação em uso e só os leitos ativos.
  const setores: OcupacaoSetor[] = setoresAtivos(d.setores ?? SETORES_PADRAO, 'internacao').map(
    ({ id, nome }) => {
      const doSetor = d.leitos.filter((l) => l.setorId === id && leitoAtivo(l));
      const conta = (s: Leito['status']) => doSetor.filter((l) => l.status === s).length;
      const bloqueados = conta('bloqueado');
      const operacionais = doSetor.length - bloqueados;
      const ocupados = conta('ocupado');
      return {
        setorId: id,
        nome,
        total: doSetor.length,
        operacionais,
        ocupados,
        livres: conta('livre'),
        higienizacao: conta('higienizacao'),
        reservados: conta('reservado'),
        bloqueados,
        percentual: pct(ocupados, operacionais),
      };
    },
  );
  const soma = (k: keyof OcupacaoSetor) => setores.reduce((s, x) => s + (x[k] as number), 0);
  const uti = setores.find((s) => s.setorId === 'uti');
  const pendentesUti = d.solicitacoes.filter(
    (s) => s.status === 'pendente' && s.setorDesejado === 'uti',
  ).length;
  const ativas = d.internacoes.filter((i) => i.status === 'ativa' && !i.arquivado);
  const limite30 = momento.getTime() - 30 * 86_400_000;
  const encerradas30 = d.internacoes.filter(
    (i) => i.status === 'encerrada' && i.alta && new Date(i.alta.em).getTime() >= limite30,
  );
  const amanha = somarDias(hoje, 1);
  const operacionais = soma('operacionais');
  return {
    setores,
    total: soma('total'),
    operacionais,
    ocupados: soma('ocupados'),
    disponiveis: soma('livres'),
    higienizacao: soma('higienizacao'),
    reservados: soma('reservados'),
    bloqueados: soma('bloqueados'),
    percentual: pct(soma('ocupados'), operacionais),
    previsaoUti: uti ? pct(uti.ocupados + uti.reservados + pendentesUti, uti.operacionais) : 0,
    altasPrevistasHoje: ativas.filter((i) => i.previsaoAlta === hoje).length,
    permanenciaMedia: permanenciaMedia(encerradas30),
    liberacoesPrevistas24h:
      ativas.filter((i) => i.previsaoAlta === hoje || i.previsaoAlta === amanha).length +
      soma('higienizacao'),
    giroLeito: giroLeito(encerradas30.length, operacionais),
  };
}

// ───────────────────────── emergência (A13, E8) ─────────────────────────

export interface IndicadoresEmergencia {
  abertos: number;
  /** Vermelho e laranja entre os abertos. */
  altaPrioridade: number;
  porCor: Record<CorRisco, { aguardando: number; acimaDoPrazo: number }>;
  acimaDoPrazo: number;
  /** Minutos da chegada ao chamado, por cor, nas últimas 24 h. */
  esperaMediaPorCor: Partial<Record<CorRisco, number>>;
  atendimentosHoje: number;
}

/** Momento do (primeiro) chamado do atendimento. */
export const momentoDoChamado = (a: Atendimento) => a.eventos.find((e) => e.tipo === 'chamado')?.em;

/**
 * R-RL1 (Fase 36): minutos da chegada ao chamado, em média por cor, dos atendimentos chamados entre
 * `desde` e `ate` (milissegundos) — a mesma conta do Painel (últimas 24 h) e do relatório.
 */
export function esperaMediaPorCor(
  atendimentos: readonly Atendimento[],
  desde: number,
  ate: number,
): Partial<Record<CorRisco, number>> {
  const esperas = new Map<CorRisco, number[]>();
  for (const a of atendimentos) {
    const em = momentoDoChamado(a);
    if (!em || !a.risco) continue;
    const t = new Date(em).getTime();
    if (t < desde || t > ate) continue;
    const lista = esperas.get(a.risco) ?? [];
    lista.push(minutosDesde(a.chegadaEm, em));
    esperas.set(a.risco, lista);
  }
  return Object.fromEntries(
    [...esperas].map(([cor, lista]) => [
      cor,
      Math.round(lista.reduce((s, x) => s + x, 0) / lista.length),
    ]),
  );
}

export function calcularIndicadoresEmergencia(
  atendimentos: readonly Atendimento[],
  momento: Date,
): IndicadoresEmergencia {
  const hoje = dataDoInstante(momento);
  const abertos = atendimentos.filter((a) => a.status !== 'encerrado');
  const porCor = Object.fromEntries(
    CORES_RISCO.map((c) => [c, { aguardando: 0, acimaDoPrazo: 0 }]),
  ) as IndicadoresEmergencia['porCor'];
  let acima = 0;
  for (const a of abertos) {
    if (a.status !== 'aguardando_atendimento' || !a.risco) continue;
    porCor[a.risco].aguardando++;
    if (a.prazo && momento.getTime() > new Date(a.prazo).getTime()) {
      porCor[a.risco].acimaDoPrazo++;
      acima++;
    }
  }
  return {
    abertos: abertos.length,
    altaPrioridade: abertos.filter((a) => a.risco === 'vermelho' || a.risco === 'laranja').length,
    porCor,
    acimaDoPrazo: acima,
    esperaMediaPorCor: esperaMediaPorCor(
      atendimentos,
      momento.getTime() - JANELA_ESPERA_MEDIA_H * 3_600_000,
      Number.POSITIVE_INFINITY,
    ),
    atendimentosHoje: atendimentos.filter((a) => dataDoInstante(a.chegadaEm) === hoje).length,
  };
}
