/**
 * BL-40.4 — Relatório da agenda: consultas por médico e departamento, faltas e cancelamentos por
 * motivo. Os números de cada linha saem de `calcularIndicadores`, a mesma função do detalhe do
 * médico (R-RL1).
 */
import { nomeDepartamento } from '../config/departamentos';
import { trl } from '../i18n/pt-BR/relatorios';
import { tlb } from '../i18n/pt-BR/lembretes';
import type { Consulta, Lembrete, Medico, SecaoRelatorio, ValorCelula } from '../types';
import { lembreteChegou } from '../utils/lembretes';
import { normalizar } from '../utils/busca';
import { calcularIndicadores } from '../utils/indicadores';
import { col, noPeriodo, porcento, soma, type Periodo } from './comum';

const ta = trl.agenda;
const c = ta.colunas;
/** Motivos de cancelamento listados um a um; o resto vira "Outros motivos". */
export const MAXIMO_MOTIVOS = 15;

const numeros = (consultas: readonly Consulta[]): ValorCelula[] => {
  const ind = calcularIndicadores(consultas);
  const realizadas = consultas.filter((x) => x.status === 'concluida').length;
  const faltas = consultas.filter((x) => x.status === 'faltou').length;
  return [
    ind.consultas,
    realizadas,
    faltas,
    ind.taxaFaltas === null ? null : Math.round(ind.taxaFaltas * 1000) / 10,
    ind.cancelamentos,
  ];
};

function agrupar<K>(lista: readonly Consulta[], chave: (x: Consulta) => K): Map<K, Consulta[]> {
  const m = new Map<K, Consulta[]>();
  for (const x of lista) {
    const k = chave(x);
    const grupo = m.get(k) ?? [];
    grupo.push(x);
    m.set(k, grupo);
  }
  return m;
}

export function relatorioAgenda(
  consultas: readonly Consulta[],
  medicos: readonly Medico[],
  p: Periodo,
  medicoId: string | undefined,
  departamentoId: string | undefined,
  lembretes: readonly Pick<Lembrete, 'consultaId' | 'situacao'>[] = [],
) {
  const lista = consultas.filter(
    (x) =>
      noPeriodo(p, x.inicio) &&
      (!medicoId || x.medicoId === medicoId) &&
      (!departamentoId || x.departamentoId === departamentoId),
  );
  const nomes = new Map(medicos.map((m) => [m.id, m.nome]));
  const colunasNumeros = [
    col(c.consultas),
    col(c.realizadas),
    col(c.faltas),
    col(c.taxaFaltas, 'percentual'),
    col(c.cancelamentos),
  ];
  const geral = calcularIndicadores(lista);
  const total = (n: number): ValorCelula[] => [
    trl.tela.total,
    ...Array<null>(n).fill(null),
    geral.consultas,
    lista.filter((x) => x.status === 'concluida').length,
    lista.filter((x) => x.status === 'faltou').length,
    geral.taxaFaltas === null ? null : Math.round(geral.taxaFaltas * 1000) / 10,
    geral.cancelamentos,
  ];

  const linhasMedico = [...agrupar(lista, (x) => x.medicoId)]
    .map(([id, itens]) => [
      nomes.get(id) ?? id,
      nomeDepartamento(itens[0].departamentoId),
      ...numeros(itens),
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'pt-BR'));
  const porMedico: SecaoRelatorio = {
    id: 'por-medico',
    titulo: ta.porMedico,
    colunas: [col(c.medico, 'texto'), col(c.departamento, 'texto'), ...colunasNumeros],
    linhas: linhasMedico,
    ...(linhasMedico.length > 1 ? { total: total(1) } : {}),
    grafico: { rotulo: 0, valor: 2 },
  };

  const linhasDep = [...agrupar(lista, (x) => x.departamentoId)]
    .map(([id, itens]) => [nomeDepartamento(id), ...numeros(itens)])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'pt-BR'));
  const porDepartamento: SecaoRelatorio = {
    id: 'por-departamento',
    titulo: ta.porDepartamento,
    colunas: [col(c.departamento, 'texto'), ...colunasNumeros],
    linhas: linhasDep,
    ...(linhasDep.length > 1 ? { total: total(0) } : {}),
    grafico: { rotulo: 0, valor: 1 },
  };

  // Cancelamentos por motivo: o texto é livre (P11); junta os iguais sem acento e maiúsculas.
  const canceladas = lista.filter((x) => x.status === 'cancelada');
  const motivos = new Map<string, { texto: string; n: number }>();
  for (const x of canceladas) {
    const texto = x.motivoCancelamento?.trim() || ta.semMotivo;
    const k = normalizar(texto);
    const r = motivos.get(k) ?? { texto, n: 0 };
    r.n++;
    motivos.set(k, r);
  }
  const ordenados = [...motivos.values()].sort(
    (a, b) => b.n - a.n || a.texto.localeCompare(b.texto, 'pt-BR'),
  );
  const resto = ordenados.slice(MAXIMO_MOTIVOS);
  const linhasMotivo: ValorCelula[][] = [
    ...ordenados.slice(0, MAXIMO_MOTIVOS).map((m) => [m.texto, m.n]),
    ...(resto.length > 0
      ? [[ta.outrosMotivos(resto.length), resto.reduce((s, m) => s + m.n, 0)]]
      : []),
  ].map((l) => [...l, porcento(l[1] as number, canceladas.length)]);
  const porMotivo: SecaoRelatorio = {
    id: 'por-motivo',
    titulo: ta.porMotivo,
    colunas: [col(c.motivo, 'texto'), col(c.quantidade), col(c.percentual, 'percentual')],
    linhas: linhasMotivo,
    ...(linhasMotivo.length > 1 ? { total: [trl.tela.total, soma(linhasMotivo, 1), 100] } : {}),
    grafico: { rotulo: 0, valor: 1 },
  };

  return {
    resumo: [
      {
        rotulo: ta.consultas,
        valor: geral.consultas,
        tipo: 'inteiro' as const,
        ajuda: ta.consultasAjuda,
      },
      {
        rotulo: ta.realizadas,
        valor: lista.filter((x) => x.status === 'concluida').length,
        tipo: 'inteiro' as const,
      },
      {
        rotulo: ta.faltas,
        valor: lista.filter((x) => x.status === 'faltou').length,
        tipo: 'inteiro' as const,
      },
      {
        rotulo: ta.taxaFaltas,
        valor: geral.taxaFaltas === null ? null : Math.round(geral.taxaFaltas * 1000) / 10,
        tipo: 'percentual' as const,
        ajuda: ta.taxaFaltasAjuda,
      },
      { rotulo: ta.cancelamentos, valor: geral.cancelamentos, tipo: 'inteiro' as const },
    ],
    secoes: [porMedico, porDepartamento, porMotivo, faltasPorLembrete(lista, lembretes)],
  };
}

/**
 * Fase 46 (46.4.1): faltas com e sem lembrete entregue, entre as consultas que aconteceram ou
 * faltaram no período; e, à parte, as confirmadas pelo paciente.
 */
function faltasPorLembrete(
  lista: readonly Consulta[],
  lembretes: readonly Pick<Lembrete, 'consultaId' | 'situacao'>[],
): SecaoRelatorio {
  const r = tlb.relatorio;
  const comLembrete = new Set(
    lembretes.filter((l) => lembreteChegou(l.situacao)).map((l) => l.consultaId),
  );
  const ocorridas = lista.filter((x) => x.status === 'concluida' || x.status === 'faltou');
  const linha = (rotulo: string, grupo: readonly Consulta[]): ValorCelula[] => {
    const faltas = grupo.filter((x) => x.status === 'faltou').length;
    return [rotulo, grupo.length, faltas, porcento(faltas, grupo.length)];
  };
  return {
    id: 'faltas-lembrete',
    titulo: r.secao,
    colunas: [col(r.grupo, 'texto'), col(r.consultas), col(r.faltas), col(r.taxa, 'percentual')],
    linhas: [
      linha(
        r.comLembrete,
        ocorridas.filter((x) => comLembrete.has(x.id)),
      ),
      linha(
        r.semLembrete,
        ocorridas.filter((x) => !comLembrete.has(x.id)),
      ),
      linha(
        r.confirmadas,
        ocorridas.filter((x) => x.confirmacao),
      ),
    ],
  };
}
