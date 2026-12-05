/**
 * Fase 33 (BL-18) — Alergias estruturadas no servidor. As operações são as do domínio
 * (`utils/alergias.ts`), as mesmas do navegador; aqui, a transação, a trava do paciente e a
 * versão (R-G1). A auditoria (Fase 29) grava o antes → depois da coluna sozinha.
 */
import { ErroConflito } from '@medicore/dominio/erros';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type { DadosAlergiaValidados } from '@medicore/dominio/schemas/alergia';
import type { Paciente } from '@medicore/dominio/types';
import {
  inativarAlergia as inativar,
  marcarSemAlergias as marcarSem,
  registrarAlergia as registrar,
  revisarTextoAntigo,
  textoARevisar,
  type ContextoAlergia,
} from '@medicore/dominio/utils/alergias';
import { erroDaAlergia } from '@medicore/dominio/utils/alergias-erros';
import { autoria } from '@medicore/dominio/utils/autor';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { gerarId } from '@medicore/dominio/utils/id';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { pacientes } from '../banco/esquema';
import { atualizarRegistro, conferirVersao, emTransacao, lerOuFalhar, momento } from './comum';

const contexto = (): ContextoAlergia => ({ gerarId, momento: momento(), autoria: autoria() });

function alterar(
  banco: Banco,
  id: string,
  versao: number,
  operacao: (p: Paciente, ctx: ContextoAlergia) => Partial<Paciente>,
): Promise<Paciente> {
  return emTransacao(banco, async (tx) => {
    const p = await lerOuFalhar<Paciente>(tx, pacientes, id, t.erros.pacienteNaoEncontrado, {
      bloquear: true,
    });
    if (p.unidoA) throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
    conferirVersao(p, versao);
    let mudancas: Partial<Paciente>;
    try {
      mudancas = operacao(p, contexto());
    } catch (e) {
      throw erroDaAlergia(e);
    }
    return atualizarRegistro<Paciente>(tx, pacientes, p, mudancas);
  });
}

export const registrarAlergia = (
  banco: Banco,
  id: string,
  d: DadosAlergiaValidados,
  versao: number,
) => alterar(banco, id, versao, (p, ctx) => registrar(p, d, ctx));

export const inativarAlergia = (
  banco: Banco,
  id: string,
  alergiaId: string,
  motivo: string,
  versao: number,
) => alterar(banco, id, versao, (p, ctx) => inativar(p, alergiaId, motivo, ctx));

export const marcarSemAlergias = (banco: Banco, id: string, versao: number) =>
  alterar(banco, id, versao, (p, ctx) => marcarSem(p, ctx));

export const revisarAlergias = (
  banco: Banco,
  id: string,
  itens: DadosAlergiaValidados[],
  versao: number,
) => alterar(banco, id, versao, (p, ctx) => revisarTextoAntigo(p, itens, ctx));

/** BL-18.4: cadastros ativos com o texto antigo ainda não revisado, por nome. */
export async function pacientesComAlergiasARevisar(
  banco: Banco,
): Promise<{ id: string; nomeExibicao: string; texto: string }[]> {
  const linhas = await banco
    .select({
      id: pacientes.id,
      nome: pacientes.nome,
      nomeSocial: pacientes.nomeSocial,
      alergias: pacientes.alergias,
      alergiasRevisadas: pacientes.alergiasRevisadas,
    })
    .from(pacientes)
    .where(
      and(
        eq(pacientes.ativo, true),
        isNotNull(pacientes.alergias),
        sql`btrim(${pacientes.alergias}) <> ''`,
        isNull(pacientes.alergiasRevisadas),
      ),
    );
  return linhas
    .map((l) =>
      deLinha<Pick<Paciente, 'id' | 'nome' | 'nomeSocial' | 'alergias' | 'alergiasRevisadas'>>(
        pacientes,
        l,
      ),
    )
    .map((p) => ({ id: p.id, nomeExibicao: nomeExibicaoPaciente(p), texto: textoARevisar(p)! }))
    .sort((a, b) => a.nomeExibicao.localeCompare(b.nomeExibicao, 'pt-BR'));
}
