/**
 * Fase 33 (BL-18) — Alergias estruturadas no modo navegador. As regras e as operações são as do
 * domínio (`utils/alergias.ts`), as mesmas da API; aqui só a leitura e a gravação do paciente.
 * Carregado sob demanda pelas telas que registram ou revisam alergias.
 */
import { t } from '@medicore/dominio/i18n/pt-BR';
import { ErroConcorrencia, ErroConflito, ErroNaoEncontrado } from '@medicore/dominio/erros';
import type {
  EntradaAlergia,
  EntradaInativarAlergia,
  EntradaRevisaoAlergias,
} from '@medicore/dominio/schemas/alergia';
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
import { agora } from '@medicore/dominio/utils/relogio';
import { repoPacientes } from './colecoes';
import { executar } from './infra';
import { validarCom } from './operacoes-comum';
import { transacao } from './repositorio';

const esquemas = () => import('@medicore/dominio/schemas/alergia');

const contexto = (): ContextoAlergia => ({
  gerarId,
  momento: agora().toISOString(),
  autoria: autoria(),
});

/** Lê o paciente na versão da tela, aplica a operação do domínio e grava. */
function alterar(
  pacienteId: string,
  versao: number,
  operacao: (p: Paciente, ctx: ContextoAlergia) => Partial<Paciente>,
): Promise<Paciente> {
  return executar(() =>
    transacao(() => {
      const p = repoPacientes.obter(pacienteId);
      if (!p) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
      if (p.unidoA) throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
      if (p.versao !== versao) throw new ErroConcorrencia();
      try {
        return repoPacientes.atualizar(pacienteId, operacao(p, contexto()));
      } catch (e) {
        throw erroDaAlergia(e);
      }
    }),
  );
}

/** BL-18.1 / R-AL1 */
export const registrarAlergia = async (
  pacienteId: string,
  entrada: EntradaAlergia,
  versao: number,
): Promise<Paciente> => {
  const dados = validarCom((await esquemas()).esquemaAlergia, entrada);
  return alterar(pacienteId, versao, (p, ctx) => registrar(p, dados, ctx));
};

/** BL-18.3 / R-AL3 */
export const inativarAlergia = async (
  pacienteId: string,
  alergiaId: string,
  entrada: EntradaInativarAlergia,
  versao: number,
): Promise<Paciente> => {
  const { motivo } = validarCom((await esquemas()).esquemaInativarAlergia, entrada);
  return alterar(pacienteId, versao, (p, ctx) => inativar(p, alergiaId, motivo, ctx));
};

/** BL-18.2 / R-AL2 */
export const marcarSemAlergias = (pacienteId: string, versao: number): Promise<Paciente> =>
  alterar(pacienteId, versao, (p, ctx) => marcarSem(p, ctx));

/** BL-18.4 */
export const revisarAlergias = async (
  pacienteId: string,
  entrada: EntradaRevisaoAlergias,
  versao: number,
): Promise<Paciente> => {
  const { itens } = validarCom((await esquemas()).esquemaRevisaoAlergias, entrada);
  return alterar(pacienteId, versao, (p, ctx) => revisarTextoAntigo(p, itens, ctx));
};

/** BL-18.4: cadastros ativos com o texto antigo ainda não revisado, por nome. */
export const pacientesComAlergiasARevisar = (): Promise<
  { id: string; nomeExibicao: string; texto: string }[]
> =>
  executar(() =>
    repoPacientes
      .todos()
      .filter((p) => p.ativo && textoARevisar(p))
      .map((p) => ({ id: p.id, nomeExibicao: nomeExibicaoPaciente(p), texto: textoARevisar(p)! }))
      .sort((a, b) => a.nomeExibicao.localeCompare(b.nomeExibicao, 'pt-BR')),
  );
