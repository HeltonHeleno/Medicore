/**
 * Fase 24 (BL-01.2, D25) — Esquema do banco: uma tabela por coleção de hoje.
 *
 * Convenções:
 * - Os nomes das colunas vêm dos campos do domínio em `snake_case` (`casing: 'snake_case'`).
 * - Ids são os mesmos de hoje (`pac-…`, `int-12`), em `text`.
 * - Todo registro editável tem `versao` (R-G1, `ETag`/`If-Match`), `criado_em` e `atualizado_em`.
 * - Datas e horas em `timestamptz`, lidas e gravadas como texto ISO (o domínio trabalha com ISO).
 * - Listas e objetos que só existem dentro do registro (eventos, triagens, itens, endereço) ficam em
 *   `jsonb`, tipados com os tipos do domínio.
 * - As relações "para a frente" têm chave estrangeira. Os ponteiros de volta (o leito que aponta
 *   para a internação que o ocupa, por exemplo) não têm, porque formariam ciclos; a coerência
 *   deles é conferida pelas invariantes (A17), como hoje.
 *
 * As restrições que o Drizzle não descreve (`EXCLUDE` das consultas, papéis e permissões) estão na
 * migração escrita à mão `drizzle/0001_restricoes.sql`.
 */
import type {
  AlertaConfirmado,
  Prescricao,
  UnidadeDose,
  AltaInternacao,
  BloqueioLeito,
  BloqueioLote,
  ContatoEmergencia,
  Convenio,
  CorRisco,
  Crm,
  Desativacao,
  Diagnostico,
  AutorizacaoConsulta,
  ConfirmacaoConsulta,
  ConsentimentoContato,
  RespostaLembrete,
  EncaixeConsulta,
  Desfecho,
  AlergiaPaciente,
  DocumentoPaciente,
  Disponibilidade,
  Endereco,
  EventoAtendimento,
  EventoConsulta,
  EventoInternacao,
  PeriodoEspera,
  PlanoOperadora,
  ProcedimentoConsulta,
  IdentificacaoProvisoria,
  ItemDispensacao,
  Reavaliacao,
  Responsavel,
  SaidaEspera,
  SemDocumento,
  TipoAlta,
  TipoDesfecho,
  Triagem,
} from '@medicore/dominio/types';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

const instante = () => timestamp({ withTimezone: true, mode: 'string' });

/** Campos de todo registro editável (EntidadeBase). */
const base = {
  id: text().primaryKey(),
  versao: integer().notNull().default(1),
  criadoEm: instante().notNull().defaultNow(),
  atualizadoEm: instante().notNull().defaultNow(),
};

/** Campos de inativação (Inativavel). */
const inativavel = {
  ativo: boolean().notNull().default(true),
  inativadoEm: instante(),
  motivoInativacao: text(),
};

// ---------------------------------------------------------------- Cadastros e agenda

type RegistroAlergias = { em: string; autor: string; autorId?: string };

export const pacientes = pgTable(
  'pacientes',
  {
    ...base,
    ...inativavel,
    nome: text().notNull(),
    nomeSocial: text(),
    /** Fase 32 (D37): opcional; o paciente tem CPF, outro documento ou "sem documento". */
    cpf: text(),
    /** Fase 32: documento principal quando não é o CPF (o número vai cifrado). */
    documento: jsonb().$type<DocumentoPaciente>(),
    semDocumento: jsonb().$type<SemDocumento>(),
    maeId: text(),
    unidoA: jsonb().$type<{ pacienteId: string; em: string }>(),
    dataNascimento: date({ mode: 'string' }).notNull(),
    sexo: text().notNull(),
    telefone: text().notNull(),
    email: text(),
    endereco: jsonb().$type<Endereco>(),
    convenio: jsonb().$type<Convenio>().notNull(),
    responsavel: jsonb().$type<Responsavel>(),
    tipoSanguineo: text(),
    /** Texto antigo (Fase 33: só leitura e revisão, BL-18.4). */
    alergias: text(),
    /** Fase 33 (BL-18, D38): alergias estruturadas e os registros de "sem alergias" e da revisão. */
    alergiasLista: jsonb().$type<AlergiaPaciente[]>(),
    semAlergiasConhecidas: jsonb().$type<RegistroAlergias>(),
    alergiasRevisadas: jsonb().$type<RegistroAlergias>(),
    contatoEmergencia: jsonb().$type<ContatoEmergencia>(),
    observacoes: text(),
    consentimentoLgpd: jsonb().$type<{ aceito: true; em: string }>(),
    /** Fase 46 (BL-15.1, R-LB1). */
    consentimentoContato: jsonb().$type<ConsentimentoContato>(),
    obito: jsonb().$type<{
      em: string;
      referencia: { tipo: 'internacao' | 'atendimento'; id: string };
    }>(),
    /** Fase 30 (BL-04.2): índices cegos (HMAC) do CPF e do telefone; os campos vão cifrados. */
    cpfHash: text(),
    telefoneHash: text(),
    /** Fase 32 (R-ID1): índice cego de "tipo:número" do documento. */
    documentoHash: text(),
  },
  (t) => [
    // R-P1: CPF único (pelo índice cego: o CPF em si fica cifrado).
    uniqueIndex('pacientes_cpf_hash_unico').on(t.cpfHash),
    // R-ID1: tipo + número do documento único.
    uniqueIndex('pacientes_documento_hash_unico').on(t.documentoHash),
    index('pacientes_mae').on(t.maeId),
    // D37: exatamente uma identificação — CPF, documento ou "sem documento". O cadastro unido a
    // outro (BL-13.4) pode ter perdido o documento para o que ficou.
    check(
      'pacientes_uma_identificacao',
      sql`${t.unidoA} is not null or (num_nonnulls(${t.cpf}, ${t.documento}, ${t.semDocumento}) = 1)`,
    ),
    index('pacientes_telefone_hash').on(t.telefoneHash),
    index('pacientes_nome').on(t.nome),
  ],
);

export const medicos = pgTable(
  'medicos',
  {
    ...base,
    ...inativavel,
    nome: text().notNull(),
    tratamento: text().notNull(),
    crm: jsonb().$type<Crm>().notNull(),
    departamentoId: text().notNull(),
    telefone: text().notNull(),
    email: text().notNull(),
    disponibilidade: jsonb().$type<Disponibilidade>().notNull(),
    /** Fase 30 (BL-04.2): índices cegos do telefone e do e-mail (em minúsculas). */
    telefoneHash: text(),
    emailHash: text(),
  },
  (t) => [
    // R-M1: CRM (número + UF) único; R-M2: e-mail único, sem diferença de maiúsculas (pelo índice
    // cego do e-mail em minúsculas: o e-mail em si fica cifrado).
    uniqueIndex('medicos_crm_unico').on(sql`(${t.crm} ->> 'numero')`, sql`(${t.crm} ->> 'uf')`),
    uniqueIndex('medicos_email_hash_unico').on(t.emailHash),
    index('medicos_telefone_hash').on(t.telefoneHash),
    index('medicos_departamento').on(t.departamentoId),
  ],
);

export const consultas = pgTable(
  'consultas',
  {
    ...base,
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    medicoId: text()
      .notNull()
      .references(() => medicos.id),
    departamentoId: text().notNull(),
    inicio: instante().notNull(),
    /** `inicio + duracao_min`, gravado pela aplicação: o `EXCLUDE` usa o intervalo [inicio, fim). */
    fim: instante().notNull(),
    duracaoMin: integer().notNull(),
    tipo: text().notNull(),
    status: text().notNull(),
    motivo: text(),
    motivoCancelamento: text(),
    /** Fase 44 (BL-12.1): `{ justificativa }`; nulo = consulta da grade. O `EXCLUDE` ignora encaixes. */
    encaixe: jsonb().$type<EncaixeConsulta>(),
    /** Fase 45 (BL-14.3): `{ codigo, descricao }` (TUSS). */
    procedimento: jsonb().$type<ProcedimentoConsulta>(),
    /** Fase 45 (BL-14.4): só quando o plano exige; sem `numero`, aguarda. */
    autorizacao: jsonb().$type<AutorizacaoConsulta>(),
    /** Fase 46 (BL-15.3): confirmada pelo paciente. */
    confirmacao: jsonb().$type<ConfirmacaoConsulta>(),
    eventos: jsonb().$type<EventoConsulta[]>().notNull().default([]),
  },
  (t) => [
    check('consultas_fim_depois_do_inicio', sql`${t.fim} > ${t.inicio}`),
    index('consultas_medico_inicio').on(t.medicoId, t.inicio),
    index('consultas_paciente_inicio').on(t.pacienteId, t.inicio),
  ],
);

export const atividades = pgTable(
  'atividades',
  {
    id: text().primaryKey(),
    tipo: text().notNull(),
    descricao: text().notNull(),
    em: instante().notNull(),
    referenciaId: text(),
    // Fase 28 (D31): quem fez, quando há login.
    autor: text(),
    autorId: text(),
  },
  (t) => [index('atividades_em').on(t.em)],
);

// ---------------------------------------------------------------- Bloqueios de agenda (Fase 31)

/**
 * BL-10.2 (D36): período sem atendimento de um médico ou, com `medico_id` nulo, do hospital todo.
 * As consultas que caem nele não mudam (R-AG2): "atingida" é calculado na leitura.
 */
export const bloqueiosAgenda = pgTable(
  'bloqueios_agenda',
  {
    ...base,
    medicoId: text().references(() => medicos.id),
    inicio: instante().notNull(),
    fim: instante().notNull(),
    motivo: text().notNull(),
    observacao: text(),
    autor: text().notNull(),
    autorId: text(),
  },
  (t) => [
    check('bloqueios_fim_depois_do_inicio', sql`${t.fim} > ${t.inicio}`),
    index('bloqueios_agenda_fim').on(t.fim),
    index('bloqueios_agenda_medico').on(t.medicoId),
  ],
);

// ---------------------------------------------------------------- Lista de espera (Fase 44, BL-12)

/**
 * Pacientes aguardando um horário (D47): por médico ou, com `medico_id` nulo, por departamento.
 * Nunca são apagados: a saída (agendado, desistiu, outro) fica em `saida`, e o vencimento (90 dias
 * pelo padrão do parâmetro) é calculado na leitura.
 */
export const listaEspera = pgTable(
  'lista_espera',
  {
    ...base,
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    medicoId: text().references(() => medicos.id),
    departamentoId: text().notNull(),
    periodos: jsonb().$type<PeriodoEspera[]>().notNull(),
    prioridade: text().notNull(),
    observacao: text(),
    autor: text().notNull(),
    autorId: text(),
    saida: jsonb().$type<SaidaEspera>(),
  },
  (t) => [
    index('lista_espera_paciente').on(t.pacienteId),
    index('lista_espera_medico').on(t.medicoId),
  ],
);

// ---------------------------------------------------------------- Lembretes (Fase 46, BL-15)

/**
 * Lembretes de consulta (D49): um por consulta, antecedência e início (reagendada, nasce outro).
 * O token do link fica só como hash (o link vai na mensagem; ninguém o lê do banco). O destino
 * (telefone, e-mail) não é guardado: vem do cadastro na hora do envio.
 */
export const lembretes = pgTable(
  'lembretes',
  {
    ...base,
    consultaId: text()
      .notNull()
      .references(() => consultas.id),
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    canal: text().notNull(),
    antecedenciaHoras: integer().notNull(),
    inicioConsulta: instante().notNull(),
    situacao: text().notNull(),
    tentativas: integer().notNull().default(0),
    proximaTentativa: instante(),
    enviadoEm: instante(),
    situacaoEm: instante(),
    idProvedor: text(),
    erro: text(),
    resposta: jsonb().$type<{
      tipo: RespostaLembrete;
      em: string;
      origem: 'mensagem' | 'link';
    }>(),
    tokenHash: text(),
  },
  (t) => [
    uniqueIndex('lembretes_unico').on(t.consultaId, t.antecedenciaHoras, t.inicioConsulta),
    uniqueIndex('lembretes_token').on(t.tokenHash),
    index('lembretes_provedor').on(t.idProvedor),
    index('lembretes_fila').on(t.situacao, t.proximaTentativa),
    check('lembretes_canal', sql`${t.canal} in ('whatsapp', 'sms', 'email')`),
    check(
      'lembretes_situacao',
      sql`${t.situacao} in ('pendente', 'enviando', 'enviado', 'entregue', 'lido', 'falhou', 'cancelado')`,
    ),
  ],
);

// ---------------------------------------------------------------- Convênios (Fase 45, BL-14)

/**
 * Operadoras (D48), com os planos e as regras de autorização de cada plano em JSONB (uma versão
 * só, R-G1). Desativadas, nunca apagadas. O registro na ANS é único (R-CV1).
 */
export const operadoras = pgTable(
  'operadoras',
  {
    ...base,
    nome: text().notNull(),
    registroAns: text().notNull(),
    ativa: boolean().notNull().default(true),
    planos: jsonb().$type<PlanoOperadora[]>().notNull().default([]),
  },
  (t) => [uniqueIndex('operadoras_registro_ans').on(t.registroAns)],
);

// ---------------------------------------------------------------- Estrutura (Fase 34, BL-30)

/**
 * Setores cadastrados (D39). Os 4 de partida (`config/setores.ts`) entram pela migração `0010`,
 * com os mesmos ids. Nunca são excluídos: a desativação guarda o motivo, a data e o autor.
 * O nome é único sem diferença de maiúsculas e acentos (conferido pelo domínio; o índice pega
 * só as maiúsculas, como última garantia).
 */
export const setores = pgTable(
  'setores',
  {
    ...base,
    nome: text().notNull(),
    tipo: text().notNull(),
    ordem: integer().notNull(),
    departamentoId: text(),
    desativacao: jsonb().$type<Desativacao>(),
  },
  (t) => [
    uniqueIndex('setores_nome_unico').on(sql`lower(${t.nome})`),
    check('setores_tipo', sql`${t.tipo} in ('internacao', 'observacao')`),
  ],
);

// ---------------------------------------------------------------- Leitos

export const leitos = pgTable(
  'leitos',
  {
    ...base,
    codigo: text().notNull(),
    setorId: text()
      .notNull()
      .references(() => setores.id),
    quarto: text(),
    perfil: text().notNull(),
    isolamento: boolean().notNull().default(false),
    status: text().notNull(),
    // Ponteiros de volta (sem chave estrangeira; ver o cabeçalho).
    internacaoId: text(),
    atendimentoId: text(),
    solicitacaoId: text(),
    desde: instante().notNull(),
    bloqueio: jsonb().$type<BloqueioLeito>(),
    higienizacao: jsonb().$type<{ tipo: string }>(),
    /** Fase 34 (BL-30.3): presente com o status `desativado`. */
    desativacao: jsonb().$type<Desativacao>(),
  },
  (t) => [uniqueIndex('leitos_codigo_unico').on(t.codigo), index('leitos_setor').on(t.setorId)],
);

export const atendimentos = pgTable(
  'atendimentos',
  {
    ...base,
    arquivado: boolean(),
    /** Dia da chegada no fuso do hospital (A8): a numeração recomeça a cada dia. */
    dia: date({ mode: 'string' }).notNull(),
    numero: text().notNull(),
    pacienteId: text().references(() => pacientes.id),
    provisorio: jsonb().$type<IdentificacaoProvisoria>(),
    chegadaEm: instante().notNull(),
    modoChegada: text().notNull(),
    queixa: text().notNull(),
    /** Fase 35 (BL-23): CID principal e secundários, com a descrição da tabela. */
    diagnostico: jsonb().$type<Diagnostico>(),
    risco: text().$type<CorRisco>(),
    prazo: instante(),
    triagens: jsonb().$type<Triagem[]>().notNull().default([]),
    reavaliacoes: jsonb().$type<Reavaliacao[]>().notNull().default([]),
    status: text().notNull(),
    medicoId: text().references(() => medicos.id),
    leitoObservacaoId: text().references(() => leitos.id),
    solicitacaoId: text(),
    statusAntesDoLeito: text(),
    desfecho: jsonb().$type<Desfecho>(),
    eventos: jsonb().$type<EventoAtendimento[]>().notNull().default([]),
  },
  (t) => [
    // R-E1 / A8: número único no dia.
    uniqueIndex('atendimentos_numero_no_dia').on(t.dia, t.numero),
    // R-E10: um atendimento aberto por paciente.
    uniqueIndex('atendimentos_um_aberto_por_paciente')
      .on(t.pacienteId)
      .where(sql`${t.status} <> 'encerrado' and ${t.pacienteId} is not null`),
    index('atendimentos_status').on(t.status),
  ],
);

export const solicitacoes = pgTable(
  'solicitacoes',
  {
    ...base,
    arquivado: boolean(),
    origem: text().notNull(),
    atendimentoId: text().references(() => atendimentos.id),
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    setorDesejado: text().notNull(),
    precaucao: text().notNull(),
    motivo: text().notNull(),
    /** Fase 35 (BL-23): CID principal e secundários, com a descrição da tabela. */
    diagnostico: jsonb().$type<Diagnostico>(),
    dataPrevista: date({ mode: 'string' }),
    prioridade: text().$type<CorRisco>().notNull(),
    justificativaPrioridade: text(),
    status: text().notNull(),
    leitoReservadoId: text().references(() => leitos.id),
    reservadaEm: instante(),
    // Ponteiro de volta (sem chave estrangeira).
    internacaoId: text(),
    motivoCancelamento: text(),
    canceladaEm: instante(),
    autor: text().notNull(),
    autorId: text(),
  },
  (t) => [index('solicitacoes_status').on(t.status)],
);

export const internacoes = pgTable(
  'internacoes',
  {
    ...base,
    arquivado: boolean(),
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    leitoId: text()
      .notNull()
      .references(() => leitos.id),
    medicoResponsavelId: text()
      .notNull()
      .references(() => medicos.id),
    origem: text().notNull(),
    hospitalOrigem: text(),
    atendimentoId: text().references(() => atendimentos.id),
    solicitacaoId: text().references((): AnyPgColumn => solicitacoes.id),
    motivo: text().notNull(),
    /** Fase 35 (BL-23): CID principal e secundários, com a descrição da tabela. */
    diagnostico: jsonb().$type<Diagnostico>(),
    precaucao: text().notNull(),
    inicio: instante().notNull(),
    previsaoAlta: date({ mode: 'string' }),
    status: text().notNull(),
    alta: jsonb().$type<AltaInternacao>(),
    eventos: jsonb().$type<EventoInternacao[]>().notNull().default([]),
  },
  (t) => [
    // R-L1: uma internação ativa por paciente e por leito.
    uniqueIndex('internacoes_uma_ativa_por_paciente')
      .on(t.pacienteId)
      .where(sql`${t.status} = 'ativa'`),
    uniqueIndex('internacoes_uma_ativa_por_leito')
      .on(t.leitoId)
      .where(sql`${t.status} = 'ativa'`),
    index('internacoes_status').on(t.status),
  ],
);

// ---------------------------------------------------------------- Farmácia

export const medicamentos = pgTable(
  'medicamentos',
  {
    ...base,
    ...inativavel,
    nome: text().notNull(),
    nomeComercial: text(),
    principioAtivo: text().notNull(),
    classe: text(),
    concentracao: text().notNull(),
    forma: text().notNull(),
    unidade: text().notNull(),
    controlado: jsonb().$type<{ lista: string }>(),
    unidadesPorEmbalagem: integer(),
    // Fase 48 (BL-21.1): dose máxima por administração, preenchida pela farmácia.
    doseMaxima: jsonb().$type<{ valor: number; unidade: UnidadeDose }>(),
    estoqueMinimo: integer().notNull(),
  },
  (t) => [
    check('medicamentos_estoque_minimo', sql`${t.estoqueMinimo} >= 0`),
    index('medicamentos_nome').on(t.nome),
  ],
);

export const lotes = pgTable(
  'lotes',
  {
    ...base,
    medicamentoId: text()
      .notNull()
      .references(() => medicamentos.id),
    numero: text().notNull(),
    validade: date({ mode: 'string' }).notNull(),
    fabricante: text(),
    notaFiscal: text(),
    quantidadeInicial: integer().notNull(),
    quantidadeAtual: integer().notNull(),
    entradaEm: instante().notNull(),
    bloqueio: jsonb().$type<BloqueioLote>(),
    saldoArquivado: integer().notNull().default(0),
  },
  (t) => [
    // INV-8: o estoque do lote nunca fica negativo.
    check('lotes_quantidade_atual_nao_negativa', sql`${t.quantidadeAtual} >= 0`),
    check('lotes_quantidade_inicial_positiva', sql`${t.quantidadeInicial} > 0`),
    // F2: o mesmo número de lote não se repete no medicamento (sem diferença de maiúsculas).
    uniqueIndex('lotes_numero_por_medicamento').on(t.medicamentoId, sql`upper(${t.numero})`),
    index('lotes_validade').on(t.medicamentoId, t.validade),
  ],
);

/**
 * Fase 48 (BL-21, D51) — Prescrição eletrônica. Assinada não muda: os itens, o aprazamento (A21), as
 * checagens e os eventos ficam em JSONB na própria linha, e a versão (If-Match) protege a gravação.
 */
export const prescricoes = pgTable(
  'prescricoes',
  {
    ...base,
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    internacaoId: text()
      .notNull()
      .references(() => internacoes.id),
    medicoId: text()
      .notNull()
      .references(() => medicos.id),
    responsavelId: text()
      .notNull()
      .references(() => medicos.id),
    assinatura: jsonb().$type<Prescricao['assinatura']>().notNull(),
    validaAte: instante().notNull(),
    situacao: text().$type<Prescricao['situacao']>().notNull(),
    encerramento: jsonb().$type<Prescricao['encerramento']>(),
    renovadaDe: text(),
    itens: jsonb().$type<Prescricao['itens']>().notNull(),
    eventos: jsonb().$type<Prescricao['eventos']>().notNull(),
  },
  (t) => [
    check('prescricoes_situacao', sql`${t.situacao} in ('ativa', 'encerrada', 'substituida')`),
    index('prescricoes_internacao').on(t.internacaoId, t.criadoEm),
    index('prescricoes_paciente').on(t.pacienteId),
    index('prescricoes_situacao').on(t.situacao),
  ],
);

export const dispensacoes = pgTable(
  'dispensacoes',
  {
    ...base,
    arquivado: boolean(),
    pacienteId: text()
      .notNull()
      .references(() => pacientes.id),
    destino: jsonb().$type<{ tipo: 'internacao' | 'emergencia'; id: string }>().notNull(),
    medicoSolicitanteId: text()
      .notNull()
      .references(() => medicos.id),
    // Fase 48 (BL-21.4): a dispensação pela prescrição.
    prescricaoId: text().references(() => prescricoes.id),
    itens: jsonb().$type<ItemDispensacao[]>().notNull(),
    alertasConfirmados: jsonb().$type<AlertaConfirmado[]>().notNull().default([]),
    status: text().$type<'realizada' | 'estornada'>().notNull(),
    estorno: jsonb().$type<{ em: string; motivo: string; autor: string }>(),
    em: instante().notNull(),
    autor: text().notNull(),
    autorId: text(),
  },
  (t) => [index('dispensacoes_paciente').on(t.pacienteId, t.em)],
);

/** Imutável (R-F9): o usuário da aplicação não tem `UPDATE` nem `DELETE` (migração 0001). */
export const movimentacoes = pgTable(
  'movimentacoes',
  {
    id: text().primaryKey(),
    tipo: text().notNull(),
    medicamentoId: text()
      .notNull()
      .references(() => medicamentos.id),
    loteId: text()
      .notNull()
      .references(() => lotes.id),
    quantidade: integer().notNull(),
    saldoLoteApos: integer().notNull(),
    dispensacaoId: text().references(() => dispensacoes.id),
    motivo: text(),
    termo: text(),
    autor: text().notNull(),
    autorId: text(),
    em: instante().notNull(),
  },
  (t) => [
    check('movimentacoes_quantidade_positiva', sql`${t.quantidade} > 0`),
    check('movimentacoes_saldo_nao_negativo', sql`${t.saldoLoteApos} >= 0`),
    index('movimentacoes_medicamento_em').on(t.medicamentoId, t.em),
    index('movimentacoes_lote').on(t.loteId),
  ],
);

/** Resumos mensais (A15): o id é o mês (`2026-11`). */
export const resumos = pgTable('resumos', {
  id: text().primaryKey(),
  internacoes: integer().notNull().default(0),
  altasPorTipo: jsonb().$type<Partial<Record<TipoAlta, number>>>().notNull().default({}),
  atendimentosPorCor: jsonb().$type<Partial<Record<CorRisco, number>>>().notNull().default({}),
  atendimentosPorDesfecho: jsonb()
    .$type<Partial<Record<TipoDesfecho, number>>>()
    .notNull()
    .default({}),
  esperaPorCor: jsonb()
    .$type<Partial<Record<CorRisco, { soma: number; n: number }>>>()
    .notNull()
    .default({}),
  dispensacoes: integer().notNull().default(0),
  saidasPorMedicamento: jsonb().$type<Record<string, number>>().notNull().default({}),
});

/**
 * Fase 26 (26.2.1) — Rotinas do servidor (BL-01.6): o último dia (no fuso do hospital) em que cada
 * rotina rodou. A linha é a trava: só uma instância da API "pega" o dia (`UPDATE … WHERE
 * ultimo_dia < hoje`). Não é uma coleção do domínio, por isso fica fora de `TABELAS`.
 */
export const rotinas = pgTable('rotinas', {
  nome: text().primaryKey(),
  ultimoDia: date({ mode: 'string' }),
  executadaEm: instante(),
  /** Números da última execução (o que saiu, o que foi arquivado, violações). */
  resultado: jsonb().$type<Record<string, unknown>>(),
});

// ---------------------------------------------------------------- Acesso (Fase 28, BL-02)

/**
 * Usuários (D29). Nunca são excluídos, só desativados. A senha só existe depois do convite aceito.
 * O segredo do TOTP fica em texto aqui até o BL-04 (Fase 30), que cifra os campos sensíveis.
 */
export const usuarios = pgTable(
  'usuarios',
  {
    ...base,
    ...inativavel,
    nome: text().notNull(),
    email: text().notNull(),
    senhaHash: text(),
    /**
     * Perfil Médico ligado ao cadastro do médico (D30). Sem chave estrangeira: a restauração diária
     * da demonstração apaga e grava os médicos de novo (com os mesmos ids), sem mexer nos usuários.
     */
    medicoId: text(),
    mfaSegredo: text(),
    mfaAtivo: boolean().notNull().default(false),
    ultimoAcessoEm: instante(),
    /** Conta de demonstração (entra sem senha, só nos ambientes de demonstração e teste). */
    demonstracao: boolean().notNull().default(false),
    // Fase 39 (BL-51): o que o próprio usuário muda em "Meu perfil".
    nomeExibicao: text(),
    /** Cifrado (Fase 30), sem índice: ninguém busca usuário por telefone. */
    telefone: text(),
    /** Versão da foto (a imagem fica em `usuarios_fotos`, fora da trilha). */
    fotoEm: instante(),
    preferencias: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [uniqueIndex('usuarios_email_unico').on(sql`lower(${t.email})`)],
);

export const perfisUsuario = pgTable(
  'perfis_usuario',
  {
    usuarioId: text()
      .notNull()
      .references(() => usuarios.id),
    perfil: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.usuarioId, t.perfil] })],
);

/** Sessões (R-AU4): o id é o hash do token do cookie; o token em si nunca é gravado. */
export const sessoes = pgTable(
  'sessoes',
  {
    id: text().primaryKey(),
    usuarioId: text()
      .notNull()
      .references(() => usuarios.id),
    /** `mfa`: senha conferida, falta o código. `ativa`: sessão de uso. */
    etapa: text().$type<'mfa' | 'ativa'>().notNull(),
    csrf: text().notNull(),
    criadaEm: instante().notNull(),
    ultimoUsoEm: instante().notNull(),
    /** Expiração absoluta (12 h; 5 min na etapa `mfa`). */
    expiraEm: instante().notNull(),
    encerradaEm: instante(),
    /** Fase 39 (BL-51.3): "Chrome no Windows" (só o resumo do User-Agent). */
    dispositivo: text(),
  },
  (t) => [index('sessoes_usuario').on(t.usuarioId)],
);

/** Convites (48 h) e redefinições de senha (30 min): uso único; o id é o hash do token do link. */
export const convites = pgTable(
  'convites',
  {
    id: text().primaryKey(),
    usuarioId: text()
      .notNull()
      .references(() => usuarios.id),
    tipo: text().$type<'convite' | 'redefinicao'>().notNull(),
    criadoEm: instante().notNull(),
    expiraEm: instante().notNull(),
    usadoEm: instante(),
  },
  (t) => [index('convites_usuario').on(t.usuarioId)],
);

/**
 * Fase 50 (BL-31.1, D53) — As TVs do painel de chamada: um token por TV (só o hash aqui), sem login
 * de pessoa. Revogar desliga a TV na hora. Na trilha da auditoria; fora do canal de tempo real.
 */
export const paineisChamada = pgTable(
  'paineis_chamada',
  {
    id: text().primaryKey(),
    nome: text().notNull(),
    tokenHash: text().notNull(),
    criadoEm: instante().notNull(),
    criadoPor: text(),
    /** A última vez que uma TV ligou com o link (não muda a cada consulta). */
    ativadoEm: instante(),
    revogadoEm: instante(),
  },
  (t) => [uniqueIndex('paineis_chamada_token').on(t.tokenHash)],
);

/** Códigos de recuperação do MFA (só o hash), uso único. */
export const codigosRecuperacao = pgTable(
  'codigos_recuperacao',
  {
    id: text().primaryKey(),
    usuarioId: text()
      .notNull()
      .references(() => usuarios.id),
    codigoHash: text().notNull(),
    usadoEm: instante(),
  },
  (t) => [index('codigos_recuperacao_usuario').on(t.usuarioId)],
);

/** R-AU3: erros de login por e-mail (exista a conta ou não). */
export const tentativasLogin = pgTable('tentativas_login', {
  email: text().primaryKey(),
  falhas: integer().notNull().default(0),
  bloqueadoAte: instante(),
  ultimaEm: instante().notNull(),
});

// ---------------------------------------------------------------- Auditoria (Fase 29, BL-03)

/** O que aconteceu: gravação (pelo gatilho do banco), leitura sensível ou exportação (pela API). */
export type AcaoAuditoria = 'inclusao' | 'alteracao' | 'exclusao' | 'leitura' | 'exportacao';

/**
 * Trilha de auditoria (D32). **Só inclusão** para o usuário da aplicação (sem `UPDATE`, `DELETE` nem
 * `TRUNCATE`). As gravações entram pelos gatilhos do banco (`0005_auditoria.sql`), na mesma
 * transação; as leituras sensíveis e as exportações, pela API. CPF e documentos já chegam
 * mascarados; senha, segredo do MFA e tokens nunca entram (R-AU5).
 */
export const auditoria = pgTable(
  'auditoria',
  {
    id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    em: instante().notNull(),
    /** O dia no fuso do hospital: a unidade da cadeia de hash (BL-03.5). */
    dia: date({ mode: 'string' }).notNull(),
    usuarioId: text(),
    usuarioNome: text(),
    ip: text(),
    agente: text(),
    /** `api` (uma pessoa), `rotina` (o servidor) ou `banco` (sem contexto: migração, console). */
    origem: text().notNull(),
    acao: text().$type<AcaoAuditoria>().notNull(),
    entidade: text().notNull(),
    registroId: text(),
    pacienteId: text(),
    /** Gravações: `{ campo: { antes, depois } }` (ou `{ adicionados }` nas listas que só crescem). */
    campos: jsonb().$type<Record<string, unknown>>(),
    /** Leituras: o que foi visto (`cadastro`, `cpf_completo`, `alergias`…), sem o conteúdo. */
    detalhe: text(),
  },
  (t) => [
    index('auditoria_paciente_em').on(t.pacienteId, t.em),
    index('auditoria_usuario_em').on(t.usuarioId, t.em),
    index('auditoria_em').on(t.em),
    index('auditoria_dia_id').on(t.dia, t.id),
  ],
);

/**
 * BL-03.5 — Um selo por dia fechado: quantos registros, o último id e o hash encadeado
 * (`sha256(hash do dia anterior + hash de cada registro, em ordem)`). Alterar, apagar ou incluir um
 * registro de um dia selado muda o hash: a conferência mensal acusa.
 */
export const auditoriaSelos = pgTable('auditoria_selos', {
  dia: date({ mode: 'string' }).primaryKey(),
  quantidade: integer().notNull(),
  ultimoId: bigint({ mode: 'number' }),
  hash: text().notNull(),
  hashAnterior: text(),
  seladoEm: instante().notNull(),
});

/** As tabelas do domínio (Fase 31: + bloqueios; Fase 48: + prescrições), na ordem em que podem ser preenchidas sem violar as chaves estrangeiras. */
export const TABELAS = {
  pacientes,
  medicos,
  consultas,
  atividades,
  bloqueios: bloqueiosAgenda,
  // Fase 44 (BL-12.2)
  espera: listaEspera,
  // Fase 45 (BL-14.1)
  operadoras,
  // Fase 46 (BL-15.2)
  lembretes,
  setores,
  leitos,
  atendimentos,
  solicitacoes,
  internacoes,
  medicamentos,
  lotes,
  // Fase 48 (BL-21)
  prescricoes,
  dispensacoes,
  movimentacoes,
  resumos,
} as const;

// ---------------------------------------------------------------- CID-10 (Fase 35, BL-23)

/**
 * A tabela CID-10 do DATASUS (D40). Dado de referência, fora de `TABELAS`: a semeadura e o
 * `reiniciar` dos testes não mexem nela. Importada por `garantirCid10` (a versão que vem com o
 * sistema, num banco sem nenhuma) ou pelo comando `cid10-importar` (uma versão nova). Código que
 * sai numa versão nova não é apagado: fica `vigente = false` (os diagnósticos guardam a descrição).
 */
export const cid10 = pgTable(
  'cid10',
  {
    codigo: text().primaryKey(),
    descricao: text().notNull(),
    categoria: text().notNull(),
    capitulo: integer().notNull(),
    escolhivel: boolean().notNull(),
    sexo: text(),
    asterisco: boolean().notNull().default(false),
    vigente: boolean().notNull().default(true),
    versao: text().notNull(),
  },
  (t) => [index('cid10_categoria').on(t.categoria)],
);

export const cid10Capitulos = pgTable('cid10_capitulos', {
  numero: integer().primaryKey(),
  inicio: text().notNull(),
  fim: text().notNull(),
  descricao: text().notNull(),
});

export const cid10Grupos = pgTable(
  'cid10_grupos',
  {
    inicio: text().notNull(),
    fim: text().notNull(),
    descricao: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.inicio, t.fim] })],
);

/** Uma linha por importação; a vigente é a mais recente. */
export const cid10Versoes = pgTable('cid10_versoes', {
  versao: text().primaryKey(),
  importadaEm: timestamp({ withTimezone: true, mode: 'string' }).notNull(),
  codigos: integer().notNull(),
  origem: text().notNull(),
});

// ---------------------------------------------------------------- TUSS (Fase 45, BL-14.3)

/**
 * A tabela TUSS (procedimentos da ANS). Dado de referência como a CID-10: fora de `TABELAS`, só
 * leitura para o papel da aplicação, importada por `garantirTuss` (a amostra que vem com o
 * sistema, num banco sem nenhuma) ou pelo comando `tuss:importar`. O código que sai numa versão
 * nova fica `vigente = false` (as consultas guardam a descrição).
 */
export const tuss = pgTable('tuss', {
  codigo: text().primaryKey(),
  descricao: text().notNull(),
  vigente: boolean().notNull().default(true),
  versao: text().notNull(),
});

export const tussVersoes = pgTable('tuss_versoes', {
  versao: text().primaryKey(),
  importadaEm: timestamp({ withTimezone: true, mode: 'string' }).notNull(),
  codigos: integer().notNull(),
  origem: text().notNull(),
});

/**
 * BL-14.3: o procedimento padrão de cada tipo de consulta (`id` = o tipo). Sem linha, vale o
 * padrão inicial do domínio; com `codigo` nulo, o tipo fica sem padrão. Auditada.
 */
export const procedimentosPadrao = pgTable('procedimentos_padrao', {
  id: text().primaryKey(),
  codigo: text(),
  atualizadoEm: timestamp({ withTimezone: true, mode: 'string' }).notNull(),
});

// ─────────── Fase 37 (BL-44, D42): notificações do sino ───────────
// As notificações são derivadas da situação de agora (nada é gravado por notificação): estas
// tabelas guardam só quem leu cada uma (pela chave) e o que cada usuário desligou. Fora de
// `TABELAS` e sem auditoria (não há dado pessoal nem clínico).

/** Quem leu o quê. Guardada por 90 dias (rotina `notificacoes`); sai quando a situação some. */
export const notificacoesLidas = pgTable(
  'notificacoes_lidas',
  {
    usuarioId: text()
      .notNull()
      .references(() => usuarios.id),
    chave: text().notNull(),
    lidaEm: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.chave] }),
    index('notificacoes_lidas_em').on(t.lidaEm),
  ],
);

/** BL-44.4: os grupos desligados por usuário. */
export const notificacoesPreferencias = pgTable('notificacoes_preferencias', {
  usuarioId: text()
    .primaryKey()
    .references(() => usuarios.id),
  desligados: jsonb()
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  atualizadoEm: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
});

// ─────────── Fase 38 (BL-50, D43): parâmetros do sistema ───────────
// Uma linha por parâmetro mudado (os que não têm linha valem o padrão de `limites.ts`). A coluna
// se chama `id` (é a chave, ex.: `emergencia.tempoAlvo.laranja`) para a trilha da auditoria
// (`medicore_auditar` usa `id` como o registro). Fora de `TABELAS`: não é coleção de operação.

export const parametros = pgTable('parametros', {
  id: text().primaryKey(),
  valor: integer().notNull(),
  atualizadoEm: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  atualizadoPor: text().references(() => usuarios.id),
});

/** BL-50.3: quem mudou, de quanto para quanto e quando (o nome fica gravado como era). */
export const parametrosHistorico = pgTable(
  'parametros_historico',
  {
    id: text().primaryKey(),
    chave: text().notNull(),
    de: integer().notNull(),
    para: integer().notNull(),
    em: timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    usuarioId: text().references(() => usuarios.id),
    usuarioNome: text().notNull(),
  },
  (t) => [index('parametros_historico_chave_em').on(t.chave, t.em)],
);

// ─────────── Fase 39 (BL-51): foto e troca do segundo fator ───────────

/**
 * A foto do usuário (já reduzida pelo navegador). Fora da trilha da auditoria: a troca aparece na
 * trilha pela coluna `usuarios.foto_em`, sem copiar a imagem para cada registro.
 */
export const usuariosFotos = pgTable('usuarios_fotos', {
  usuarioId: text()
    .primaryKey()
    .references(() => usuarios.id),
  foto: text().notNull(),
  atualizadaEm: instante().notNull(),
});

/**
 * BL-51.3: o segredo novo enquanto o usuário não confirma o primeiro código (10 min). O segredo
 * em uso continua em `usuarios.mfa_segredo` até a confirmação: errar não tira o acesso.
 */
export const mfaPendentes = pgTable('mfa_pendentes', {
  usuarioId: text()
    .primaryKey()
    .references(() => usuarios.id),
  segredo: text().notNull(),
  criadoEm: instante().notNull(),
});
