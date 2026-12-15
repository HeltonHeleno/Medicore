/**
 * Fase 25 (25.1.1) — Pacientes no servidor (P1–P5, R-P1–R-P6, R-X2, R-X3).
 * Mesmas regras de `apps/web/src/services/pacientes.ts`; as gravações são uma transação do banco.
 */
import { autoria } from '@medicore/dominio/utils/autor';
import { consentimentoAtualizado } from '@medicore/dominio/utils/consentimento-contato';
import { decifrarCampo, indicePara } from '../seguranca/campos';
import { janela, paginado } from '@medicore/dominio/contrato/lista';
import type { filtrosPacientes } from '@medicore/dominio/contrato/cadastros';
import { ErroConflito, type PendenciaModulo } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { DadosPaciente, DadosRecemNascido } from '@medicore/dominio/schemas/paciente';
import type {
  Consulta,
  DocumentoPaciente,
  DuplicadoSugerido,
  Paciente,
  PacienteResumo,
  Paginado,
} from '@medicore/dominio/types';
import { montarRecemNascido } from '@medicore/dominio/utils/cadastros-sem-documento';
import {
  chaveDocumento,
  identificacaoDe,
  normalizarNumeroDocumento,
  semDocumentoAinda,
  sugerirDuplicados,
} from '@medicore/dominio/utils/documentos';
import { rotuloDocumentoOculto } from '@medicore/dominio/utils/documentos-texto';
import { situacaoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { normalizar } from '@medicore/dominio/utils/busca';
import { hojeNoFuso } from '@medicore/dominio/utils/datas';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { gerarId } from '@medicore/dominio/utils/id';
import { somenteDigitos } from '@medicore/dominio/utils/validacao';
import { and, asc, count, desc, eq, gte, ne, or, sql, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { consultas, pacientes } from '../banco/esquema';
import { textoPtBr } from '../http/lista';
import { registrarAtividade } from './atividades';
import { conferirConvenioPaciente } from './convenios';
import {
  atualizarRegistro,
  conferirVersao,
  emTransacao,
  type Executor,
  inserirRegistro,
  lerOuFalhar,
  momento,
  paraLike,
} from './comum';
import { pendenciasPaciente, temHistoricoNosModulos } from './pendencias';

export type FiltrosPacientesApi = z.output<typeof filtrosPacientes>;

const NAO_ENCONTRADO = () => t.erros.pacienteNaoEncontrado;

/** Mesmo texto no SQL: `coalesce(nome_social, nome)`. */
export const nomeExibicaoSql = sql<string>`coalesce(nullif(${pacientes.nomeSocial}, ''), ${pacientes.nome})`;

/**
 * Idade como `idade()` do domínio, no fuso do hospital: quem nasceu em 29/02 faz aniversário em
 * 28/02 nos anos que não são bissextos (o `age()` do PostgreSQL faria em 01/03).
 */
function idadeSql(hoje: string): SQL<number> {
  const r = sql`${hoje}::date`;
  const n = pacientes.dataNascimento;
  const bissexto = sql`((extract(year from ${r})::int % 4 = 0 and extract(year from ${r})::int % 100 <> 0) or extract(year from ${r})::int % 400 = 0)`;
  const diaAniv = sql`(case when extract(month from ${n}) = 2 and extract(day from ${n}) = 29 and not ${bissexto} then 28 else extract(day from ${n})::int end)`;
  return sql<number>`(extract(year from ${r})::int - extract(year from ${n})::int - (case when extract(month from ${r}) < extract(month from ${n}) or (extract(month from ${r}) = extract(month from ${n}) and extract(day from ${r}) < ${diaAniv}) then 1 else 0 end))::int`;
}

/**
 * A4 (como `filtrarPorTermo`): 3+ dígitos e nenhuma letra → CPF ou telefone; senão, cada palavra
 * (sem acentos nem maiúsculas) aparece no nome ou no nome social.
 *
 * Fase 30 (BL-04.2): CPF e telefone ficam cifrados, então a busca por dígitos é **exata** (o CPF
 * inteiro ou o telefone inteiro), pelo índice cego. O nome continua com busca por partes.
 */
export function buscaPaciente(termo: string | undefined): SQL | undefined {
  const bruto = (termo ?? '').trim();
  if (!bruto) return undefined;
  const digitos = somenteDigitos(bruto);
  if (digitos.length >= 3 && !/\p{L}/u.test(bruto)) {
    return or(
      eq(pacientes.cpfHash, indicePara('pacientes', 'cpf', digitos)),
      eq(pacientes.telefoneHash, indicePara('pacientes', 'telefone', digitos)),
      // Fase 32: o CNS inteiro.
      eq(pacientes.documentoHash, indicePara('pacientes', 'documento', `cns:${digitos}`)),
    );
  }
  // Fase 32: passaporte ou RNE inteiro (uma palavra com letras e números).
  const alfanumerico = normalizarNumeroDocumento('passaporte', bruto);
  const documentoInteiro =
    !/\s/.test(bruto) && /\d/.test(bruto) && alfanumerico.length >= 5
      ? or(
          eq(
            pacientes.documentoHash,
            indicePara('pacientes', 'documento', `passaporte:${alfanumerico}`),
          ),
          eq(pacientes.documentoHash, indicePara('pacientes', 'documento', `rne:${alfanumerico}`)),
        )
      : undefined;
  const alvo = sql`regexp_replace(lower(unaccent(${pacientes.nome} || ' ' || coalesce(${pacientes.nomeSocial}, ''))), '\\s+', ' ', 'g')`;
  const porNome = and(
    ...normalizar(bruto)
      .split(' ')
      .map((p) => sql`${alvo} like ${`%${paraLike(p)}%`}`),
  );
  return documentoInteiro ? or(porNome, documentoInteiro) : porNome;
}

const filtroStatus = (status: 'ativos' | 'inativos' | 'todos'): SQL | undefined =>
  status === 'todos' ? undefined : eq(pacientes.ativo, status === 'ativos');

/** Consultas agendadas que ainda não começaram, em ordem de início. */
export async function consultasFuturasAgendadas(
  tx: Executor,
  filtro: SQL | undefined,
): Promise<Consulta[]> {
  const linhas = await tx
    .select()
    .from(consultas)
    .where(and(eq(consultas.status, 'agendada'), gte(consultas.inicio, momento()), filtro))
    .orderBy(asc(consultas.inicio), asc(consultas.id));
  return linhas.map((l) => deLinha<Consulta>(consultas, l));
}

// ───────────────────────── leitura ─────────────────────────

/** R-G3: por padrão, só ativos. Busca por nome, nome social, CPF ou telefone (A4). */
export async function listarPacientes(
  banco: Executor,
  filtros: FiltrosPacientesApi,
): Promise<Paginado<PacienteResumo>> {
  const onde = and(filtroStatus(filtros.status), buscaPaciente(filtros.busca));
  const [{ total }] = await banco.select({ total: count() }).from(pacientes).where(onde);
  const { limite, deslocamento } = janela(filtros, total);

  const idade = idadeSql(hojeNoFuso());
  // Nomes qualificados à mão: no SELECT de uma tabela só, o Drizzle tira o nome da tabela das
  // colunas, e dentro da subconsulta "id" seria o da consulta.
  const proxima = sql<
    string | null
  >`(select min(c.inicio) from consultas c where c.paciente_id = "pacientes"."id" and c.status = 'agendada' and c.inicio >= ${momento()})`;
  const direcao = filtros.ordem === 'desc' ? desc : asc;
  const chave = {
    nome: textoPtBr(nomeExibicaoSql),
    idade,
    proximaConsulta: proxima,
  }[filtros.ordenarPor];

  const linhas = await banco
    .select({
      id: pacientes.id,
      nomeExibicao: nomeExibicaoSql,
      cpf: pacientes.cpf,
      documento: pacientes.documento,
      semDocumento: pacientes.semDocumento,
      idade,
      telefone: pacientes.telefone,
      convenio: pacientes.convenio,
      alergias: pacientes.alergias,
      alergiasLista: pacientes.alergiasLista,
      semAlergiasConhecidas: pacientes.semAlergiasConhecidas,
      alergiasRevisadas: pacientes.alergiasRevisadas,
      proxima,
      ativo: pacientes.ativo,
    })
    .from(pacientes)
    .where(onde)
    // Vazios sempre no fim; desempate pelo id (como o `ordenar` das telas).
    .orderBy(sql`${direcao(chave)} nulls last`, sql`${pacientes.id} collate "und-x-icu"`)
    .limit(limite)
    .offset(deslocamento);

  const itens: PacienteResumo[] = linhas.map((l) => {
    // Fase 32: o rótulo depende da identificação (CPF, outro documento ou sem documento).
    const ident = deLinha<Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>>(pacientes, {
      cpf: l.cpf,
      documento: l.documento,
      semDocumento: l.semDocumento,
    });
    return {
      id: l.id,
      nomeExibicao: l.nomeExibicao,
      cpfMascarado: rotuloDocumentoOculto(ident),
      identificacao: identificacaoDe(ident),
      idade: Number(l.idade),
      telefone: decifrarCampo('pacientes', 'telefone', l.telefone),
      convenioNome: l.convenio.tipo === 'convenio' ? l.convenio.nome : t.convenio.particular,
      temAlergias: situacaoAlergias({
        alergias: l.alergias ?? undefined,
        alergiasLista: l.alergiasLista ?? undefined,
        alergiasRevisadas: l.alergiasRevisadas ?? undefined,
      }).temAlergia,
      ...(l.proxima ? { proximaConsulta: new Date(l.proxima).toISOString() } : {}),
      ativo: l.ativo,
    };
  });
  return paginado(itens, total, filtros);
}

/** Fase 47 (BL-16.3): os cadastros da lista (mesma busca e situação), para exportar. */
export async function pacientesParaExportar(
  banco: Executor,
  filtros: Pick<FiltrosPacientesApi, 'busca' | 'status'>,
): Promise<Paciente[]> {
  const linhas = await banco
    .select()
    .from(pacientes)
    .where(and(filtroStatus(filtros.status), buscaPaciente(filtros.busca)))
    .orderBy(textoPtBr(nomeExibicaoSql), sql`${pacientes.id} collate "und-x-icu"`);
  return linhas.map((l) => deLinha<Paciente>(pacientes, l));
}

export const obterPaciente = (banco: Executor, id: string) =>
  lerOuFalhar<Paciente>(banco, pacientes, id, NAO_ENCONTRADO());

/** Cadastro que já usa este CPF (R-P1), ou `null`. */
export async function pacienteComCpf(
  banco: Executor,
  cpf: string,
  ignorarId?: string,
): Promise<{ id: string; nomeExibicao: string } | null> {
  const [p] = await banco
    .select({ id: pacientes.id, nomeExibicao: nomeExibicaoSql })
    .from(pacientes)
    .where(
      and(
        eq(pacientes.cpfHash, indicePara('pacientes', 'cpf', cpf)),
        ignorarId ? ne(pacientes.id, ignorarId) : undefined,
      ),
    )
    .limit(1);
  return p ?? null;
}

/** Fase 32 (R-ID1): cadastro que já usa este documento (tipo + número), ou `null`. */
export async function pacienteComDocumento(
  banco: Executor,
  doc: Pick<DocumentoPaciente, 'tipo' | 'numero'>,
  ignorarId?: string,
): Promise<{ id: string; nomeExibicao: string } | null> {
  const [p] = await banco
    .select({ id: pacientes.id, nomeExibicao: nomeExibicaoSql })
    .from(pacientes)
    .where(
      and(
        eq(pacientes.documentoHash, indicePara('pacientes', 'documento', chaveDocumento(doc))),
        ignorarId ? ne(pacientes.id, ignorarId) : undefined,
      ),
    )
    .limit(1);
  return p ?? null;
}

/**
 * A20: cadastros que podem ser o mesmo paciente. Lê só os candidatos — o mesmo CPF ou documento
 * (pelo índice cego) e quem nasceu no mesmo dia — e aplica a regra do domínio.
 */
export async function duplicadosDoPaciente(
  banco: Executor,
  id: string,
): Promise<DuplicadoSugerido[]> {
  const alvo = await lerOuFalhar<Paciente>(banco, pacientes, id, NAO_ENCONTRADO());
  const linhas = await banco
    .select()
    .from(pacientes)
    .where(
      and(
        ne(pacientes.id, id),
        or(
          eq(pacientes.dataNascimento, alvo.dataNascimento),
          alvo.cpf ? eq(pacientes.cpfHash, indicePara('pacientes', 'cpf', alvo.cpf)) : undefined,
          alvo.documento
            ? eq(
                pacientes.documentoHash,
                indicePara('pacientes', 'documento', chaveDocumento(alvo.documento)),
              )
            : undefined,
        ),
      ),
    );
  const candidatos = linhas.map((l) => deLinha<Paciente>(pacientes, l));
  return sugerirDuplicados(alvo, candidatos).map((s) => {
    const p = candidatos.find((x) => x.id === s.pacienteId)!;
    return {
      ...s,
      nomeExibicao: nomeExibicaoPaciente(p),
      dataNascimento: p.dataNascimento,
      documento: rotuloDocumentoOculto(p),
      ativo: p.ativo,
    };
  });
}

/** O paciente já teve alguma consulta? (R-P3). */
export async function pacienteTemConsultas(banco: Executor, id: string): Promise<boolean> {
  return (await banco.$count(consultas, eq(consultas.pacienteId, id))) > 0;
}

export const consultasFuturasDoPaciente = (banco: Executor, id: string) =>
  consultasFuturasAgendadas(banco, eq(consultas.pacienteId, id));

export const pendenciasDoPaciente = (banco: Executor, id: string): Promise<PendenciaModulo[]> =>
  pendenciasPaciente(banco, id);

// ───────────────────────── escrita ─────────────────────────

/** R-P1 e R-ID1: o CPF e o documento (tipo + número) são únicos. */
async function garantirDocumentoUnico(
  tx: Executor,
  dados: Pick<DadosPaciente, 'cpf' | 'documento'>,
  ignorarId?: string,
) {
  const comCpf = dados.cpf ? await pacienteComCpf(tx, dados.cpf, ignorarId) : null;
  if (comCpf) {
    throw new ErroConflito('cpf_duplicado', t.erros.cpfDuplicado, {
      campo: 'cpf',
      detalhes: { id: comCpf.id },
    });
  }
  const comDoc = dados.documento
    ? await pacienteComDocumento(tx, dados.documento, ignorarId)
    : null;
  if (comDoc) {
    throw new ErroConflito('documento_duplicado', t.erros.documentoDuplicado, {
      campo: 'documento.numero',
      detalhes: { id: comDoc.id },
    });
  }
}

/** Campos opcionais: na edição, o que veio vazio apaga o valor anterior. */
const OPCIONAIS = {
  // Fase 32: trocar o tipo de identificação apaga a anterior.
  cpf: undefined,
  documento: undefined,
  semDocumento: undefined,
  nomeSocial: undefined,
  email: undefined,
  endereco: undefined,
  responsavel: undefined,
  tipoSanguineo: undefined,
  contatoEmergencia: undefined,
  observacoes: undefined,
} satisfies Partial<Record<keyof Paciente, undefined>>;

/** O consentimento vira `{ aceito, em }` no serviço; o `true` do formulário não é gravado. */
function semConsentimento(
  dados: DadosPaciente,
): Omit<DadosPaciente, 'consentimentoLgpd' | 'contatoLembretes'> {
  const resto: Partial<DadosPaciente> = { ...dados };
  delete resto.consentimentoLgpd;
  // Fase 46 (BL-15.1): os canais viram o `consentimentoContato` (com data e autor).
  delete resto.contatoLembretes;
  return resto as Omit<DadosPaciente, 'consentimentoLgpd' | 'contatoLembretes'>;
}

/** Fase 46 (BL-15.1, R-LB1): os canais aceitos, com quando e quem registrou. */
const comContato = (atual: Paciente | undefined, dados: DadosPaciente, em: string) => {
  const c = consentimentoAtualizado(
    atual?.consentimentoContato,
    dados.contatoLembretes,
    em,
    autoria(),
  );
  return c ? { consentimentoContato: c } : {};
};

/** P1 */
export function criarPaciente(banco: Banco, dados: DadosPaciente): Promise<Paciente> {
  return emTransacao(banco, (tx) => inserirPaciente(tx, dados));
}

/**
 * P1 dentro de uma transação aberta. Fase 47 (BL-16.2): a importação chama uma vez por linha, sem
 * a atividade de cada cadastro (fica uma só, do arquivo).
 */
export async function inserirPaciente(
  tx: Executor,
  dados: DadosPaciente,
  opcoes: { atividade?: boolean } = {},
): Promise<Paciente> {
  await garantirDocumentoUnico(tx, dados);
  // Fase 45 (BL-14.2, R-CV3): operadora e plano cadastrados e ativos; o nome é o da operadora.
  const convenio = await conferirConvenioPaciente(tx, dados.convenio);
  const agoraIso = momento();
  const paciente = await inserirRegistro<Paciente>(tx, pacientes, {
    ...semConsentimento(dados),
    convenio,
    id: gerarId(),
    criadoEm: agoraIso,
    atualizadoEm: agoraIso,
    versao: 1,
    ativo: true,
    consentimentoLgpd: { aceito: true, em: agoraIso },
    ...comContato(undefined, dados, agoraIso),
  });
  if (opcoes.atividade !== false) {
    await registrarAtividade(
      tx,
      'paciente_cadastrado',
      t.textosAtividade.pacienteCadastrado(nomeExibicaoPaciente(paciente)),
      paciente.id,
    );
  }
  return paciente;
}

/** P2 — `versao` é a que a tela carregou (R-G1). */
export function atualizarPaciente(
  banco: Banco,
  id: string,
  dados: DadosPaciente,
  versao: number,
): Promise<Paciente> {
  return emTransacao(banco, async (tx) => {
    const atual = await lerOuFalhar<Paciente>(tx, pacientes, id, NAO_ENCONTRADO(), {
      bloquear: true,
    });
    conferirVersao(atual, versao);
    await garantirDocumentoUnico(tx, dados, id);
    const identificado = semDocumentoAinda(atual) && Boolean(dados.cpf || dados.documento);
    const convenio = await conferirConvenioPaciente(tx, dados.convenio, atual.convenio);
    const paciente = await atualizarRegistro<Paciente>(tx, pacientes, atual, {
      ...OPCIONAIS,
      ...semConsentimento(dados),
      convenio,
      // Fase 32: o vínculo com o atendimento de origem fica enquanto ele seguir sem documento.
      ...(dados.semDocumento && atual.semDocumento?.atendimentoId
        ? {
            semDocumento: {
              ...dados.semDocumento,
              atendimentoId: atual.semDocumento.atendimentoId,
            },
          }
        : {}),
      // Fase 32: o não identificado ganha o consentimento quando os dados são completados.
      consentimentoLgpd: atual.consentimentoLgpd ?? { aceito: true, em: momento() },
      consentimentoContato: comContato(atual, dados, momento()).consentimentoContato,
    });
    if (identificado) {
      await registrarAtividade(
        tx,
        'paciente_identificado',
        t.textosAtividade.pacienteIdentificado(nomeExibicaoPaciente(paciente)),
        id,
      );
    }
    return paciente;
  });
}

/** Fase 32 (BL-13.2): recém-nascido a partir da mãe (ativa). */
export function cadastrarRecemNascido(
  banco: Banco,
  maeId: string,
  dados: DadosRecemNascido,
): Promise<Paciente> {
  return emTransacao(banco, async (tx) => {
    const mae = await lerOuFalhar<Paciente>(tx, pacientes, maeId, NAO_ENCONTRADO(), {
      bloquear: 'compartilhado',
    });
    if (!mae.ativo || mae.unidoA) {
      throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
    }
    const irmaos = await tx
      .select({ nome: pacientes.nome })
      .from(pacientes)
      .where(eq(pacientes.maeId, maeId));
    const agoraIso = momento();
    const paciente = await inserirRegistro<Paciente>(tx, pacientes, {
      ...montarRecemNascido(mae, dados, irmaos, agoraIso),
      id: gerarId(),
      criadoEm: agoraIso,
      atualizadoEm: agoraIso,
      versao: 1,
    });
    await registrarAtividade(
      tx,
      'recem_nascido_cadastrado',
      t.textosAtividade.recemNascidoCadastrado(paciente.nome, nomeExibicaoPaciente(mae)),
      paciente.id,
    );
    return paciente;
  });
}

/** P3 / R-P2 / R-X2: inativa e cancela as consultas futuras; devolve quantas cancelou. */
export function inativarPaciente(
  banco: Banco,
  id: string,
  motivo: string | undefined,
  versao?: number,
): Promise<number> {
  return emTransacao(banco, async (tx) => {
    const paciente = await lerOuFalhar<Paciente>(tx, pacientes, id, NAO_ENCONTRADO(), {
      bloquear: true,
    });
    conferirVersao(paciente, versao);
    if (!paciente.ativo) return 0;
    const pendencias = await pendenciasPaciente(tx, id);
    if (pendencias.length > 0) {
      throw new ErroConflito(
        'pendencias_modulos',
        t.operacoes.pendenciasInativarPaciente(pendencias.length),
        { detalhes: { itens: pendencias } },
      );
    }
    const agoraIso = momento();
    const futuras = await consultasFuturasAgendadas(tx, eq(consultas.pacienteId, id));
    const motivoCancelamento = t.conflitos.motivoPacienteInativado;
    for (const c of futuras) {
      await atualizarRegistro(tx, consultas, c, {
        status: 'cancelada',
        motivoCancelamento,
        eventos: [...c.eventos, { tipo: 'cancelada', em: agoraIso, detalhe: motivoCancelamento }],
      });
    }
    await atualizarRegistro(tx, pacientes, paciente, {
      ativo: false,
      inativadoEm: agoraIso,
      motivoInativacao: motivo?.trim() || undefined,
    });
    await registrarAtividade(
      tx,
      'paciente_inativado',
      t.textosAtividade.pacienteInativado(nomeExibicaoPaciente(paciente)),
      id,
    );
    return futuras.length;
  });
}

/** P4 */
export function reativarPaciente(banco: Banco, id: string, versao?: number): Promise<Paciente> {
  return emTransacao(banco, async (tx) => {
    const atual = await lerOuFalhar<Paciente>(tx, pacientes, id, NAO_ENCONTRADO(), {
      bloquear: true,
    });
    conferirVersao(atual, versao);
    // Fase 32: o cadastro unido a outro não volta (o paciente continua no que ficou).
    if (atual.unidoA) throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
    return atualizarRegistro(tx, pacientes, atual, {
      ativo: true,
      inativadoEm: undefined,
      motivoInativacao: undefined,
    });
  });
}

/** P5 / R-P3 / R-X3: só quem nunca teve consulta nem registro nos módulos é excluído. */
export function excluirPaciente(banco: Banco, id: string, versao?: number): Promise<void> {
  return emTransacao(banco, async (tx) => {
    const atual = await lerOuFalhar<Paciente>(tx, pacientes, id, NAO_ENCONTRADO(), {
      bloquear: true,
    });
    conferirVersao(atual, versao);
    if (await pacienteTemConsultas(tx, id)) {
      throw new ErroConflito('tem_historico', t.conflitos.temHistorico);
    }
    if (await temHistoricoNosModulos(tx, id)) {
      throw new ErroConflito('tem_historico', t.operacoes.pendenciasExcluirPaciente);
    }
    await tx.delete(pacientes).where(eq(pacientes.id, id));
  });
}
