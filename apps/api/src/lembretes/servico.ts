/**
 * Fase 46 (BL-15.2–15.4, D49) — Os lembretes no servidor.
 *
 * - **Gerar** (A26): a cada volta do relógio das rotinas, as consultas que alcançaram 48 h ou 24 h
 *   ganham o lembrete na fila (`pendente`). O índice único (consulta, antecedência, início) impede
 *   duplicar, mesmo com várias instâncias.
 * - **Enviar**: cada instância pega até 50 da fila com `FOR UPDATE SKIP LOCKED` (`enviando`), envia
 *   fora da transação e grava o resultado. Falha: nova tentativa em 5, 30 e 120 min; depois,
 *   `falhou` (vira "ligar para o paciente" no sino da Recepção). Consulta que mudou: `cancelado`.
 *   Preso em `enviando` há mais de 10 min (instância caiu): volta à fila.
 * - **Retorno** do provedor: a entrega só avança; a resposta "1/2/SAIR" vale como no link.
 * - **Link** (BL-15.3): token de 32 bytes na mensagem, só o hash no banco; confirmar, cancelar
 *   (o horário vai para a lista de espera) ou sair (R-LB1, revoga o consentimento).
 */
import { createHash, randomBytes } from 'node:crypto';
import { ErroConflito, ErroNaoEncontrado } from '@medicore/dominio/erros';
import { tlb } from '@medicore/dominio/i18n/pt-BR/lembretes';
import { LEMBRETES_ANTECEDENCIAS_H, LEMBRETES_MINIMO_H } from '@medicore/dominio/config/limites';
import type {
  Consulta,
  Lembrete,
  LembretePublico,
  Medico,
  Paciente,
  RespostaLembrete,
} from '@medicore/dominio/types';
import { nomeExibicaoMedico, nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { gerarId } from '@medicore/dominio/utils/id';
import {
  canaisAceitos,
  canalDoPaciente,
  dentroDaJanela,
  destinoDoCanal,
  interpretarResposta,
  lembretesDevidos,
  lembreteVale,
  proximaTentativa,
  situacaoDepoisDoRetorno,
  textoLembrete,
} from '@medicore/dominio/utils/lembretes';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, asc, eq, gte, inArray, isNull, lt, lte, or } from 'drizzle-orm';
import { comAutor } from '../acesso/contexto';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { consultas, lembretes, medicos, pacientes } from '../banco/esquema';
import { registrarAtividade } from '../servicos/atividades';
import { atualizarRegistro, emTransacao, type Executor, lerUm } from '../servicos/comum';
import { cancelarPeloPaciente, confirmarPeloPaciente } from '../servicos/consultas';
import { ErroProvedorLembretes, type ProvedorLembretes } from './provedor';

const HORA_MS = 3_600_000;
/** Por volta, no máximo (o resto fica para a próxima). */
export const LOTE_ENVIO = 50;
/** `enviando` há mais que isso: a instância caiu; volta à fila. */
const PRESO_MS = 10 * 60_000;

export interface DepsLembretes {
  provedor: ProvedorLembretes;
  /** O endereço do hospital, na mensagem (46.2.2). */
  endereco: string;
  /** O endereço do app, para o link (`{appUrl}/lembrete/{token}`). */
  appUrl: string;
  antecedencias?: readonly number[];
}

export const hashDoToken = (token: string) => createHash('sha256').update(token).digest('hex');

const ler = <D>(tabela: Parameters<typeof deLinha>[0], linhas: unknown[]) =>
  (linhas as Record<string, unknown>[]).map((l) => deLinha<D>(tabela, l));

// ───────────────────────── gerar (A26) ─────────────────────────

/** Põe na fila os lembretes devidos agora. Devolve quantos nasceram. */
export async function gerarLembretes(
  banco: Banco,
  antecedencias: readonly number[] = LEMBRETES_ANTECEDENCIAS_H,
): Promise<number> {
  const momento = agora();
  if (!dentroDaJanela(momento)) return 0;
  const maior = Math.max(0, ...antecedencias);
  if (maior === 0) return 0;
  const lista = ler<Consulta>(
    consultas,
    await banco
      .select()
      .from(consultas)
      .where(
        and(
          eq(consultas.status, 'agendada'),
          gte(
            consultas.inicio,
            new Date(momento.getTime() + LEMBRETES_MINIMO_H * HORA_MS).toISOString(),
          ),
          lte(consultas.inicio, new Date(momento.getTime() + maior * HORA_MS).toISOString()),
        ),
      ),
  );
  if (lista.length === 0) return 0;
  const ids = [...new Set(lista.map((c) => c.pacienteId))];
  const doPaciente = ler<Paciente>(
    pacientes,
    await banco.select().from(pacientes).where(inArray(pacientes.id, ids)),
  );
  const existentes = await banco
    .select({
      consultaId: lembretes.consultaId,
      antecedenciaHoras: lembretes.antecedenciaHoras,
      inicioConsulta: lembretes.inicioConsulta,
      criadoEm: lembretes.criadoEm,
    })
    .from(lembretes)
    .where(
      inArray(
        lembretes.consultaId,
        lista.map((c) => c.id),
      ),
    );
  const devidos = lembretesDevidos(
    lista,
    new Map(doPaciente.map((p) => [p.id, p])),
    existentes.map((e) => ({
      ...e,
      inicioConsulta: new Date(e.inicioConsulta).toISOString(),
      criadoEm: new Date(e.criadoEm).toISOString(),
    })),
    momento,
    antecedencias,
  );
  if (devidos.length === 0) return 0;
  const agoraIso = momento.toISOString();
  const inseridos = await banco
    .insert(lembretes)
    .values(
      devidos.map((d) => ({
        ...d,
        id: gerarId(),
        criadoEm: agoraIso,
        atualizadoEm: agoraIso,
        versao: 1,
        situacao: 'pendente',
        tentativas: 0,
        proximaTentativa: agoraIso,
      })) as never,
    )
    .onConflictDoNothing()
    .returning({ id: lembretes.id });
  return inseridos.length;
}

// ───────────────────────── enviar ─────────────────────────

async function pegarDaFila(banco: Banco, momento: Date): Promise<Lembrete[]> {
  const agoraIso = momento.toISOString();
  return emTransacao(banco, async (tx) => {
    const fila = tx
      .select({ id: lembretes.id })
      .from(lembretes)
      .where(
        or(
          and(
            eq(lembretes.situacao, 'pendente'),
            or(isNull(lembretes.proximaTentativa), lte(lembretes.proximaTentativa, agoraIso)),
          ),
          and(
            eq(lembretes.situacao, 'enviando'),
            lt(lembretes.situacaoEm, new Date(momento.getTime() - PRESO_MS).toISOString()),
          ),
        ),
      )
      .orderBy(asc(lembretes.proximaTentativa))
      .limit(LOTE_ENVIO)
      .for('update', { skipLocked: true });
    const ids = (await fila).map((l) => l.id);
    if (ids.length === 0) return [];
    const pegos: Lembrete[] = [];
    for (const id of ids) {
      const atual = (await lerUm<Lembrete>(tx, lembretes, id))!;
      pegos.push(
        await atualizarRegistro<Lembrete>(tx, lembretes, atual, {
          situacao: 'enviando',
          situacaoEm: agoraIso,
        }),
      );
    }
    return pegos;
  });
}

async function gravarResultado(
  banco: Banco,
  l: Lembrete,
  mudancas: Partial<Lembrete> & Record<string, unknown>,
) {
  await emTransacao(banco, async (tx) => {
    const atual = await lerUm<Lembrete>(tx, lembretes, l.id, { bloquear: true });
    if (atual) await atualizarRegistro(tx, lembretes, atual, mudancas);
  });
}

export interface ResultadoEnvio {
  enviados: number;
  falhas: number;
  cancelados: number;
}

async function enviarUm(
  banco: Banco,
  deps: DepsLembretes,
  l: Lembrete,
  momento: Date,
  r: ResultadoEnvio,
): Promise<void> {
  const agoraIso = momento.toISOString();
  const [c] = ler<Consulta>(
    consultas,
    await banco.select().from(consultas).where(eq(consultas.id, l.consultaId)),
  );
  const [p] = ler<Paciente>(
    pacientes,
    await banco.select().from(pacientes).where(eq(pacientes.id, l.pacienteId)),
  );
  const cancelar = async (erro: string) => {
    r.cancelados++;
    await gravarResultado(banco, l, {
      situacao: 'cancelado',
      situacaoEm: agoraIso,
      erro,
      proximaTentativa: undefined,
    });
  };
  if (!lembreteVale(l, c)) return cancelar('consulta_mudou');
  if (!p?.ativo) return cancelar('paciente_inativo');
  // R-LB1 na hora do envio: o canal ainda aceito (ou o próximo aceito, se o paciente trocou).
  const canal =
    canaisAceitos(p).includes(l.canal) && destinoDoCanal(p, l.canal) ? l.canal : canalDoPaciente(p);
  if (!canal) return cancelar('sem_consentimento');
  // R-LB2: fora da janela, espera (a volta das 8h envia).
  if (!dentroDaJanela(momento)) {
    await gravarResultado(banco, l, {
      situacao: 'pendente',
      proximaTentativa: new Date(momento.getTime() + 30 * 60_000).toISOString(),
    });
    return;
  }
  const [m] = ler<Medico>(
    medicos,
    await banco.select().from(medicos).where(eq(medicos.id, c!.medicoId)),
  );
  const token = randomBytes(32).toString('base64url');
  const { assunto, texto } = textoLembrete({
    canal,
    medicoNome: m ? nomeExibicaoMedico(m) : '—',
    inicio: c!.inicio,
    endereco: deps.endereco,
    link: `${deps.appUrl.replace(/\/$/, '')}/lembrete/${token}`,
  });
  const tentativas = l.tentativas + 1;
  try {
    const { idProvedor } = await deps.provedor.enviar({
      canal,
      para: destinoDoCanal(p, canal)!,
      assunto,
      texto,
      referencia: l.id,
    });
    r.enviados++;
    await gravarResultado(banco, l, {
      situacao: 'enviado',
      canal,
      tentativas,
      enviadoEm: agoraIso,
      situacaoEm: agoraIso,
      idProvedor,
      tokenHash: hashDoToken(token),
      proximaTentativa: undefined,
      erro: undefined,
    });
  } catch (erro) {
    const codigo = erro instanceof ErroProvedorLembretes ? erro.codigo : 'erro_inesperado';
    const proxima = proximaTentativa(tentativas, momento);
    if (!proxima) r.falhas++;
    await gravarResultado(banco, l, {
      situacao: proxima ? 'pendente' : 'falhou',
      canal,
      tentativas,
      proximaTentativa: proxima,
      situacaoEm: agoraIso,
      erro: codigo,
    });
  }
}

/** Envia o que está na fila (até `LOTE_ENVIO`). */
export async function enviarPendentes(banco: Banco, deps: DepsLembretes): Promise<ResultadoEnvio> {
  const momento = agora();
  const r: ResultadoEnvio = { enviados: 0, falhas: 0, cancelados: 0 };
  for (const l of await pegarDaFila(banco, momento)) await enviarUm(banco, deps, l, momento, r);
  return r;
}

/** A volta da rotina: gera e envia. */
export async function executarLembretes(
  banco: Banco,
  deps: DepsLembretes,
): Promise<ResultadoEnvio & { gerados: number }> {
  return comAutor(tlb.autorRotina, async () => {
    const gerados = await gerarLembretes(banco, deps.antecedencias);
    return { gerados, ...(await enviarPendentes(banco, deps)) };
  });
}

// ───────────────────────── resposta (BL-15.3) ─────────────────────────

const RESPOSTA_DA_ACAO = { confirmar: 'confirmou', cancelar: 'cancelou', sair: 'sair' } as const;

/** Confirma, cancela ou revoga, e grava a resposta no lembrete (uma só). */
async function aplicarResposta(
  tx: Executor,
  l: Lembrete,
  tipo: RespostaLembrete,
  origem: 'mensagem' | 'link',
): Promise<void> {
  if (l.resposta) {
    throw new ErroConflito('lembrete_respondido', tlb.publico.respondido[l.resposta.tipo]);
  }
  const momentoIso = agora().toISOString();
  const c = await lerUm<Consulta>(tx, consultas, l.consultaId, { bloquear: true });
  const p = (await lerUm<Paciente>(tx, pacientes, l.pacienteId, { bloquear: true }))!;
  const nome = nomeExibicaoPaciente(p);
  if (tipo === 'sair') {
    await atualizarRegistro(tx, pacientes, p, {
      consentimentoContato: { canais: [], em: momentoIso, autor: tlb.autorPaciente },
    });
    await registrarAtividade(tx, 'contato_revogado', tlb.atividades.revogado(nome), p.id);
    // Os que ainda não saíram deste paciente param aqui.
    const naFila = ler<Lembrete>(
      lembretes,
      await tx
        .select()
        .from(lembretes)
        .where(and(eq(lembretes.pacienteId, p.id), eq(lembretes.situacao, 'pendente')))
        .for('update'),
    );
    for (const x of naFila) {
      await atualizarRegistro(tx, lembretes, x, {
        situacao: 'cancelado',
        situacaoEm: momentoIso,
        erro: 'paciente_saiu',
      });
    }
  } else {
    if (!lembreteVale(l, c) || new Date(c!.inicio).getTime() <= Date.parse(momentoIso)) {
      throw new ErroConflito('lembrete_respondido', tlb.publico.encerrada);
    }
    if (tipo === 'confirmou') {
      await confirmarPeloPaciente(tx, c!, { em: momentoIso, origem, canal: l.canal }, nome);
    } else {
      await cancelarPeloPaciente(tx, c!, nome);
    }
  }
  const atual = (await lerUm<Lembrete>(tx, lembretes, l.id, { bloquear: true }))!;
  await atualizarRegistro(tx, lembretes, atual, { resposta: { tipo, em: momentoIso, origem } });
}

// ───────────────────────── retorno do provedor ─────────────────────────

export type RetornoProvedor =
  | {
      tipo: 'status';
      idProvedor: string;
      situacao: 'enviado' | 'entregue' | 'lido' | 'falhou';
      em?: string;
    }
  | { tipo: 'resposta'; idProvedor: string; texto: string; em?: string };

/**
 * O que o provedor informa. Idempotente: retorno repetido, atrasado, de lembrete desconhecido ou
 * resposta que não se entende não muda nada (e não é erro: o provedor não deve repetir).
 */
export async function registrarRetorno(
  banco: Banco,
  r: RetornoProvedor,
): Promise<{ aplicado: boolean }> {
  return comAutor(tlb.autorPaciente, () =>
    emTransacao(banco, async (tx) => {
      const [l] = ler<Lembrete>(
        lembretes,
        await tx
          .select()
          .from(lembretes)
          .where(eq(lembretes.idProvedor, r.idProvedor))
          .for('update'),
      );
      if (!l) return { aplicado: false };
      if (r.tipo === 'status') {
        const nova = situacaoDepoisDoRetorno(l.situacao, r.situacao);
        if (!nova) return { aplicado: false };
        await atualizarRegistro(tx, lembretes, l, {
          situacao: nova,
          situacaoEm: r.em ?? agora().toISOString(),
        });
        return { aplicado: true };
      }
      const tipo = interpretarResposta(r.texto);
      if (!tipo || l.resposta) return { aplicado: false };
      try {
        await aplicarResposta(tx, l, tipo, 'mensagem');
      } catch (erro) {
        if (erro instanceof ErroConflito) return { aplicado: false };
        throw erro;
      }
      return { aplicado: true };
    }),
  );
}

// ───────────────────────── link (BL-15.3) ─────────────────────────

async function doToken(tx: Executor, token: string, bloquear = false): Promise<Lembrete> {
  const consulta = tx
    .select()
    .from(lembretes)
    .where(eq(lembretes.tokenHash, hashDoToken(token)));
  const [l] = ler<Lembrete>(lembretes, await (bloquear ? consulta.for('update') : consulta));
  if (!l) throw new ErroNaoEncontrado(tlb.publico.invalido);
  return l;
}

async function publico(tx: Executor, l: Lembrete): Promise<LembretePublico> {
  const c = await lerUm<Consulta>(tx, consultas, l.consultaId);
  const m = c ? await lerUm<Medico>(tx, medicos, c.medicoId) : undefined;
  const ativa = lembreteVale(l, c) && new Date(c!.inicio).getTime() > agora().getTime();
  return {
    medicoNome: m ? nomeExibicaoMedico(m) : '—',
    inicio: l.inicioConsulta,
    situacaoConsulta: !ativa ? 'encerrada' : c!.confirmacao ? 'confirmada' : 'agendada',
    ...(l.resposta ? { resposta: l.resposta.tipo } : {}),
  };
}

/** A página do link: médico, data e hora (sem nome do paciente nem motivo). */
export const obterLembretePublico = (banco: Banco, token: string) =>
  emTransacao(banco, async (tx) => publico(tx, await doToken(tx, token)));

export function responderLembretePublico(
  banco: Banco,
  token: string,
  acao: keyof typeof RESPOSTA_DA_ACAO,
): Promise<LembretePublico> {
  return comAutor(tlb.autorPaciente, () =>
    emTransacao(banco, async (tx) => {
      const l = await doToken(tx, token, true);
      await aplicarResposta(tx, l, RESPOSTA_DA_ACAO[acao], 'link');
      return publico(tx, (await lerUm<Lembrete>(tx, lembretes, l.id))!);
    }),
  );
}

// ───────────────────────── leitura (BL-15.4) ─────────────────────────

/** Os lembretes de uma consulta, do mais antigo para o mais novo. */
export async function listarLembretesDaConsulta(
  banco: Banco,
  consultaId: string,
): Promise<Lembrete[]> {
  const c = await lerUm<Consulta>(banco as unknown as Executor, consultas, consultaId);
  if (!c) throw new ErroNaoEncontrado(tlb.consultaNaoEncontrada);
  return ler<Lembrete>(
    lembretes,
    await banco
      .select()
      .from(lembretes)
      .where(eq(lembretes.consultaId, consultaId))
      .orderBy(asc(lembretes.criadoEm)),
  );
}
