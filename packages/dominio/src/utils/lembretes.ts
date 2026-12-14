/**
 * Fase 46 (BL-15, D49) — As contas dos lembretes, as mesmas na API e nos testes:
 *
 * - **A26** (`lembretesDevidos`): quais lembretes nascem agora — consulta agendada, paciente ativo
 *   com consentimento (R-LB1), dentro do horário permitido (R-LB2), na antecedência certa, sem
 *   repetir e sem dois avisos seguidos;
 * - o canal (a preferência do paciente: WhatsApp, SMS, e-mail) e o destino;
 * - o texto (data, hora, médico, endereço; **nunca o motivo**);
 * - a resposta ("1", "2", "SAIR"), as novas tentativas e a ordem das situações.
 */
import {
  LEMBRETES_ANTECEDENCIAS_H,
  LEMBRETES_ESPERAS_MIN,
  LEMBRETES_INTERVALO_H,
  LEMBRETES_JANELA,
  LEMBRETES_MINIMO_H,
} from '../config/limites';
import { tlb } from '../i18n/pt-BR/lembretes';
import type {
  CanalLembrete,
  ConsentimentoContato,
  Consulta,
  Lembrete,
  Paciente,
  RespostaLembrete,
  SituacaoLembrete,
} from '../types';
import { CANAIS_LEMBRETE } from '../types/lembrete';
import { normalizar } from './busca';
import { dataDoInstante, formatarData, horaDoInstante, partesNoFuso } from './datas';

const HORA_MS = 3_600_000;

/** R-LB1: os canais aceitos hoje (vazio: não aceita). */
export const canaisAceitos = (p: Pick<Paciente, 'consentimentoContato'>): CanalLembrete[] =>
  p.consentimentoContato?.canais ?? [];

/** O destino do canal: telefone (WhatsApp, SMS) ou e-mail. */
export function destinoDoCanal(
  p: Pick<Paciente, 'telefone' | 'email'>,
  canal: CanalLembrete,
): string | undefined {
  if (canal === 'email') return p.email || undefined;
  return p.telefone || undefined;
}

/** O canal do lembrete: o primeiro aceito, na ordem WhatsApp, SMS, e-mail, com destino. */
export function canalDoPaciente(
  p: Pick<Paciente, 'consentimentoContato' | 'telefone' | 'email'>,
): CanalLembrete | undefined {
  const aceitos = canaisAceitos(p);
  return CANAIS_LEMBRETE.find((c) => aceitos.includes(c) && destinoDoCanal(p, c));
}

export { consentimentoAtualizado } from './consentimento-contato';

/** R-LB2: dentro do horário permitido (no fuso do hospital). */
export function dentroDaJanela(momento: Date): boolean {
  const { hora } = partesNoFuso(momento);
  return hora >= LEMBRETES_JANELA.inicio && hora < LEMBRETES_JANELA.fim;
}

export interface LembreteDevido {
  consultaId: string;
  pacienteId: string;
  canal: CanalLembrete;
  antecedenciaHoras: number;
  inicioConsulta: string;
}

/**
 * A26 — Lembretes que nascem agora. Para cada consulta agendada (paciente ativo, com canal):
 * das antecedências já alcançadas, vale a menor (quem agendou 30 h antes recebe só o de 24 h, se
 * não recebeu o de 48 h há pouco); não repete a mesma (consulta, antecedência, início); não manda
 * dois com menos de 12 h entre eles; nada com menos de 2 h para a consulta; nada fora da janela.
 */
export function lembretesDevidos(
  consultas: readonly Consulta[],
  pacientes: ReadonlyMap<string, Paciente>,
  existentes: readonly Pick<
    Lembrete,
    'consultaId' | 'antecedenciaHoras' | 'inicioConsulta' | 'criadoEm'
  >[],
  momento: Date,
  antecedencias: readonly number[] = LEMBRETES_ANTECEDENCIAS_H,
): LembreteDevido[] {
  if (!dentroDaJanela(momento)) return [];
  const agoraMs = momento.getTime();
  const porConsulta = new Map<string, typeof existentes>();
  for (const e of existentes) {
    porConsulta.set(e.consultaId, [...(porConsulta.get(e.consultaId) ?? []), e]);
  }
  const devidos: LembreteDevido[] = [];
  for (const c of consultas) {
    if (c.status !== 'agendada') continue;
    const horas = (new Date(c.inicio).getTime() - agoraMs) / HORA_MS;
    if (horas < LEMBRETES_MINIMO_H) continue;
    const alcancadas = antecedencias.filter((a) => a > 0 && horas <= a);
    if (alcancadas.length === 0) continue;
    const antecedenciaHoras = Math.min(...alcancadas);
    const anteriores = porConsulta.get(c.id) ?? [];
    if (
      anteriores.some(
        (e) =>
          (e.antecedenciaHoras === antecedenciaHoras && e.inicioConsulta === c.inicio) ||
          agoraMs - new Date(e.criadoEm).getTime() < LEMBRETES_INTERVALO_H * HORA_MS,
      )
    ) {
      continue;
    }
    const p = pacientes.get(c.pacienteId);
    if (!p?.ativo) continue;
    const canal = canalDoPaciente(p);
    if (!canal) continue;
    devidos.push({
      consultaId: c.id,
      pacienteId: p.id,
      canal,
      antecedenciaHoras,
      inicioConsulta: c.inicio,
    });
  }
  return devidos;
}

/**
 * BL-15.2 (46.2.2): o texto — data, hora, médico e endereço; nunca o motivo da consulta nem o
 * nome do paciente. Por mensagem (WhatsApp, SMS), as respostas "1/2/SAIR"; o link vai sempre.
 */
export function textoLembrete(e: {
  canal: CanalLembrete;
  medicoNome: string;
  inicio: string;
  endereco: string;
  link: string;
}): { assunto: string; texto: string } {
  const data = formatarData(dataDoInstante(e.inicio));
  const hora = horaDoInstante(e.inicio);
  const partes = [
    tlb.mensagem(e.medicoNome, data, hora, e.endereco),
    ...(e.canal === 'email' ? [] : [tlb.instrucoesResposta]),
    tlb.instrucoesLink(e.link),
  ];
  return { assunto: tlb.assunto(data, hora), texto: partes.join(' ') };
}

/** BL-15.3: "1", "sim", "confirmo" → confirmou; "2", "cancelar" → cancelou; "SAIR" → sair. */
export function interpretarResposta(texto: string): RespostaLembrete | undefined {
  const t = normalizar(texto)
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
  if (!t) return undefined;
  const primeira = t.split(' ')[0];
  if (['sair', 'parar', 'pare', 'stop', 'descadastrar'].includes(primeira)) return 'sair';
  if (['1', 'sim', 'confirmo', 'confirmar', 'confirmado', 'ok'].includes(primeira)) {
    return 'confirmou';
  }
  if (['2', 'cancelar', 'cancelo', 'cancela', 'nao'].includes(primeira)) return 'cancelou';
  return undefined;
}

/** Quando tentar de novo depois de `tentativas` falhas (undefined: desistir, `falhou`). */
export function proximaTentativa(tentativas: number, momento: Date): string | undefined {
  const espera = LEMBRETES_ESPERAS_MIN[tentativas - 1];
  if (espera === undefined) return undefined;
  return new Date(momento.getTime() + espera * 60_000).toISOString();
}

const ORDEM: Partial<Record<SituacaoLembrete, number>> = { enviado: 1, entregue: 2, lido: 3 };

/**
 * O retorno do provedor só avança (enviado → entregue → lido) ou marca a falha de entrega;
 * um aviso atrasado ("entregue" depois de "lido") não volta a situação.
 */
export function situacaoDepoisDoRetorno(
  atual: SituacaoLembrete,
  nova: 'enviado' | 'entregue' | 'lido' | 'falhou',
): SituacaoLembrete | undefined {
  if (atual === 'cancelado' || atual === 'falhou' || atual === 'pendente') return undefined;
  if (nova === 'falhou') return atual === 'lido' ? undefined : 'falhou';
  return (ORDEM[nova] ?? 0) > (ORDEM[atual] ?? 0) ? nova : undefined;
}

/** O lembrete ainda vale: a consulta continua agendada no mesmo horário. */
export const lembreteVale = (l: Pick<Lembrete, 'inicioConsulta'>, c: Consulta | undefined) =>
  c?.status === 'agendada' && c.inicio === l.inicioConsulta;

/** Lembrete entregue ao paciente (para o relatório e para a tela). */
export const lembreteChegou = (s: SituacaoLembrete) =>
  s === 'enviado' || s === 'entregue' || s === 'lido';

/** "Aceita por SMS e E-mail — registrado em 14/12/2026 por Ana" (ou não aceita). */
export function textoConsentimento(c: ConsentimentoContato | undefined): string {
  if (!c) return tlb.naoInformado;
  const data = formatarData(dataDoInstante(c.em));
  if (c.canais.length === 0) return tlb.revogado(data, c.autor);
  const nomes = c.canais.map((x) => tlb.canais[x]);
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]!;
  return tlb.aceitou(lista, data, c.autor);
}
