/**
 * Fase 30 (BL-04.2, D33) — Criptografia de campo: CPF, documentos, telefone e e-mail ficam
 * cifrados no banco. Uma cópia do banco (backup, exportação, acesso indevido) não expõe esses
 * identificadores sem a chave, que mora no Cloud KMS (`chaves.ts`).
 *
 * - **AES-256-GCM com IV sintético** (o IV é um HMAC do campo e do valor): o mesmo valor dá o
 *   mesmo texto cifrado. Assim a auditoria não registra "mudou" quando nada mudou, e a unidade de
 *   trabalho (Fase 26) continua comparando linhas. O nome do campo entra como dado autenticado:
 *   um valor copiado de outro campo não decifra.
 * - **Índice cego** (HMAC com chave própria, sobre o valor normalizado): busca exata por CPF ou
 *   telefone e unicidade de CPF (pacientes) e de e-mail (médicos), sem decifrar nada.
 * - As três chaves (cifra, IV e índice) saem da chave mestra por HKDF.
 *
 * Formato: `enc:v1:<base64url(iv | cifrado | etiqueta)>`. Valor sem o prefixo é texto aberto
 * (dados de antes da migração): volta como está, até `cifrar-dados` passar por ele.
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync } from 'node:crypto';

export const PREFIXO = 'enc:v1:';
const TAMANHO_IV = 12;
const TAMANHO_ETIQUETA = 16;

interface Chaves {
  cifra: Buffer;
  iv: Buffer;
  indice: Buffer;
  /** Usando a chave de desenvolvimento (sem `CHAVE_DADOS` nem KMS)? */
  desenvolvimento: boolean;
}

const derivar = (mestra: Buffer, uso: string) =>
  Buffer.from(hkdfSync('sha256', mestra, Buffer.alloc(0), `medicore/${uso}`, 32));

/**
 * Chave dos ambientes sem dados reais (desenvolvimento, testes). Fixa e pública de propósito:
 * homologação, demonstração e produção não sobem sem uma chave de verdade (`config.ts`).
 */
const MESTRA_DESENVOLVIMENTO = createHash('sha256')
  .update('medicore: chave de desenvolvimento, nunca para dados reais')
  .digest();

let chaves: Chaves | undefined;

function montar(mestra: Buffer, desenvolvimento: boolean): Chaves {
  if (mestra.length !== 32) throw new Error('A chave de dados precisa ter 32 bytes.');
  return {
    cifra: derivar(mestra, 'cifra'),
    iv: derivar(mestra, 'iv'),
    indice: derivar(mestra, 'indice'),
    desenvolvimento,
  };
}

/** Define a chave mestra (32 bytes), na subida da API ou de um comando. */
export function definirChaveMestra(mestra: Buffer): void {
  chaves = montar(mestra, false);
}

/** Volta para a chave de desenvolvimento (testes). */
export function usarChaveDeDesenvolvimento(): void {
  chaves = montar(MESTRA_DESENVOLVIMENTO, true);
}

const atuais = (): Chaves => (chaves ??= montar(MESTRA_DESENVOLVIMENTO, true));

export const usandoChaveDeDesenvolvimento = () => atuais().desenvolvimento;

export const estaCifrado = (valor: unknown): valor is string =>
  typeof valor === 'string' && valor.startsWith(PREFIXO);

/** Cifra `texto` para o campo `contexto` (ex.: `pacientes.cpf`). Já cifrado: volta como está. */
export function cifrar(texto: string, contexto: string): string {
  if (estaCifrado(texto)) return texto;
  const k = atuais();
  const iv = createHmac('sha256', k.iv)
    .update(contexto)
    .update('\0')
    .update(texto)
    .digest()
    .subarray(0, TAMANHO_IV);
  const c = createCipheriv('aes-256-gcm', k.cifra, iv);
  c.setAAD(Buffer.from(contexto));
  const corpo = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return PREFIXO + Buffer.concat([iv, corpo, c.getAuthTag()]).toString('base64url');
}

export class ErroDecifrar extends Error {
  constructor(contexto: string) {
    super(`Não foi possível decifrar ${contexto} (chave errada ou valor adulterado).`);
    this.name = 'ErroDecifrar';
  }
}

/** Decifra; texto aberto (de antes da migração) volta como está. */
export function decifrar(valor: string, contexto: string): string {
  if (!estaCifrado(valor)) return valor;
  const bruto = Buffer.from(valor.slice(PREFIXO.length), 'base64url');
  if (bruto.length < TAMANHO_IV + TAMANHO_ETIQUETA) throw new ErroDecifrar(contexto);
  const iv = bruto.subarray(0, TAMANHO_IV);
  const etiqueta = bruto.subarray(bruto.length - TAMANHO_ETIQUETA);
  const corpo = bruto.subarray(TAMANHO_IV, bruto.length - TAMANHO_ETIQUETA);
  try {
    const d = createDecipheriv('aes-256-gcm', atuais().cifra, iv);
    d.setAAD(Buffer.from(contexto));
    d.setAuthTag(etiqueta);
    return Buffer.concat([d.update(corpo), d.final()]).toString('utf8');
  } catch {
    throw new ErroDecifrar(contexto);
  }
}

/** Índice cego do valor já normalizado (hex, 64 caracteres). */
export function indiceCego(valorNormalizado: string, contexto: string): string {
  return createHmac('sha256', atuais().indice)
    .update(contexto)
    .update('\0')
    .update(valorNormalizado)
    .digest('hex');
}
