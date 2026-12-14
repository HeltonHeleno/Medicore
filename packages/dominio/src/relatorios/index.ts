/**
 * Fase 36 (BL-40, D41, R-RL1–R-RL3) — Gera qualquer relatório a partir dos dados lidos. É a mesma
 * função no navegador (repositório local) e na API (banco), como as regras dos módulos.
 */
import { DEPARTAMENTOS, nomeDepartamento } from '../config/departamentos';
import { SETORES_PADRAO } from '../config/setores';
import { ErroValidacao } from '../erros';
import { trl } from '../i18n/pt-BR/relatorios';
import type {
  Atendimento,
  Consulta,
  Lembrete,
  Dispensacao,
  FiltrosRelatorio,
  Internacao,
  Leito,
  Lote,
  Medicamento,
  Medico,
  Movimentacao,
  Relatorio,
  Setor,
  SolicitacaoLeito,
  TipoRelatorio,
} from '../types';
import { TIPOS_RELATORIO } from '../types/relatorio';
import type { TabelaCid } from '../utils/cid10';
import { tabelaCid } from '../utils/cid10-registro';
import { dataDoInstante, formatarData } from '../utils/datas';
import { relatorioAgenda } from './agenda';
import { filtrosDoTipo, resolverPeriodo, type Periodo } from './comum';
import { relatorioDiagnosticos } from './diagnosticos';
import { relatorioEmergencia } from './emergencia';
import { nomeDoMedicamento, relatorioFarmacia } from './farmacia';
import { relatorioLeitos } from './leitos';

/** Tudo o que algum relatório lê. Cada tipo usa só as suas coleções (`COLECOES_DO_TIPO`). */
export interface DadosRelatorio {
  setores: readonly Setor[];
  leitos: readonly Leito[];
  internacoes: readonly Internacao[];
  solicitacoes: readonly SolicitacaoLeito[];
  atendimentos: readonly Atendimento[];
  medicamentos: readonly Medicamento[];
  lotes: readonly Lote[];
  /** As movimentações desde o início do período (as de depois contam no saldo dos controlados). */
  movimentacoes: readonly Movimentacao[];
  dispensacoes: readonly Dispensacao[];
  medicos: readonly Medico[];
  /** Só as do período. */
  consultas: readonly Consulta[];
  /** Fase 46 (46.4.1): os lembretes das consultas do período (faltas com e sem lembrete). */
  lembretes: readonly Pick<Lembrete, 'consultaId' | 'situacao'>[];
}

export type ColecaoRelatorio = keyof DadosRelatorio;

export const COLECOES_DO_TIPO: Record<TipoRelatorio, readonly ColecaoRelatorio[]> = {
  leitos: ['setores', 'leitos', 'internacoes', 'solicitacoes'],
  emergencia: ['atendimentos'],
  farmacia: [
    'setores',
    'leitos',
    'internacoes',
    'medicamentos',
    'lotes',
    'movimentacoes',
    'dispensacoes',
  ],
  agenda: ['medicos', 'consultas', 'lembretes'],
  diagnosticos: ['setores', 'leitos', 'internacoes', 'atendimentos'],
};

export const DADOS_VAZIOS: DadosRelatorio = {
  setores: [],
  leitos: [],
  internacoes: [],
  solicitacoes: [],
  atendimentos: [],
  medicamentos: [],
  lotes: [],
  movimentacoes: [],
  dispensacoes: [],
  medicos: [],
  consultas: [],
  lembretes: [],
};

export interface OpcoesRelatorio {
  /** Só o de diagnósticos usa a tabela CID-10 (Fase 35). */
  tabelaCid?: TabelaCid;
}

/** Os filtros, com nomes, para o cabeçalho da tela e dos arquivos. Item que sumiu: E-01. */
function descreverFiltros(
  f: FiltrosRelatorio,
  d: DadosRelatorio,
): { rotulo: string; valor: string }[] {
  const r: { rotulo: string; valor: string }[] = [];
  const falta = (campo: string) => new ErroValidacao({ [campo]: trl.erros.filtroNaoEncontrado });
  const fl = trl.filtros;
  if (f.setorId) {
    const s = (d.setores.length > 0 ? d.setores : SETORES_PADRAO).find((x) => x.id === f.setorId);
    if (!s) throw falta('setorId');
    r.push({ rotulo: fl.setor, valor: s.nome });
  }
  if (f.cor) r.push({ rotulo: fl.cor, valor: trl.emergencia.cores[f.cor] });
  if (f.medicamentoId) {
    const m = d.medicamentos.find((x) => x.id === f.medicamentoId);
    if (!m) throw falta('medicamentoId');
    r.push({ rotulo: fl.medicamento, valor: nomeDoMedicamento(m) });
  }
  if (f.lista) {
    r.push({
      rotulo: fl.lista,
      valor: f.lista === 'controlados' ? fl.controlados : fl.listaN(f.lista),
    });
  }
  if (f.medicoId) {
    const m = d.medicos.find((x) => x.id === f.medicoId);
    if (!m) throw falta('medicoId');
    r.push({ rotulo: fl.medico, valor: m.nome });
  }
  if (f.departamentoId) {
    if (!DEPARTAMENTOS.some((x) => x.id === f.departamentoId)) throw falta('departamentoId');
    r.push({ rotulo: fl.departamento, valor: nomeDepartamento(f.departamentoId) });
  }
  return r;
}

/** O período resolvido (para os serviços lerem só o que precisam antes de gerar). */
export const periodoDoRelatorio = (f: FiltrosRelatorio, momento: Date): Periodo =>
  resolverPeriodo(f, dataDoInstante(momento));

export function gerarRelatorio(
  tipo: TipoRelatorio,
  filtrosBrutos: FiltrosRelatorio,
  dados: Partial<DadosRelatorio>,
  momento: Date,
  opcoes: OpcoesRelatorio = {},
): Relatorio {
  if (!TIPOS_RELATORIO.includes(tipo)) {
    throw new ErroValidacao({ tipo: trl.erros.tipoDesconhecido });
  }
  const d = { ...DADOS_VAZIOS, ...dados };
  const f = filtrosDoTipo(tipo, filtrosBrutos);
  const p = periodoDoRelatorio(f, momento);
  const filtros = descreverFiltros(f, d);
  const corpo = (() => {
    switch (tipo) {
      case 'leitos':
        return relatorioLeitos(d, p, f.setorId, momento);
      case 'emergencia':
        return relatorioEmergencia(d.atendimentos, p, f.cor, momento);
      case 'farmacia':
        return relatorioFarmacia(d, p, f.medicamentoId, f.lista);
      case 'agenda':
        return relatorioAgenda(
          d.consultas,
          d.medicos,
          p,
          f.medicoId,
          f.departamentoId,
          d.lembretes,
        );
      case 'diagnosticos':
        return relatorioDiagnosticos(d, opcoes.tabelaCid ?? tabelaCid(), p, f.setorId);
    }
  })();
  return {
    tipo,
    titulo: trl.tituloDo(trl.tipos[tipo].nome),
    de: p.de,
    ate: p.ate,
    filtros: [
      {
        rotulo: trl.filtros.periodo,
        valor: trl.filtros.intervalo(formatarData(p.de), formatarData(p.ate)),
      },
      ...filtros,
    ],
    geradoEm: momento.toISOString(),
    resumo: corpo.resumo,
    secoes: corpo.secoes,
  };
}

export { resolverPeriodo, FILTROS_DO_TIPO, MAXIMO_DIAS_RELATORIO, type Periodo } from './comum';
