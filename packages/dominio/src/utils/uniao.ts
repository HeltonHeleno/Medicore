/**
 * Fase 32 (BL-13.4, R-ID2) — Regra da união de dois cadastros do mesmo paciente, escrita
 * uma vez e usada pelos dois modos (navegador e API). Sem textos de tela.
 *
 * Quem chama escolhe o cadastro que fica (`manter`) e, campo a campo, de qual dos dois vem o
 * valor. Alergias e observações nunca se perdem: os textos diferentes são somados.
 */
import type { Paciente } from '../types/paciente';
import { normalizarNome } from './documentos';

/** Campos escolhidos um a um na tela de comparação. `identificacao` = CPF/documento/sem documento. */
export const CAMPOS_UNIAO = [
  'nome',
  'nomeSocial',
  'identificacao',
  'dataNascimento',
  'sexo',
  'telefone',
  'email',
  'endereco',
  'convenio',
  'responsavel',
  'tipoSanguineo',
  'contatoEmergencia',
] as const;
export type CampoUniao = (typeof CAMPOS_UNIAO)[number];
export type LadoUniao = 'manter' | 'outro';
export type EscolhasUniao = Partial<Record<CampoUniao, LadoUniao>>;

const vazio = (v: unknown) => v === undefined || v === null || v === '';

/** O valor do campo no cadastro (identificação = os três campos juntos). */
export function valorDoCampo(p: Paciente, campo: CampoUniao): unknown {
  if (campo === 'identificacao') {
    return p.cpf ?? p.documento ?? p.semDocumento;
  }
  return p[campo];
}

/** Os dois cadastros têm valores diferentes neste campo? (a tela destaca só esses) */
export function campoDiverge(manter: Paciente, outro: Paciente, campo: CampoUniao): boolean {
  return JSON.stringify(valorDoCampo(manter, campo)) !== JSON.stringify(valorDoCampo(outro, campo));
}

/**
 * Sugestão de cada campo: o do cadastro que fica, a não ser que esteja vazio. Na
 * identificação, um documento sempre vence o "sem documento".
 */
export function escolhasPadrao(manter: Paciente, outro: Paciente): Record<CampoUniao, LadoUniao> {
  const r = {} as Record<CampoUniao, LadoUniao>;
  for (const campo of CAMPOS_UNIAO) {
    if (campo === 'identificacao') {
      const manterTem = Boolean(manter.cpf || manter.documento);
      const outroTem = Boolean(outro.cpf || outro.documento);
      r[campo] = !manterTem && outroTem ? 'outro' : 'manter';
      continue;
    }
    r[campo] =
      vazio(valorDoCampo(manter, campo)) && !vazio(valorDoCampo(outro, campo)) ? 'outro' : 'manter';
  }
  return r;
}

const PESO = { leve: 1, moderada: 2, grave: 3, anafilaxia: 4 } as const;

/** Junta as listas de alergias: a mesma substância ativa nos dois fica uma só, a mais grave. */
function unirListas(
  a: Paciente['alergiasLista'] = [],
  b: Paciente['alergiasLista'] = [],
): NonNullable<Paciente['alergiasLista']> {
  const chave = (x: { substancia: { codigo?: string; nome: string } }) =>
    x.substancia.codigo ?? `texto:${normalizarNome(x.substancia.nome)}`;
  const r = [...a];
  for (const item of b) {
    const i = r.findIndex(
      (x) => x.situacao === 'ativa' && item.situacao === 'ativa' && chave(x) === chave(item),
    );
    if (i < 0) r.push(item);
    else if (PESO[item.gravidade] > PESO[r[i]!.gravidade]) r[i] = item;
  }
  return r;
}

/** Junta dois textos sem repetir o que já está igual (alergias, observações). */
export function somarTextos(a?: string, b?: string): string | undefined {
  const partes = [a, b].map((s) => s?.trim()).filter((s): s is string => Boolean(s));
  const unicas = partes.filter(
    (s, i) => partes.findIndex((x) => normalizarNome(x) === normalizarNome(s)) === i,
  );
  return unicas.length ? unicas.join(' · ') : undefined;
}

/**
 * O que muda no cadastro que fica. Campos que acabam vazios vêm como `undefined`
 * (o serviço apaga a chave). `identificacaoDoOutro` diz se o documento sai do outro
 * cadastro (o serviço tira o CPF/documento dele antes, por causa da unicidade).
 */
export function camposUnidos(
  manter: Paciente,
  outro: Paciente,
  escolhas: EscolhasUniao = {},
): { mudancas: Partial<Paciente>; identificacaoDoOutro: boolean } {
  const final = { ...escolhasPadrao(manter, outro), ...escolhas };
  const de = (campo: CampoUniao) => (final[campo] === 'outro' ? outro : manter);
  const mudancas: Partial<Paciente> = {};
  for (const campo of CAMPOS_UNIAO) {
    if (campo === 'identificacao') continue;
    (mudancas as Record<string, unknown>)[campo] = de(campo)[campo];
  }
  const fonte = de('identificacao');
  mudancas.cpf = fonte.cpf;
  mudancas.documento = fonte.documento;
  mudancas.semDocumento = fonte.cpf || fonte.documento ? undefined : fonte.semDocumento;
  mudancas.alergias = somarTextos(manter.alergias, outro.alergias);
  // Fase 33: as alergias estruturadas dos dois ficam (uma ativa repetida vira uma só, a mais
  // grave); o texto antigo somado só fica revisado se os dois estavam.
  const lista = unirListas(manter.alergiasLista, outro.alergiasLista);
  mudancas.alergiasLista = lista.length ? lista : undefined;
  const pendente = (p: Paciente) => Boolean(p.alergias?.trim()) && !p.alergiasRevisadas;
  mudancas.alergiasRevisadas =
    pendente(manter) || pendente(outro)
      ? undefined
      : (manter.alergiasRevisadas ?? outro.alergiasRevisadas);
  mudancas.semAlergiasConhecidas = lista.some((a) => a.situacao === 'ativa')
    ? undefined
    : (manter.semAlergiasConhecidas ?? outro.semAlergiasConhecidas);
  mudancas.observacoes = somarTextos(manter.observacoes, outro.observacoes);
  mudancas.maeId = manter.maeId ?? outro.maeId;
  // O consentimento registrado (o mais antigo) passa para o cadastro que fica.
  mudancas.consentimentoLgpd = manter.consentimentoLgpd ?? outro.consentimentoLgpd;
  // Óbito em qualquer um dos dois vale para o paciente.
  mudancas.obito = manter.obito ?? outro.obito;
  return {
    mudancas,
    identificacaoDoOutro: final.identificacao === 'outro' && Boolean(outro.cpf || outro.documento),
  };
}

// ───────────────────────── conflitos e resumo ─────────────────────────

export interface RegistrosDoPaciente {
  consultas: { id: string; status: string; inicio: string; duracaoMin: number }[];
  internacoes: { id: string; status: string }[];
  atendimentos: { id: string; status: string }[];
  dispensacoes: { id: string }[];
  solicitacoes: { id: string; status: string }[];
  /** Recém-nascidos cadastrados a partir deste paciente (maeId). */
  filhos: { id: string }[];
}

export type ConflitoUniao =
  | { tipo: 'internacao_ativa'; manter: string; outro: string }
  | { tipo: 'atendimento_aberto'; manter: string; outro: string }
  | { tipo: 'solicitacao_aberta'; manter: string; outro: string }
  | { tipo: 'consultas_sobrepostas'; manter: string; outro: string };

const internacaoAtiva = (i: { status: string }) => i.status === 'ativa';
const atendimentoAberto = (a: { status: string }) => a.status !== 'encerrado';
const solicitacaoAberta = (s: { status: string }) =>
  s.status === 'pendente' || s.status === 'reservada';
const agendada = (c: { status: string }) => c.status === 'agendada';

/** Duas consultas agendadas se cruzam no tempo? */
function cruzam(
  a: { inicio: string; duracaoMin: number },
  b: { inicio: string; duracaoMin: number },
): boolean {
  const ia = Date.parse(a.inicio);
  const ib = Date.parse(b.inicio);
  return ia < ib + b.duracaoMin * 60_000 && ib < ia + a.duracaoMin * 60_000;
}

/**
 * O que impede a união (E-14 e afins). O paciente só pode ter uma internação ativa, um
 * atendimento aberto e um pedido de leito em aberto, e não pode estar em duas consultas
 * ao mesmo tempo; se a união criaria isso, ela é recusada com o par que conflita.
 */
export function conflitosDaUniao(
  manter: RegistrosDoPaciente,
  outro: RegistrosDoPaciente,
): ConflitoUniao[] {
  const r: ConflitoUniao[] = [];
  const par = <T extends { id: string }>(
    tipo: ConflitoUniao['tipo'],
    a: T[],
    b: T[],
    filtro: (x: T) => boolean,
  ) => {
    const x = a.find(filtro);
    const y = b.find(filtro);
    if (x && y) r.push({ tipo, manter: x.id, outro: y.id } as ConflitoUniao);
  };
  par('internacao_ativa', manter.internacoes, outro.internacoes, internacaoAtiva);
  par('atendimento_aberto', manter.atendimentos, outro.atendimentos, atendimentoAberto);
  par('solicitacao_aberta', manter.solicitacoes, outro.solicitacoes, solicitacaoAberta);
  for (const a of manter.consultas.filter(agendada)) {
    const b = outro.consultas.filter(agendada).find((c) => cruzam(a, c));
    if (b) r.push({ tipo: 'consultas_sobrepostas', manter: a.id, outro: b.id });
  }
  return r;
}

/** Quantos registros de cada tipo passam do outro cadastro para o que fica. */
export interface ResumoUniao {
  consultas: number;
  internacoes: number;
  atendimentos: number;
  dispensacoes: number;
  solicitacoes: number;
  filhos: number;
}

export const resumoDaUniao = (outro: RegistrosDoPaciente): ResumoUniao => ({
  consultas: outro.consultas.length,
  internacoes: outro.internacoes.length,
  atendimentos: outro.atendimentos.length,
  dispensacoes: outro.dispensacoes.length,
  solicitacoes: outro.solicitacoes.length,
  filhos: outro.filhos.length,
});

// ───────────────────────── a operação (os dois modos) ─────────────────────────

/** O pedaço de repositório que a união usa (o do navegador e o da unidade de trabalho da API). */
export interface RepoUniao<T extends { id: string }> {
  obter(id: string): T | undefined;
  atualizar(id: string, mudancas: Partial<T>): T;
}

type ComPaciente = { id: string; pacienteId?: string };

/** Registros completos de um paciente, por tipo (cada modo lê do seu jeito). */
export interface RegistrosCompletos {
  consultas: (ComPaciente & { status: string; inicio: string; duracaoMin: number })[];
  internacoes: (ComPaciente & { status: string })[];
  atendimentos: (ComPaciente & { status: string })[];
  dispensacoes: ComPaciente[];
  solicitacoes: (ComPaciente & { status: string })[];
  filhos: { id: string }[];
  /** Fase 48 (BL-21): as prescrições seguem as internações. */
  prescricoes?: ComPaciente[];
}

export interface ContextoUniao {
  pacientes: RepoUniao<Paciente>;
  registros: (pacienteId: string) => RegistrosCompletos;
  /** Troca o `pacienteId` (ou o `maeId`, para os filhos) de um registro. */
  mover: (tipo: keyof RegistrosCompletos, id: string, para: string) => void;
  atividade: (manter: Paciente, outro: Paciente) => void;
  momento: string;
}

/** Erros que a operação devolve; cada modo transforma no seu `ErroConflito`. */
export type FalhaUniao =
  | { tipo: 'nao_encontrado' }
  | { tipo: 'mesmo_cadastro' }
  | { tipo: 'ja_unido' }
  | { tipo: 'versao' }
  | { tipo: 'conflitos'; conflitos: ConflitoUniao[] };

export class ErroUniao extends Error {
  readonly falha: FalhaUniao;
  constructor(falha: FalhaUniao) {
    super(falha.tipo);
    this.falha = falha;
  }
}

/**
 * BL-13.4 / R-ID2 — Une `outroId` a `manterId`: confere os conflitos, move consultas,
 * internações, atendimentos, dispensações, pedidos de leito e filhos (recém-nascidos) para o
 * cadastro que fica, grava os campos escolhidos e deixa o outro inativo com `unidoA`.
 * Tudo dentro da transação de quem chama.
 */
export function executarUniao(
  ctx: ContextoUniao,
  manterId: string,
  outroId: string,
  versoes: { manter: number; outro: number },
  escolhas: EscolhasUniao = {},
): Paciente {
  if (manterId === outroId) throw new ErroUniao({ tipo: 'mesmo_cadastro' });
  const manter = ctx.pacientes.obter(manterId);
  const outro = ctx.pacientes.obter(outroId);
  if (!manter || !outro) throw new ErroUniao({ tipo: 'nao_encontrado' });
  if (manter.unidoA || outro.unidoA) throw new ErroUniao({ tipo: 'ja_unido' });
  if (manter.versao !== versoes.manter || outro.versao !== versoes.outro) {
    throw new ErroUniao({ tipo: 'versao' });
  }
  const deManter = ctx.registros(manterId);
  const deOutro = ctx.registros(outroId);
  const conflitos = conflitosDaUniao(deManter, deOutro);
  if (conflitos.length) throw new ErroUniao({ tipo: 'conflitos', conflitos });

  const { mudancas, identificacaoDoOutro } = camposUnidos(manter, outro, escolhas);
  // O outro sai primeiro: o documento é único (R-ID1) e pode estar passando para o que fica.
  ctx.pacientes.atualizar(outroId, {
    ativo: false,
    inativadoEm: outro.inativadoEm ?? ctx.momento,
    motivoInativacao: undefined,
    unidoA: { pacienteId: manterId, em: ctx.momento },
    ...(identificacaoDoOutro ? { cpf: undefined, documento: undefined } : {}),
  });
  for (const tipo of Object.keys(deOutro) as (keyof RegistrosCompletos)[]) {
    for (const r of deOutro[tipo] as { id: string }[]) ctx.mover(tipo, r.id, manterId);
  }
  const unido = ctx.pacientes.atualizar(manterId, {
    ...mudancas,
    // Se um dos dois estava ativo, o paciente continua ativo.
    ...(manter.ativo || !outro.ativo
      ? {}
      : { ativo: true, inativadoEm: undefined, motivoInativacao: undefined }),
  });
  ctx.atividade(unido, outro);
  return unido;
}
