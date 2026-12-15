/**
 * Fase 39 (BL-51) — "Meu perfil": o próprio usuário muda os seus dados, a foto, a senha, o segundo
 * fator, as sessões abertas e as preferências.
 *
 * Regras:
 * - BL-51.1: nome de exibição e telefone; nome do cadastro e e-mail só pelo Administrador;
 * - BL-51.2 (R-AU1): a senha atual confere (os erros contam no bloqueio do R-AU3); a nova segue as
 *   regras do convite e não pode ser igual; as outras sessões são encerradas, esta continua;
 * - BL-51.3: ativar, trocar ou (se o perfil não exigir, R-AU2) desligar o MFA e gerar códigos novos
 *   pedem a senha; o segredo novo só vale depois do primeiro código (o anterior continua até lá);
 *   a lista mostra as sessões ativas com o dispositivo; a atual não se encerra por ela;
 * - BL-51.4: as preferências ficam na conta (valem em outro navegador);
 * - conta de demonstração: sem senha nem MFA para trocar.
 */
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import { normalizarPreferencias, type Preferencias } from '@medicore/dominio/config/preferencias';
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '@medicore/dominio/erros';
import { ta } from '@medicore/dominio/i18n/pt-BR/acesso';
import { tpf } from '@medicore/dominio/i18n/pt-BR/perfil';
import { exigeMfa } from '@medicore/dominio/permissoes';
import type { PerfilUsuario, SessaoAberta } from '@medicore/dominio/types';
import { gerarId } from '@medicore/dominio/utils/id';
import { agora } from '@medicore/dominio/utils/relogio';
import { and, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import QRCode from 'qrcode';
import type { Banco } from '../banco/conexao';
import { deLinha, paraGravar } from '../banco/conversao';
import {
  codigosRecuperacao,
  mfaPendentes,
  sessoes,
  usuarios,
  usuariosFotos,
} from '../banco/esquema';
import {
  hashSenha,
  normalizarCodigoRecuperacao,
  novoSegredoTotp,
  novosCodigosRecuperacao,
  problemaDaSenha,
  resumoToken,
  senhaConfere,
  totpConfere,
  uriTotp,
} from './segredos';
import {
  conferirBloqueio,
  emailNormal,
  INATIVIDADE_MS,
  limparFalhas,
  registrarFalha,
  type LinhaUsuario,
  type Sessao,
} from './servico';

/** O segredo novo do MFA espera o primeiro código por 10 min. */
export const VALIDADE_MFA_PENDENTE_MS = 10 * 60_000;
/** A foto, já reduzida, não passa disto (o arquivo escolhido pode ter até 1 MB). */
export const FOTO_MAX_BYTES = 200_000;

const momento = () => agora().toISOString();

async function linhaDoUsuario(banco: Banco, id: string): Promise<LinhaUsuario> {
  const [u] = await banco.select().from(usuarios).where(eq(usuarios.id, id));
  if (!u) throw new ErroNaoEncontrado(tpf.falha);
  return deLinha<LinhaUsuario>(usuarios, u as never);
}

/** BL-51.1: o perfil da própria conta. */
export async function obterPerfil(banco: Banco, sessao: Sessao): Promise<PerfilUsuario> {
  const u = await linhaDoUsuario(banco, sessao.usuario.id);
  const [{ n }] = (await banco
    .select({ n: sql<number>`count(*)::int` })
    .from(codigosRecuperacao)
    .where(and(eq(codigosRecuperacao.usuarioId, u.id), isNull(codigosRecuperacao.usadoEm)))) as [
    { n: number },
  ];
  return {
    id: u.id,
    nome: u.nome,
    ...(u.nomeExibicao ? { nomeExibicao: u.nomeExibicao } : {}),
    email: u.email,
    ...(u.telefone ? { telefone: u.telefone } : {}),
    ...(u.fotoEm ? { fotoEm: new Date(u.fotoEm).toISOString() } : {}),
    perfis: sessao.usuario.perfis,
    mfaAtivo: u.mfaAtivo,
    mfaExigido: exigeMfa(sessao.usuario.perfis),
    codigosRestantes: u.mfaAtivo ? n : 0,
    demonstracao: u.demonstracao,
    preferencias: normalizarPreferencias(u.preferencias),
  };
}

/** BL-51.1: nome de exibição e telefone (em branco apaga). */
export async function editarPerfil(
  banco: Banco,
  sessao: Sessao,
  entrada: { nomeExibicao: string | null; telefone: string | null },
): Promise<PerfilUsuario> {
  await banco
    .update(usuarios)
    .set(paraGravar(usuarios, { nomeExibicao: entrada.nomeExibicao, telefone: entrada.telefone }))
    .where(eq(usuarios.id, sessao.usuario.id));
  return obterPerfil(banco, sessao);
}

// ─────────── foto ───────────

const ASSINATURAS: Record<string, (b: Buffer) => boolean> = {
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) =>
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (b) =>
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP',
};

/** Confere o tipo declarado contra os primeiros bytes e o tamanho. */
function conferirFoto(dataUrl: string): void {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  const bytes = m ? Buffer.from(m[2]!, 'base64') : null;
  if (
    !m ||
    !bytes ||
    bytes.length === 0 ||
    bytes.length > FOTO_MAX_BYTES ||
    !ASSINATURAS[m[1]!]!(bytes)
  ) {
    throw new ErroValidacao({ foto: tpf.foto.invalida });
  }
}

export async function trocarFoto(banco: Banco, sessao: Sessao, foto: string) {
  conferirFoto(foto);
  const em = momento();
  await banco.transaction(async (tx) => {
    await tx
      .insert(usuariosFotos)
      .values({ usuarioId: sessao.usuario.id, foto, atualizadaEm: em })
      .onConflictDoUpdate({ target: usuariosFotos.usuarioId, set: { foto, atualizadaEm: em } });
    await tx.update(usuarios).set({ fotoEm: em }).where(eq(usuarios.id, sessao.usuario.id));
  });
  return obterPerfil(banco, sessao);
}

export async function removerFoto(banco: Banco, sessao: Sessao) {
  await banco.transaction(async (tx) => {
    await tx.delete(usuariosFotos).where(eq(usuariosFotos.usuarioId, sessao.usuario.id));
    await tx.update(usuarios).set({ fotoEm: null }).where(eq(usuarios.id, sessao.usuario.id));
  });
  return obterPerfil(banco, sessao);
}

/** A imagem da foto (o cabeçalho a mostra no lugar das iniciais). */
export async function lerFoto(
  banco: Banco,
  usuarioId: string,
): Promise<{ tipo: string; bytes: Buffer } | null> {
  const [f] = await banco
    .select({ foto: usuariosFotos.foto })
    .from(usuariosFotos)
    .where(eq(usuariosFotos.usuarioId, usuarioId));
  const m = f && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(f.foto);
  return m ? { tipo: m[1]!, bytes: Buffer.from(m[2]!, 'base64') } : null;
}

// ─────────── senha (BL-51.2) ───────────

/**
 * Confere a senha atual antes das mudanças de segurança. Os erros contam no bloqueio por e-mail
 * (R-AU3): a sessão aberta não vira um jeito de adivinhar a senha.
 */
async function conferirSenhaAtual(banco: Banco, sessao: Sessao, senha: string) {
  const u = await linhaDoUsuario(banco, sessao.usuario.id);
  if (u.demonstracao || !u.senhaHash) {
    throw new ErroConflito('transicao_invalida', tpf.demonstracao);
  }
  const email = emailNormal(u.email);
  await conferirBloqueio(banco, email);
  if (!(await senhaConfere(u.senhaHash, senha))) {
    await registrarFalha(banco, email);
    throw new ErroConflito('codigo_incorreto', tpf.senha.incorreta, { campo: 'senhaAtual' });
  }
  await limparFalhas(banco, email);
  return u;
}

/**
 * Fase 48 (D51) — A assinatura da prescrição: a senha e, com o segundo fator ativo, o código do
 * aplicativo autenticador. Os erros contam no bloqueio do e-mail (R-AU3), como na troca de senha.
 * Conta de demonstração (só nos ambientes de demonstração e teste) não tem senha: assina com a
 * confirmação na tela.
 */
export async function conferirAssinatura(
  banco: Banco,
  sessao: Sessao,
  dados: { senha?: string; codigo?: string } = {},
): Promise<void> {
  const u = await linhaDoUsuario(banco, sessao.usuario.id);
  if (u.demonstracao || !u.senhaHash) return;
  const email = emailNormal(u.email);
  await conferirBloqueio(banco, email);
  if (!dados.senha || !(await senhaConfere(u.senhaHash, dados.senha))) {
    await registrarFalha(banco, email);
    throw new ErroConflito('assinatura_invalida', tpr.regras.senhaIncorreta, { campo: 'senha' });
  }
  if (u.mfaAtivo) {
    const codigo = dados.codigo?.trim() ?? '';
    if (!u.mfaSegredo || !totpConfere(u.mfaSegredo, codigo, agora().getTime())) {
      await registrarFalha(banco, email);
      throw new ErroConflito('assinatura_invalida', tpr.regras.codigoIncorreto, {
        campo: 'codigo',
      });
    }
  }
  await limparFalhas(banco, email);
}

/** Encerra as outras sessões ativas da conta (a atual continua). Devolve quantas. */
async function encerrarOutras(banco: Banco, sessao: Sessao): Promise<number> {
  const r = await banco
    .update(sessoes)
    .set({ encerradaEm: momento() })
    .where(
      and(
        eq(sessoes.usuarioId, sessao.usuario.id),
        ne(sessoes.id, sessao.id),
        isNull(sessoes.encerradaEm),
      ),
    )
    .returning({ id: sessoes.id, etapa: sessoes.etapa });
  return r.filter((x) => x.etapa === 'ativa').length;
}

export async function trocarSenha(
  banco: Banco,
  sessao: Sessao,
  senhaAtual: string,
  senhaNova: string,
): Promise<{ encerradas: number }> {
  const u = await conferirSenhaAtual(banco, sessao, senhaAtual);
  const problema = problemaDaSenha(senhaNova, u.email);
  if (problema) throw new ErroValidacao({ senhaNova: ta.senha[problema] });
  if (senhaNova === senhaAtual) throw new ErroValidacao({ senhaNova: tpf.senha.igual });
  const senhaHash = await hashSenha(senhaNova);
  await banco.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, u.id));
  return { encerradas: await encerrarOutras(banco, sessao) };
}

// ─────────── segundo fator (BL-51.3) ───────────

async function gravarCodigos(tx: Banco, usuarioId: string): Promise<string[]> {
  const codigos = novosCodigosRecuperacao();
  await tx.delete(codigosRecuperacao).where(eq(codigosRecuperacao.usuarioId, usuarioId));
  await tx.insert(codigosRecuperacao).values(
    codigos.map((c) => ({
      id: gerarId(),
      usuarioId,
      codigoHash: resumoToken(normalizarCodigoRecuperacao(c)),
    })),
  );
  return codigos;
}

/** Ativar ou trocar: um segredo novo, pendente até o primeiro código. */
export async function iniciarMfa(banco: Banco, sessao: Sessao, senhaAtual: string) {
  const u = await conferirSenhaAtual(banco, sessao, senhaAtual);
  const segredo = novoSegredoTotp();
  await banco
    .insert(mfaPendentes)
    .values({ usuarioId: u.id, segredo, criadoEm: momento() })
    .onConflictDoUpdate({ target: mfaPendentes.usuarioId, set: { segredo, criadoEm: momento() } });
  const qrSvg = await QRCode.toString(uriTotp(segredo, u.email), {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
  });
  return { segredo, qrSvg };
}

/** O primeiro código do segredo novo: ele passa a valer, com códigos de recuperação novos. */
export async function concluirMfa(
  banco: Banco,
  sessao: Sessao,
  codigo: string,
): Promise<{ codigos: string[] }> {
  const u = await linhaDoUsuario(banco, sessao.usuario.id);
  const [p] = await banco.select().from(mfaPendentes).where(eq(mfaPendentes.usuarioId, u.id));
  if (!p || new Date(p.criadoEm).getTime() + VALIDADE_MFA_PENDENTE_MS <= agora().getTime()) {
    throw new ErroConflito('transicao_invalida', tpf.mfa.semPendente);
  }
  const email = emailNormal(u.email);
  await conferirBloqueio(banco, email);
  if (!totpConfere(p.segredo, codigo.trim(), agora().getTime())) {
    await registrarFalha(banco, email);
    throw new ErroConflito('codigo_incorreto', tpf.mfa.incorreto, { campo: 'codigo' });
  }
  await limparFalhas(banco, email);
  const codigos = await banco.transaction(async (tx) => {
    await tx
      .update(usuarios)
      .set({ mfaSegredo: p.segredo, mfaAtivo: true })
      .where(eq(usuarios.id, u.id));
    await tx.delete(mfaPendentes).where(eq(mfaPendentes.usuarioId, u.id));
    return gravarCodigos(tx as unknown as Banco, u.id);
  });
  return { codigos };
}

/** Códigos de recuperação novos (os anteriores deixam de valer). */
export async function novosCodigos(banco: Banco, sessao: Sessao, senhaAtual: string) {
  const u = await conferirSenhaAtual(banco, sessao, senhaAtual);
  if (!u.mfaAtivo) throw new ErroConflito('transicao_invalida', tpf.mfa.inativo);
  const codigos = await banco.transaction((tx) => gravarCodigos(tx as unknown as Banco, u.id));
  return { codigos };
}

/** Desligar: só quando o perfil não exige (R-AU2). */
export async function desligarMfa(banco: Banco, sessao: Sessao, senhaAtual: string) {
  if (exigeMfa(sessao.usuario.perfis)) {
    throw new ErroConflito('transicao_invalida', tpf.mfa.naoPodeDesligar);
  }
  const u = await conferirSenhaAtual(banco, sessao, senhaAtual);
  await banco.transaction(async (tx) => {
    await tx
      .update(usuarios)
      .set({ mfaAtivo: false, mfaSegredo: null })
      .where(eq(usuarios.id, u.id));
    await tx.delete(codigosRecuperacao).where(eq(codigosRecuperacao.usuarioId, u.id));
    await tx.delete(mfaPendentes).where(eq(mfaPendentes.usuarioId, u.id));
  });
  return obterPerfil(banco, sessao);
}

// ─────────── sessões (BL-51.3) ───────────

/** As sessões ativas da conta (dentro das 12 h e dos 30 min sem uso), a de uso mais recente primeiro. */
export async function listarSessoes(
  banco: Banco,
  sessao: Sessao,
): Promise<{ itens: SessaoAberta[] }> {
  const agoraMs = agora().getTime();
  const linhas = await banco
    .select()
    .from(sessoes)
    .where(
      and(
        eq(sessoes.usuarioId, sessao.usuario.id),
        eq(sessoes.etapa, 'ativa'),
        isNull(sessoes.encerradaEm),
        gt(sessoes.expiraEm, new Date(agoraMs).toISOString()),
        gt(sessoes.ultimoUsoEm, new Date(agoraMs - INATIVIDADE_MS).toISOString()),
      ),
    )
    .orderBy(desc(sessoes.ultimoUsoEm), desc(sessoes.criadaEm));
  return {
    itens: linhas.map((l) => ({
      id: l.id,
      dispositivo:
        l.dispositivo ??
        tpf.dispositivo.em(tpf.dispositivo.navegador, tpf.dispositivo.sistemaDesconhecido),
      criadaEm: new Date(l.criadaEm).toISOString(),
      ultimoUsoEm: new Date(l.ultimoUsoEm).toISOString(),
      atual: l.id === sessao.id,
    })),
  };
}

/** Encerra uma sessão da própria conta (a atual sai por "Sair"). */
export async function encerrarSessaoDaConta(banco: Banco, sessao: Sessao, id: string) {
  if (id === sessao.id) throw new ErroConflito('transicao_invalida', tpf.sessoes.naoEncontrada);
  const r = await banco
    .update(sessoes)
    .set({ encerradaEm: momento() })
    .where(
      and(
        eq(sessoes.id, id),
        eq(sessoes.usuarioId, sessao.usuario.id),
        isNull(sessoes.encerradaEm),
      ),
    )
    .returning({ id: sessoes.id });
  if (r.length !== 1) throw new ErroNaoEncontrado(tpf.sessoes.naoEncontrada);
}

export const encerrarOutrasSessoes = async (banco: Banco, sessao: Sessao) => ({
  encerradas: await encerrarOutras(banco, sessao),
});

// ─────────── preferências (BL-51.4) ───────────

export async function salvarPreferencias(
  banco: Banco,
  sessao: Sessao,
  // Fase 42: o aviso sonoro pode faltar (cliente de antes); `normalizarPreferencias` completa.
  preferencias: Omit<Preferencias, 'somAlertas'> & { somAlertas?: boolean },
): Promise<Preferencias> {
  const p = normalizarPreferencias(preferencias);
  await banco
    .update(usuarios)
    .set({ preferencias: p as unknown as Record<string, unknown> })
    .where(eq(usuarios.id, sessao.usuario.id));
  return p;
}
