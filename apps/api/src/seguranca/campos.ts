/**
 * Fase 30 (BL-04.2) — Quais campos são cifrados e quais têm índice cego (busca exata e
 * unicidade). É o único lugar que diz isso: a conversão linha ↔ domínio (`banco/conversao.ts`)
 * cifra ao gravar e decifra ao ler, para cadastros, operações, semeadura e rotas de teste.
 *
 * Fora do escopo, de propósito: o e-mail dos usuários (é o login da equipe e precisa ser buscado
 * a cada entrada; o banco já é cifrado em repouso pelo Cloud SQL).
 */
import { cifrar, decifrar, indiceCego } from './cifra';

const digitos = (v: string) => v.replace(/\D/g, '');
const minusculo = (v: string) => v.trim().toLowerCase();

interface Campo {
  /** Coluna do índice cego e como normalizar o valor antes do HMAC. */
  indice?: { coluna: string; normalizar: (v: string) => string };
  /** Campo JSON: cifra só estes campos de dentro. */
  aninhados?: readonly string[];
  /**
   * Campo JSON com índice cego (Fase 32): o texto indexado sai do objeto aberto
   * (ex.: o documento indexa "tipo:número").
   */
  chaveDoIndice?: (aberto: Record<string, unknown>) => string;
}

export const CAMPOS_CIFRADOS: Record<string, Record<string, Campo>> = {
  pacientes: {
    cpf: { indice: { coluna: 'cpfHash', normalizar: digitos } },
    telefone: { indice: { coluna: 'telefoneHash', normalizar: digitos } },
    email: {},
    // Fase 32 (R-ID1): o número do documento vai cifrado; o índice é de "tipo:número".
    documento: {
      aninhados: ['numero'],
      indice: { coluna: 'documentoHash', normalizar: (v) => v },
      chaveDoIndice: (d) => `${String(d.tipo)}:${String(d.numero)}`,
    },
    responsavel: { aninhados: ['cpf', 'telefone'] },
    contatoEmergencia: { aninhados: ['telefone'] },
  },
  medicos: {
    telefone: { indice: { coluna: 'telefoneHash', normalizar: digitos } },
    email: { indice: { coluna: 'emailHash', normalizar: minusculo } },
  },
  // Fase 39 (BL-51.1): o telefone do próprio usuário. O e-mail não (é o login, D29).
  usuarios: {
    telefone: {},
  },
};

/** As colunas de índice de cada tabela (existem só no banco). */
export const COLUNAS_DE_INDICE: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries(CAMPOS_CIFRADOS).map(([tabela, campos]) => [
    tabela,
    Object.values(campos).flatMap((c) => (c.indice ? [c.indice.coluna] : [])),
  ]),
);

const ehObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function transformarAninhado(
  valor: Record<string, unknown>,
  nomes: readonly string[],
  contexto: string,
  fn: (texto: string, contexto: string) => string,
) {
  const copia = { ...valor };
  for (const n of nomes) {
    if (typeof copia[n] === 'string') copia[n] = fn(copia[n] as string, `${contexto}.${n}`);
  }
  return copia;
}

/**
 * Domínio → banco: cifra os campos presentes e preenche os índices. Serve para a linha inteira e
 * para uma alteração parcial (só os campos que vieram). Campo apagado (`undefined`/`null`) apaga
 * o índice também.
 */
export function cifrarLinha<T extends Record<string, unknown>>(tabela: string, linha: T): T {
  const campos = CAMPOS_CIFRADOS[tabela];
  if (!campos) return linha;
  const copia: Record<string, unknown> = { ...linha };
  for (const [nome, campo] of Object.entries(campos)) {
    if (!(nome in copia)) continue;
    const valor = copia[nome];
    const contexto = `${tabela}.${nome}`;
    if (valor === undefined || valor === null) {
      if (campo.indice) copia[campo.indice.coluna] = null;
      continue;
    }
    if (campo.aninhados) {
      if (ehObjeto(valor)) {
        const aberto = transformarAninhado(valor, campo.aninhados, contexto, decifrar);
        copia[nome] = transformarAninhado(aberto, campo.aninhados, contexto, cifrar);
        if (campo.indice && campo.chaveDoIndice) {
          copia[campo.indice.coluna] = indiceCego(
            campo.indice.normalizar(campo.chaveDoIndice(aberto)),
            contexto,
          );
        }
      }
      continue;
    }
    if (typeof valor !== 'string') continue;
    const aberto = decifrar(valor, contexto);
    copia[nome] = cifrar(aberto, contexto);
    if (campo.indice) {
      copia[campo.indice.coluna] = indiceCego(campo.indice.normalizar(aberto), contexto);
    }
  }
  return copia as T;
}

/** Banco → domínio: decifra e tira as colunas de índice. */
export function decifrarLinha<T extends Record<string, unknown>>(tabela: string, linha: T): T {
  const campos = CAMPOS_CIFRADOS[tabela];
  if (!campos) return linha;
  const copia: Record<string, unknown> = { ...linha };
  for (const [nome, campo] of Object.entries(campos)) {
    const valor = copia[nome];
    const contexto = `${tabela}.${nome}`;
    if (campo.aninhados) {
      if (ehObjeto(valor))
        copia[nome] = transformarAninhado(valor, campo.aninhados, contexto, decifrar);
    } else if (typeof valor === 'string') {
      copia[nome] = decifrar(valor, contexto);
    }
    if (campo.indice) delete copia[campo.indice.coluna];
  }
  return copia as T;
}

/** O índice cego para buscar `valor` no campo (ex.: `indicePara('pacientes', 'cpf', '529…')`). */
export function indicePara(tabela: string, nome: string, valor: string): string {
  const campo = CAMPOS_CIFRADOS[tabela]?.[nome];
  if (!campo?.indice) throw new Error(`${tabela}.${nome} não tem índice cego.`);
  return indiceCego(campo.indice.normalizar(valor), `${tabela}.${nome}`);
}

/** Decifra um campo solto (consultas que leem só algumas colunas). */
export const decifrarCampo = (tabela: string, nome: string, valor: string) =>
  decifrar(valor, `${tabela}.${nome}`);
