/**
 * Fase 48 (BL-21) — As mudanças de estado da prescrição, puras: recebem a prescrição e devolvem a
 * nova (sem `versao`/`atualizadoEm`, que o repositório controla). O serviço do navegador e o da
 * API chamam as mesmas funções, então as regras não se repetem.
 */
import { ErroConflito, ErroValidacao } from '../erros';
import { tpr } from '../i18n/pt-BR/prescricao';
import type { DadosAdministracao, DadosAjusteAprazamento } from '../schemas/prescricao';
import type {
  Autoria,
  EventoPrescricao,
  ItemPrescricao,
  MotivoEncerramento,
  Prescricao,
} from '../types/prescricao';
import { aprazar, estadoDose, estaAtiva, registrarDose, validadeDe } from './prescricao';

type Autor = { autor: string; autorId?: string };
const HORA = 3_600_000;

const autoria = (agora: Date, a: Autor): Autoria => ({ em: agora.toISOString(), ...a });
const evento = (
  agora: Date,
  a: Autor,
  tipo: EventoPrescricao['tipo'],
  detalhe?: string,
): EventoPrescricao => ({ ...autoria(agora, a), tipo, ...(detalhe ? { detalhe } : {}) });

function exigirAtiva(p: Prescricao, agora: Date) {
  if (!estaAtiva(p, agora)) throw new ErroConflito('prescricao_inativa', tpr.regras.naoAtiva);
}

function itemDe(p: Prescricao, itemId: string): ItemPrescricao {
  const item = p.itens.find((i) => i.id === itemId);
  if (!item) throw new ErroValidacao({ itemId: tpr.regras.itemNaoEncontrado });
  return item;
}

const trocarItem = (p: Prescricao, item: ItemPrescricao) =>
  p.itens.map((i) => (i.id === item.id ? item : i));

/**
 * Renovação: o item igual (mesmo medicamento e mesma frequência a intervalo) já aprazado continua
 * a sequência de horários — a enfermagem não precisa aprazar de novo.
 */
function continuarAprazamento(
  novo: ItemPrescricao,
  anterior: Prescricao,
  nova: Prescricao,
): ItemPrescricao {
  if (novo.frequencia.tipo !== 'intervalo') return novo;
  const horas = novo.frequencia.horas;
  const velho = anterior.itens.find(
    (i) =>
      !i.suspensao &&
      i.aprazamento &&
      i.medicamentoId === novo.medicamentoId &&
      i.frequencia.tipo === 'intervalo' &&
      i.frequencia.horas === horas,
  );
  const ultimo = velho?.aprazamento?.horarios.at(-1);
  if (!velho?.aprazamento || !ultimo) return novo;
  const passo = horas * HORA;
  let t = new Date(ultimo).getTime() + passo;
  // Renovada depois de vencer: pula os horários que já passaram da janela de início.
  const minimo = new Date(nova.assinatura.em).getTime() - HORA;
  while (t < minimo) t += passo;
  if (t >= new Date(nova.validaAte).getTime()) return novo;
  const horarios = aprazar(novo, new Date(t).toISOString(), nova);
  return {
    ...novo,
    aprazamento: {
      em: nova.assinatura.em,
      autor: velho.aprazamento.autor,
      ...(velho.aprazamento.autorId ? { autorId: velho.aprazamento.autorId } : {}),
      horarios,
      ajustes: [],
    },
  };
}

/** BL-21.1 / D51: a prescrição assinada (ou a renovação de `anterior`). */
export function novaPrescricao(args: {
  id: string;
  agora: Date;
  autor: Autor;
  internacao: { id: string; pacienteId: string };
  medicoId: string;
  itens: ItemPrescricao[];
  anterior?: Prescricao;
}): Prescricao {
  const { agora, autor } = args;
  const em = agora.toISOString();
  const base: Prescricao = {
    id: args.id,
    criadoEm: em,
    atualizadoEm: em,
    versao: 1,
    pacienteId: args.internacao.pacienteId,
    internacaoId: args.internacao.id,
    medicoId: args.medicoId,
    responsavelId: args.medicoId,
    assinatura: autoria(agora, autor),
    validaAte: validadeDe(em),
    situacao: 'ativa',
    ...(args.anterior ? { renovadaDe: args.anterior.id } : {}),
    itens: args.itens,
    eventos: [evento(agora, autor, args.anterior ? 'renovada' : 'assinada')],
  };
  if (!args.anterior) return base;
  const anterior = args.anterior;
  return { ...base, itens: base.itens.map((i) => continuarAprazamento(i, anterior, base)) };
}

/** A anterior, ao ser renovada. */
export function substituir(p: Prescricao, agora: Date, autor: Autor): Partial<Prescricao> {
  return {
    situacao: 'substituida',
    encerramento: { ...autoria(agora, autor), motivo: 'renovada' },
    eventos: [...p.eventos, evento(agora, autor, 'encerrada', 'renovada')],
  };
}

/** D51: na troca de plantão, o médico que entrou assume (a assinatura não muda). */
export function assumir(
  p: Prescricao,
  medicoId: string,
  medicoNome: string,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> {
  exigirAtiva(p, agora);
  if (p.responsavelId === medicoId) {
    throw new ErroConflito('prescricao_inativa', tpr.regras.jaResponsavel);
  }
  return {
    responsavelId: medicoId,
    eventos: [...p.eventos, evento(agora, autor, 'assumida', medicoNome)],
  };
}

/** BL-21.1: suspender um item (as doses pendentes deixam de aparecer). */
export function suspenderItem(
  p: Prescricao,
  itemId: string,
  motivo: string,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> {
  exigirAtiva(p, agora);
  const item = itemDe(p, itemId);
  if (item.suspensao) throw new ErroConflito('dose_registrada', tpr.regras.itemSuspenso);
  return {
    itens: trocarItem(p, { ...item, suspensao: { ...autoria(agora, autor), motivo } }),
    eventos: [
      ...p.eventos,
      evento(agora, autor, 'item_suspenso', `${item.medicamentoNome}: ${motivo}`),
    ],
  };
}

/** BL-21.2 (A21): a enfermagem apraza a partir do primeiro horário. */
export function aprazarItem(
  p: Prescricao,
  itemId: string,
  inicio: string,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> {
  exigirAtiva(p, agora);
  const item = itemDe(p, itemId);
  if (item.suspensao) throw new ErroConflito('dose_registrada', tpr.regras.itemSuspenso);
  if (item.aprazamento) throw new ErroConflito('dose_registrada', tpr.regras.jaAprazado);
  const horarios = aprazar(item, inicio, p);
  return {
    itens: trocarItem(p, {
      ...item,
      aprazamento: { ...autoria(agora, autor), horarios, ajustes: [] },
    }),
    eventos: [...p.eventos, evento(agora, autor, 'aprazada', item.medicamentoNome)],
  };
}

/** BL-21.2: troca um horário ainda pendente por outro (com motivo). */
export function ajustarHorario(
  p: Prescricao,
  itemId: string,
  dados: DadosAjusteAprazamento,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> {
  exigirAtiva(p, agora);
  const item = itemDe(p, itemId);
  if (item.suspensao) throw new ErroConflito('dose_registrada', tpr.regras.itemSuspenso);
  const ap = item.aprazamento;
  if (!ap) throw new ErroConflito('dose_registrada', tpr.regras.semAprazamento);
  if (!ap.horarios.includes(dados.de)) {
    throw new ErroValidacao({ de: tpr.regras.horarioInexistente });
  }
  if (estadoDose(item, dados.de, agora).situacao !== 'pendente') {
    throw new ErroConflito('dose_registrada', tpr.regras.doseJaRegistrada);
  }
  const para = new Date(dados.para).getTime();
  const assinatura = new Date(p.assinatura.em).getTime();
  if (Number.isNaN(para) || para < assinatura - HORA || para >= new Date(p.validaAte).getTime()) {
    throw new ErroValidacao({ para: tpr.regras.inicioForaDaValidade });
  }
  const paraIso = new Date(para).toISOString();
  if (ap.horarios.includes(paraIso)) {
    throw new ErroValidacao({ para: tpr.regras.horarioRepetido });
  }
  const horarios = ap.horarios.map((h) => (h === dados.de ? paraIso : h)).sort();
  return {
    itens: trocarItem(p, {
      ...item,
      aprazamento: {
        ...ap,
        horarios,
        ajustes: [
          ...ap.ajustes,
          { ...autoria(agora, autor), de: dados.de, para: paraIso, motivo: dados.motivo },
        ],
      },
    }),
    eventos: [...p.eventos, evento(agora, autor, 'ajuste', item.medicamentoNome)],
  };
}

/** BL-21.3: a checagem (administrado, não administrado ou adiado). */
export function administrar(
  p: Prescricao,
  itemId: string,
  dados: DadosAdministracao,
  agora: Date,
  autor: Autor,
  id: string,
): Partial<Prescricao> {
  const item = itemDe(p, itemId);
  const registro = registrarDose(p, item, dados, agora, autor, id);
  return {
    itens: trocarItem(p, { ...item, administracoes: [...item.administracoes, registro] }),
  };
}

/** Alta, óbito ou transferência externa encerram a prescrição (fora isso, ela vence sozinha). */
export function encerrar(
  p: Prescricao,
  motivo: MotivoEncerramento,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> | null {
  if (p.situacao !== 'ativa') return null;
  return {
    situacao: 'encerrada',
    encerramento: { ...autoria(agora, autor), motivo },
    eventos: [...p.eventos, evento(agora, autor, 'encerrada', motivo)],
  };
}

/** O motivo do encerramento pelo tipo da alta. */
export const motivoDaAlta = (tipo: string): MotivoEncerramento =>
  tipo === 'obito' ? 'obito' : tipo === 'transferencia' ? 'transferencia_externa' : 'alta';

/**
 * Alta desfeita (L8): reabre a prescrição que aquela alta encerrou (mesmo instante). A validade não
 * muda — se já venceu, o médico renova.
 */
export function reabrir(
  p: Prescricao,
  altaEm: string,
  agora: Date,
  autor: Autor,
): Partial<Prescricao> | null {
  if (p.situacao !== 'encerrada' || p.encerramento?.em !== altaEm) return null;
  return {
    situacao: 'ativa',
    encerramento: undefined,
    eventos: [...p.eventos, evento(agora, autor, 'reaberta')],
  };
}

/** A prescrição que vale para a internação (a mais recente ainda guardada como ativa). */
export function ultimaDaInternacao(
  prescricoes: readonly Prescricao[],
  internacaoId: string,
): Prescricao | undefined {
  return prescricoes.filter((p) => p.internacaoId === internacaoId).sort(maisRecentePrimeiro)[0];
}

/** A mais recente primeiro; no mesmo instante, a renovação antes da que ela renovou. */
export const maisRecentePrimeiro = (
  a: Pick<Prescricao, 'id' | 'criadoEm' | 'renovadaDe'>,
  b: Pick<Prescricao, 'id' | 'criadoEm' | 'renovadaDe'>,
) =>
  b.criadoEm.localeCompare(a.criadoEm) ||
  (a.renovadaDe === b.id ? -1 : b.renovadaDe === a.id ? 1 : 0);

/**
 * BL-21.4: na dispensação pela prescrição, os medicamentos que não estão nela (item ativo) — cada
 * um pede o alerta "fora da prescrição" com justificativa.
 */
export function foraDaPrescricao(p: Prescricao, medicamentoIds: readonly string[]): string[] {
  const prescritos = new Set(p.itens.filter((i) => !i.suspensao).map((i) => i.medicamentoId));
  return medicamentoIds.filter((id) => !prescritos.has(id));
}
