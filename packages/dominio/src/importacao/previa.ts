/**
 * Fase 47 (BL-16.2, D50) — Pré-visualização da importação: cada linha passa pelo esquema do
 * formulário (o mesmo do cadastro na tela), e os documentos são conferidos com os cadastros que já
 * existem e com as outras linhas do arquivo (A20). O navegador e a API chamam esta mesma função;
 * a gravação usa os `validos` dela.
 */
import { IMPORTACAO_MAX_CARACTERES, IMPORTACAO_MAX_LINHAS } from '../config/limites';
import { DEPARTAMENTOS } from '../config/departamentos';
import { DURACOES_PADRAO } from '../config/limites';
import { tim } from '../i18n/pt-BR/importacao';
import { t } from '../i18n/pt-BR';
import { esquemaMedico, type DadosMedico, type EntradaMedico } from '../schemas/medico';
import {
  esquemaPaciente,
  SEXOS,
  TIPOS_SANGUINEOS,
  type DadosPaciente,
  type EntradaPaciente,
} from '../schemas/paciente';
import type { Operadora } from '../types/convenio';
import type {
  LinhaImportacao,
  PreviaImportacao,
  ProblemaLinha,
  ResultadoImportacao,
  TipoImportacao,
} from '../types/importacao';
import type { Medico } from '../types/medico';
import { TIPOS_DOCUMENTO } from '../types/paciente';
import {
  chaveDocumento,
  normalizarNome,
  SEMELHANCA_MINIMA,
  sugerirDuplicados,
  type ParaComparar,
} from '../utils/documentos';
import { somenteDigitos } from '../utils/validacao';
import { COLUNAS, colunaDoCampo, DIAS_COLUNAS, type ColunaImportacao } from './colunas';
import { lerCsv, normalizarCabecalho } from './csv';

/** O que já está gravado e entra na conferência. */
export interface ContextoImportacao {
  /** Cadastros que podem repetir o documento ou a pessoa (A20). */
  pacientes: readonly ParaComparar[];
  medicos: readonly Pick<Medico, 'id' | 'crm' | 'email'>[];
  operadoras: readonly Operadora[];
}

export interface Valido<D> {
  linha: number;
  dados: D;
}

export type PreviaComDados =
  | (PreviaImportacao & { tipo: 'pacientes'; validos: Valido<DadosPaciente>[] })
  | (PreviaImportacao & { tipo: 'medicos'; validos: Valido<DadosMedico>[] });

/** Uma linha lida do arquivo: o número e o valor de cada coluna do modelo (por chave). */
interface LinhaLida {
  linha: number;
  valores: Record<string, string>;
}

const norm = normalizarCabecalho;

/** O apóstrofo que a exportação põe antes de `=`, `+`, `-` e `@` volta a sair. */
const limparCelula = (s: string) => {
  const v = s.trim();
  return /^'[=+\-@]/.test(v) ? v.slice(1) : v;
};

interface ArquivoLido {
  problema?: string;
  linhas: LinhaLida[];
  ignoradas: string[];
}

/** Lê o arquivo e liga cada coluna do cabeçalho a uma coluna do modelo. */
export function lerArquivo(tipo: TipoImportacao, texto: string): ArquivoLido {
  if (texto.length > IMPORTACAO_MAX_CARACTERES) {
    return { problema: tim.grandeDemais, linhas: [], ignoradas: [] };
  }
  const todas = lerCsv(texto);
  const iCab = todas.findIndex((l) => l.some((x) => x.trim() !== ''));
  if (iCab < 0) return { problema: tim.arquivoVazio, linhas: [], ignoradas: [] };

  const cols = COLUNAS[tipo];
  const porNome = new Map<string, ColunaImportacao>();
  for (const col of cols) {
    porNome.set(norm(col.rotulo), col);
    porNome.set(norm(col.chave), col);
  }
  const cabecalho = todas[iCab]!;
  const posicoes = new Map<string, number>();
  const ignoradas: string[] = [];
  cabecalho.forEach((nome, i) => {
    const col = porNome.get(norm(nome));
    if (col && !posicoes.has(col.chave)) posicoes.set(col.chave, i);
    else if (nome.trim()) ignoradas.push(nome.trim());
  });
  const faltam = cols.filter((x) => x.obrigatoria && !posicoes.has(x.chave)).map((x) => x.rotulo);
  if (faltam.length > 0) {
    return { problema: tim.faltamColunas(faltam), linhas: [], ignoradas };
  }

  const linhas: LinhaLida[] = [];
  for (let i = iCab + 1; i < todas.length; i++) {
    const celulas = todas[i]!;
    if (celulas.every((x) => x.trim() === '')) continue;
    const valores: Record<string, string> = {};
    for (const [chave, pos] of posicoes) valores[chave] = limparCelula(celulas[pos] ?? '');
    linhas.push({ linha: i + 1, valores });
  }
  if (linhas.length === 0) return { problema: tim.semDados, linhas, ignoradas };
  if (linhas.length > IMPORTACAO_MAX_LINHAS) {
    return {
      problema: tim.linhasDemais(IMPORTACAO_MAX_LINHAS, linhas.length),
      linhas: [],
      ignoradas,
    };
  }
  return { linhas, ignoradas };
}

// ───────────────────────── conversões ─────────────────────────

/** "15/03/1985", "15/3/1985" ou "1985-03-15" → "1985-03-15"; o resto passa como veio. */
export function dataDoCsv(valor: string): string {
  const v = valor.trim();
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  if (br) return `${br[3]}-${br[2]!.padStart(2, '0')}-${br[1]!.padStart(2, '0')}`;
  return v;
}

const SIM = new Set(['sim', 's', 'x', 'true', '1', 'yes']);

function sexoDoCsv(valor: string): string | undefined {
  if (!valor.trim()) return '';
  const v = norm(valor);
  if (v === 'f') return 'feminino';
  if (v === 'm') return 'masculino';
  for (const s of SEXOS) {
    if (norm(s) === v || norm(t.pacientes.sexos[s]) === v) return s;
  }
  if (v === 'naoinformado' || v === 'naoinformar') return 'nao_informado';
  return undefined;
}

function tipoDocumentoDoCsv(valor: string) {
  if (!valor.trim()) return null;
  const v = norm(valor);
  for (const tipo of TIPOS_DOCUMENTO) {
    if (norm(tipo) === v || norm(t.identificacao.tipos[tipo]) === v) return tipo;
  }
  if (v === 'crnm') return 'rne' as const;
  return undefined;
}

/**
 * A20 sem comparar com todos: a distância de edição é pelo menos a diferença de tamanho, então
 * nomes de tamanhos muito diferentes nunca chegam a 85% (`SEMELHANCA_MINIMA`).
 */
function parecido(alvo: ParaComparar, lista: readonly ParaComparar[]): ParaComparar | undefined {
  const tam = (s?: string) => (s ? normalizarNome(s).length : 0);
  const meus = [tam(alvo.nome), tam(alvo.nomeSocial)].filter(Boolean);
  const perto = (a: number, b: number) => Math.min(a, b) / Math.max(a, b) >= SEMELHANCA_MINIMA;
  const filtrados = lista.filter((p) =>
    [tam(p.nome), tam(p.nomeSocial)].some((x) => x > 0 && meus.some((m) => perto(m, x))),
  );
  if (filtrados.length === 0) return undefined;
  const s = sugerirDuplicados(alvo, filtrados).find((x) => x.motivo === 'nome_nascimento');
  return s ? filtrados.find((p) => p.id === s.pacienteId) : undefined;
}

const nomeExibido = (p: Pick<ParaComparar, 'nome' | 'nomeSocial'>) => p.nomeSocial || p.nome;

/** Os erros do zod, um por coluna (o primeiro). */
function errosDoEsquema(
  tipo: TipoImportacao,
  issues: readonly { path: PropertyKey[]; message: string }[],
): ProblemaLinha[] {
  const erros: ProblemaLinha[] = [];
  const vistas = new Set<string>();
  for (const i of issues) {
    const caminho = i.path.map(String).join('.');
    const coluna = colunaDoCampo(tipo, caminho) ?? tim.disponibilidade;
    if (vistas.has(coluna)) continue;
    vistas.add(coluna);
    erros.push({ coluna, mensagem: i.message });
  }
  return erros;
}

const rotulo = (tipo: TipoImportacao, chave: string) =>
  COLUNAS[tipo].find((x) => x.chave === chave)!.rotulo;

// ───────────────────────── pacientes ─────────────────────────

interface ConvenioLido {
  convenio: EntradaPaciente['convenio'];
  erro?: ProblemaLinha;
  aviso?: ProblemaLinha;
}

function convenioDoCsv(v: Record<string, string>, operadoras: readonly Operadora[]): ConvenioLido {
  const nome = (v.convenio ?? '').trim();
  if (!nome || norm(nome) === norm(tim.particular)) return { convenio: { tipo: 'particular' } };
  const base = {
    tipo: 'convenio' as const,
    nome,
    carteirinha: v.carteirinha ?? '',
    validade: dataDoCsv(v.validadeCarteirinha ?? ''),
  };
  const op = operadoras.find((o) => o.ativa && norm(o.nome) === norm(nome));
  if (!op) {
    return {
      convenio: base,
      aviso: { coluna: rotulo('pacientes', 'convenio'), mensagem: tim.operadoraNaoCadastrada },
    };
  }
  const ativos = op.planos.filter((p) => p.ativo);
  const nomePlano = (v.plano ?? '').trim();
  const plano = nomePlano
    ? ativos.find((p) => norm(p.nome) === norm(nomePlano))
    : ativos.length === 1
      ? ativos[0]
      : undefined;
  const colPlano = rotulo('pacientes', 'plano');
  if (!plano) {
    return {
      convenio: { ...base, nome: op.nome },
      erro: {
        coluna: colPlano,
        mensagem: nomePlano ? tim.planoNaoEncontrado(op.nome) : tim.planoObrigatorio(op.nome),
      },
    };
  }
  return { convenio: { ...base, nome: op.nome, operadoraId: op.id, planoId: plano.id } };
}

function entradaPaciente(
  v: Record<string, string>,
  operadoras: readonly Operadora[],
): { entrada: EntradaPaciente; erros: ProblemaLinha[]; avisos: ProblemaLinha[] } {
  const erros: ProblemaLinha[] = [];
  const avisos: ProblemaLinha[] = [];
  const r = (chave: string) => rotulo('pacientes', chave);

  const sexo = sexoDoCsv(v.sexo ?? '');
  if (sexo === undefined) erros.push({ coluna: r('sexo'), mensagem: tim.sexoInvalido });

  const cpf = (v.cpf ?? '').trim();
  const tipoDoc = tipoDocumentoDoCsv(v.tipoDocumento ?? '');
  if (tipoDoc === undefined) {
    erros.push({ coluna: r('tipoDocumento'), mensagem: tim.tipoDocumentoInvalido });
  }
  const numeroDoc = (v.numeroDocumento ?? '').trim();
  // Sem CPF: vale o outro documento (tipo e número); sem nenhum dos dois, a linha não entra
  // (quem chega sem documento é cadastrado na recepção, R-P9).
  if (!cpf && tipoDoc === null) {
    erros.push(
      numeroDoc
        ? { coluna: r('tipoDocumento'), mensagem: tim.tipoDocumentoInvalido }
        : { coluna: r('cpf'), mensagem: tim.semDocumento },
    );
  }

  const conv = convenioDoCsv(v, operadoras);
  if (conv.erro) erros.push(conv.erro);
  if (conv.aviso) avisos.push(conv.aviso);

  const tipoSanguineo = (v.tipoSanguineo ?? '').replace(/\s+/g, '').toUpperCase();
  const entrada = {
    nome: v.nome ?? '',
    nomeSocial: v.nomeSocial ?? '',
    identificacao: cpf ? 'cpf' : tipoDoc || 'cpf',
    cpf,
    documento:
      !cpf && tipoDoc
        ? { tipo: tipoDoc, numero: numeroDoc, paisEmissor: v.paisEmissor ?? '' }
        : undefined,
    dataNascimento: dataDoCsv(v.dataNascimento ?? ''),
    sexo: sexo ?? '',
    telefone: v.telefone ?? '',
    email: v.email ?? '',
    endereco: {
      cep: v.cep ?? '',
      logradouro: v.logradouro ?? '',
      numero: v.numero ?? '',
      complemento: v.complemento ?? '',
      bairro: v.bairro ?? '',
      cidade: v.cidade ?? '',
      uf: (v.uf ?? '').toUpperCase(),
    },
    convenio: conv.convenio,
    responsavel: {
      nome: v.responsavelNome ?? '',
      cpf: v.responsavelCpf ?? '',
      parentesco: v.responsavelParentesco ?? '',
      telefone: v.responsavelTelefone ?? '',
    },
    tipoSanguineo: (TIPOS_SANGUINEOS as readonly string[]).includes(tipoSanguineo)
      ? tipoSanguineo
      : (v.tipoSanguineo ?? ''),
    observacoes: v.observacoes ?? '',
    consentimentoLgpd: SIM.has(norm(v.consentimentoLgpd ?? '')),
  } as unknown as EntradaPaciente;
  return { entrada, erros, avisos };
}

function previaPacientes(
  arquivo: ArquivoLido,
  ctx: ContextoImportacao,
): { linhas: LinhaImportacao[]; validos: Valido<DadosPaciente>[] } {
  // Índices do que já existe: documento (CPF ou tipo + número) e data de nascimento (A20).
  const porCpf = new Map<string, ParaComparar>();
  const porDoc = new Map<string, ParaComparar>();
  const porData = new Map<string, ParaComparar[]>();
  for (const p of ctx.pacientes) {
    if (p.unidoA) continue;
    if (p.cpf) porCpf.set(p.cpf, p);
    if (p.documento) porDoc.set(chaveDocumento(p.documento), p);
    porData.set(p.dataNascimento, [...(porData.get(p.dataNascimento) ?? []), p]);
  }
  // As linhas válidas já vistas no arquivo (para os repetidos dentro dele).
  const docNoArquivo = new Map<string, number>();
  const dataNoArquivo = new Map<string, ParaComparar[]>();

  const linhas: LinhaImportacao[] = [];
  const validos: Valido<DadosPaciente>[] = [];
  for (const { linha, valores } of arquivo.linhas) {
    const { entrada, erros, avisos } = entradaPaciente(valores, ctx.operadoras);
    const r = esquemaPaciente.safeParse(entrada);
    if (!r.success) {
      const jaTem = new Set(erros.map((e) => e.coluna));
      erros.push(
        ...errosDoEsquema('pacientes', r.error.issues).filter((e) => !jaTem.has(e.coluna)),
      );
    }
    const nome = (valores.nome ?? '').trim();
    if (r.success && erros.length === 0) {
      const d = r.data;
      const colDoc = rotulo('pacientes', d.cpf ? 'cpf' : 'numeroDocumento');
      const chave = d.cpf ? `cpf:${d.cpf}` : d.documento ? chaveDocumento(d.documento) : undefined;
      const existente = d.cpf ? porCpf.get(d.cpf) : d.documento ? porDoc.get(chave!) : undefined;
      if (existente) {
        erros.push({ coluna: colDoc, mensagem: tim.documentoJaCadastrado(nomeExibido(existente)) });
      } else if (chave && docNoArquivo.has(chave)) {
        erros.push({ coluna: colDoc, mensagem: tim.documentoRepetido(docNoArquivo.get(chave)!) });
      }
      if (erros.length === 0) {
        const alvo: ParaComparar = {
          id: `linha-${linha}`,
          nome: d.nome,
          nomeSocial: d.nomeSocial,
          cpf: d.cpf,
          documento: d.documento,
          dataNascimento: d.dataNascimento,
          ativo: true,
        };
        const ja = parecido(alvo, porData.get(d.dataNascimento) ?? []);
        if (ja) avisos.push({ mensagem: tim.possivelDuplicado(nomeExibido(ja)) });
        const mesmaData = dataNoArquivo.get(d.dataNascimento) ?? [];
        const noArquivo = parecido(alvo, mesmaData);
        if (noArquivo) {
          avisos.push({ mensagem: tim.possivelDuplicadoLinha(Number(noArquivo.id.slice(6))) });
        }
        if (chave) docNoArquivo.set(chave, linha);
        dataNoArquivo.set(d.dataNascimento, [...mesmaData, alvo]);
        validos.push({ linha, dados: d });
      }
    }
    linhas.push({ linha, nome, valida: erros.length === 0, erros, avisos });
  }
  return { linhas, validos };
}

// ───────────────────────── médicos ─────────────────────────

const HORARIO = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;

/** "08:00-12:00 14:00-18:00" → janelas; `null` se algum pedaço não está no formato. */
export function janelasDoCsv(valor: string): { inicio: string; fim: string }[] | null {
  const v = valor.trim();
  if (!v) return [];
  const pedacos = v
    .replace(/\s*-\s*/g, '-')
    .split(/[\s|/,]+/)
    .filter(Boolean);
  const janelas: { inicio: string; fim: string }[] = [];
  for (const p of pedacos) {
    const m = HORARIO.exec(p);
    if (!m) return null;
    janelas.push({
      inicio: `${m[1]!.padStart(2, '0')}:${m[2]}`,
      fim: `${m[3]!.padStart(2, '0')}:${m[4]}`,
    });
  }
  return janelas;
}

function entradaMedico(v: Record<string, string>): {
  entrada: EntradaMedico;
  erros: ProblemaLinha[];
} {
  const erros: ProblemaLinha[] = [];
  const r = (chave: string) => rotulo('medicos', chave);

  const trat = norm(v.tratamento ?? '');
  const tratamento = trat === 'dr' ? 'Dr.' : trat === 'dra' ? 'Dra.' : undefined;
  if (!tratamento) erros.push({ coluna: r('tratamento'), mensagem: tim.tratamentoInvalido });

  const dep = norm(v.departamento ?? '');
  const departamento = DEPARTAMENTOS.find((d) => norm(d.id) === dep || norm(d.nome) === dep);
  if (!departamento) {
    erros.push({
      coluna: r('departamento'),
      mensagem: tim.departamentoInvalido(DEPARTAMENTOS.map((d) => d.nome).join(', ')),
    });
  }

  const duracao = Number((v.duracao ?? '').trim());
  if (!(DURACOES_PADRAO as readonly number[]).includes(duracao)) {
    erros.push({
      coluna: r('duracao'),
      mensagem: tim.duracaoInvalida(DURACOES_PADRAO.join(', ').replace(/, (\d+)$/, ' ou $1')),
    });
  }

  const semana = DIAS_COLUNAS.map((dia) => {
    const j = janelasDoCsv(v[dia] ?? '');
    if (j === null) erros.push({ coluna: r(dia), mensagem: tim.horarioInvalido });
    return j ?? [];
  });

  const entrada = {
    nome: v.nome ?? '',
    tratamento: tratamento ?? '',
    crm: { numero: v.crm ?? '', uf: (v.ufCrm ?? '').toUpperCase() },
    departamentoId: departamento?.id ?? '',
    telefone: v.telefone ?? '',
    email: v.email ?? '',
    disponibilidade: { semana, duracaoPadraoMin: duracao || undefined },
  } as unknown as EntradaMedico;
  return { entrada, erros };
}

function previaMedicos(
  arquivo: ArquivoLido,
  ctx: ContextoImportacao,
): { linhas: LinhaImportacao[]; validos: Valido<DadosMedico>[] } {
  const crmDe = (crm: { numero: string; uf: string }) => `${somenteDigitos(crm.numero)}/${crm.uf}`;
  const crms = new Set(ctx.medicos.map((m) => crmDe(m.crm)));
  const emails = new Set(ctx.medicos.map((m) => m.email.trim().toLowerCase()));
  const crmNoArquivo = new Map<string, number>();
  const emailNoArquivo = new Map<string, number>();

  const linhas: LinhaImportacao[] = [];
  const validos: Valido<DadosMedico>[] = [];
  for (const { linha, valores } of arquivo.linhas) {
    const { entrada, erros } = entradaMedico(valores);
    const r = esquemaMedico.safeParse(entrada);
    if (!r.success) {
      const jaTem = new Set(erros.map((e) => e.coluna));
      erros.push(...errosDoEsquema('medicos', r.error.issues).filter((e) => !jaTem.has(e.coluna)));
    }
    if (r.success && erros.length === 0) {
      const d = r.data;
      const crm = crmDe(d.crm);
      const colCrm = rotulo('medicos', 'crm');
      const colEmail = rotulo('medicos', 'email');
      if (crms.has(crm)) erros.push({ coluna: colCrm, mensagem: tim.crmJaCadastrado });
      else if (crmNoArquivo.has(crm)) {
        erros.push({ coluna: colCrm, mensagem: tim.crmRepetido(crmNoArquivo.get(crm)!) });
      }
      if (emails.has(d.email)) erros.push({ coluna: colEmail, mensagem: tim.emailJaCadastrado });
      else if (emailNoArquivo.has(d.email)) {
        erros.push({ coluna: colEmail, mensagem: tim.emailRepetido(emailNoArquivo.get(d.email)!) });
      }
      if (erros.length === 0) {
        crmNoArquivo.set(crm, linha);
        emailNoArquivo.set(d.email, linha);
        validos.push({ linha, dados: d });
      }
    }
    linhas.push({
      linha,
      nome: (valores.nome ?? '').trim(),
      valida: erros.length === 0,
      erros,
      avisos: [],
    });
  }
  return { linhas, validos };
}

// ───────────────────────── entrada ─────────────────────────

/** D50: a pré-visualização, com os dados das linhas válidas (para gravar). */
export function previaImportacao(
  tipo: TipoImportacao,
  texto: string,
  ctx: ContextoImportacao,
): PreviaComDados {
  const arquivo = lerArquivo(tipo, texto);
  const base = { colunasIgnoradas: arquivo.ignoradas };
  if (arquivo.problema) {
    return {
      tipo,
      total: 0,
      validas: 0,
      invalidas: 0,
      problemaArquivo: arquivo.problema,
      ...base,
      linhas: [],
      validos: [],
    } as PreviaComDados;
  }
  const r = tipo === 'pacientes' ? previaPacientes(arquivo, ctx) : previaMedicos(arquivo, ctx);
  return {
    tipo,
    total: r.linhas.length,
    validas: r.validos.length,
    invalidas: r.linhas.length - r.validos.length,
    ...base,
    linhas: r.linhas,
    validos: r.validos,
  } as PreviaComDados;
}

/** O que sai para a tela (sem os dados normalizados). */
export function semDados(p: PreviaComDados): PreviaImportacao {
  const { validos: _validos, ...resto } = p;
  return resto;
}

/**
 * Depois de gravar: as linhas que falharam na gravação (ex.: o mesmo CPF gravado por outra pessoa
 * entre a pré-visualização e a importação) passam a ter o erro.
 */
export function resultadoImportacao(
  previa: PreviaImportacao,
  falhas: ReadonlyMap<number, ProblemaLinha>,
): ResultadoImportacao {
  const linhas = previa.linhas.map((l) => {
    const f = falhas.get(l.linha);
    return f ? { ...l, valida: false, erros: [...l.erros, f] } : l;
  });
  const validas = linhas.filter((l) => l.valida).length;
  return {
    ...previa,
    linhas,
    validas,
    invalidas: linhas.length - validas,
    importadas: validas,
  };
}
