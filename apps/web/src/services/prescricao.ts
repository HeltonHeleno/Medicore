/**
 * Fase 48 (BL-21, D51) — Prescrição eletrônica e aprazamento (modo navegador). As regras ficam no
 * domínio (`utils/prescricao.ts`, `utils/prescricao-acoes.ts`); a API tem uma cópia deste serviço
 * (`apps/api/src/servicos/operacoes/prescricoes.ts`). Sem login, não há senha para conferir: a
 * assinatura é a confirmação do médico escolhido na tela (D51, modo de demonstração).
 *
 * Validadores (D51): o médico do plantão prescreve, assina, renova, suspende e assume na troca de
 * plantão; a enfermagem do plantão apraza e checa; a farmácia dispensa pela prescrição.
 */
import { tpr } from '@medicore/dominio/i18n/pt-BR/prescricao';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type {
  DadosPrescricao,
  EntradaAdministracao,
  EntradaPrescricao,
} from '@medicore/dominio/schemas/prescricao';
import type {
  Medicamento,
  PlanoDeCuidados,
  Prescricao,
  PrescricaoDetalhada,
} from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import { gerarId } from '@medicore/dominio/utils/id';
import {
  dosesNas24h,
  montarItem,
  planoDeCuidados as montarPlano,
  situacaoAtual,
} from '@medicore/dominio/utils/prescricao';
import * as acoes from '@medicore/dominio/utils/prescricao-acoes';
import { agora } from '@medicore/dominio/utils/relogio';
import type { Assinatura } from '@medicore/dominio/cliente/prescricao';
import {
  conferirVersao,
  conflito,
  erroCampo,
  medicoAtivo,
  nomeMedico,
  nomePaciente,
  obterOu,
  validarCom,
} from './operacoes-comum';
import { registrarAtividade } from './atividades';
import { repoPacientes } from './colecoes';
import {
  repoInternacoes,
  repoLeitos,
  repoMedicamentos,
  repoPrescricoes,
} from './colecoes-operacoes';
import { executar } from './infra';
import { transacao } from './repositorio';

const esquemas = () => import('@medicore/dominio/schemas/prescricao');

/** Sem login: a tela pede a confirmação do médico escolhido (no modo API, a senha). */
export const ASSINATURA_COM_SENHA: boolean = false;
/** Assinatura que a tela envia (no modo navegador, ignorada: não há senha para conferir). */
export type { Assinatura } from '@medicore/dominio/cliente/prescricao';

// ───────────────────────── leitura ─────────────────────────

const daInternacao = (internacaoId: string): Prescricao[] =>
  repoPrescricoes.todos().filter((p) => p.internacaoId === internacaoId);

const ativas = (): Prescricao[] => repoPrescricoes.todos().filter((p) => p.situacao === 'ativa');

function leitoDaInternacao(internacaoId: string) {
  const i = repoInternacoes.obter(internacaoId);
  if (!i || i.status !== 'ativa') return undefined;
  const l = repoLeitos.obter(i.leitoId);
  return l ? { codigo: l.codigo, setorId: l.setorId } : undefined;
}

function detalhar(p: Prescricao): PrescricaoDetalhada {
  const leito = leitoDaInternacao(p.internacaoId);
  return {
    ...p,
    situacaoAtual: situacaoAtual(p, agora()),
    pacienteNome: nomePaciente(p.pacienteId),
    ...(leito ? { leitoCodigo: leito.codigo, setorId: leito.setorId } : {}),
    medicoNome: nomeMedico(p.medicoId),
    responsavelNome: nomeMedico(p.responsavelId),
  };
}

const obterOuErro = (id: string) => obterOu(repoPrescricoes.obter(id), tpr.regras.naoEncontrada);

/** As prescrições da internação, da mais recente para a mais antiga. */
export const listarPrescricoes = (internacaoId: string): Promise<PrescricaoDetalhada[]> =>
  executar(() => [...daInternacao(internacaoId)].sort(acoes.maisRecentePrimeiro).map(detalhar));

export const obterPrescricao = (id: string): Promise<PrescricaoDetalhada> =>
  executar(() => detalhar(obterOuErro(id)));

/** BL-21.3: o plano de cuidados do plantão (todas as internações ativas, ou um setor). */
export const planoDeCuidados = (setorId?: string): Promise<PlanoDeCuidados> =>
  executar(() =>
    montarPlano(
      ativas(),
      agora(),
      { pacienteNome: (id) => nomePaciente(id), leitoDaInternacao },
      setorId,
    ),
  );

/** BL-21.4: o que a farmácia dispensa pela prescrição (uma unidade por dose das próximas 24 h). */
export const sugestaoDispensacao = (id: string) =>
  executar(() => {
    const p = obterOuErro(id);
    if (situacaoAtual(p, agora()) !== 'ativa') {
      throw conflito('prescricao_inativa', tpr.regras.naoAtiva);
    }
    const porMedicamento = new Map<string, number>();
    for (const item of p.itens) {
      if (item.suspensao) continue;
      const n = Math.max(dosesNas24h(item, agora()), 1);
      porMedicamento.set(item.medicamentoId, (porMedicamento.get(item.medicamentoId) ?? 0) + n);
    }
    return {
      prescricao: detalhar(p),
      itens: [...porMedicamento].map(([medicamentoId, quantidade]) => ({
        medicamentoId,
        quantidade,
      })),
    };
  });

// ───────────────────────── prescrever (BL-21.1) ─────────────────────────

function medicamentoAtivo(id: string, campo: string): Medicamento {
  const m = obterOu(repoMedicamentos.obter(id), t.erros.medicamentoNaoEncontrado);
  if (!m.ativo) throw conflito('medicamento_inativo', tpr.regras.medicamentoInativo, campo);
  return m;
}

function internacaoAtiva(id: string) {
  const i = obterOu(repoInternacoes.obter(id), t.erros.internacaoNaoEncontrada);
  if (i.status !== 'ativa') throw conflito('transicao_invalida', tpr.regras.internacaoInativa);
  return i;
}

/** Os itens validados com os alertas (A18, R-F7, dose máxima). */
function montarItens(dados: DadosPrescricao, pacienteId: string) {
  const paciente = obterOu(repoPacientes.obter(pacienteId), t.erros.pacienteNaoEncontrado);
  const vistos = new Set<string>();
  return dados.itens.map((item, i) => {
    if (vistos.has(item.medicamentoId)) {
      throw erroCampo(`itens.${i}.medicamentoId`, tpr.regras.itemRepetido);
    }
    vistos.add(item.medicamentoId);
    const m = medicamentoAtivo(item.medicamentoId, `itens.${i}.medicamentoId`);
    return montarItem(item, m, paciente, i, gerarId());
  });
}

/**
 * D51: quem assina é o médico do usuário (com login) ou o escolhido (sem login). A senha e o MFA
 * já foram conferidos pela rota.
 */
function medicoQueAssina(medicoId: string | undefined) {
  if (!medicoId) throw erroCampo('medicoId', tpr.regras.soMedicoVinculado);
  return medicoAtivo(medicoId, 'medicoId');
}

export const prescrever = async (
  entrada: EntradaPrescricao,
  _assinatura: Assinatura,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaPrescricao, entrada);
  return executar(() =>
    transacao(() => {
      const int = internacaoAtiva(dados.internacaoId);
      const medico = medicoQueAssina(dados.medicoId);
      const agoraJa = agora();
      if (daInternacao(int.id).some((p) => situacaoAtual(p, agoraJa) === 'ativa')) {
        throw conflito('prescricao_ativa', tpr.regras.jaTemAtiva);
      }
      const nova = repoPrescricoes.inserir(
        acoes.novaPrescricao({
          id: gerarId(),
          agora: agoraJa,
          autor: autoria(),
          internacao: { id: int.id, pacienteId: int.pacienteId },
          medicoId: medico.id,
          itens: montarItens(dados, int.pacienteId),
        }),
      );
      registrarAtividade(
        'prescricao_assinada',
        tpr.atividades.prescrita(nomePaciente(int.pacienteId), nova.itens.length),
        int.id,
      );
      return detalhar(nova);
    }),
  );
};

/** R-RX1: renova por mais 24 h (a anterior fica "renovada"); o aprazamento continua. */
export const renovar = async (
  id: string,
  entrada: EntradaPrescricao,
  _assinatura: Assinatura,
  versao: number,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaPrescricao, entrada);
  return executar(() =>
    transacao(() => {
      const anterior = obterOuErro(id);
      conferirVersao(anterior, versao);
      const ultima = acoes.ultimaDaInternacao(
        daInternacao(anterior.internacaoId),
        anterior.internacaoId,
      );
      if (anterior.situacao !== 'ativa' || ultima?.id !== anterior.id) {
        throw conflito('prescricao_inativa', tpr.regras.naoRenovavel);
      }
      const int = internacaoAtiva(anterior.internacaoId);
      if (dados.internacaoId !== int.id) throw erroCampo('internacaoId', tpr.regras.naoRenovavel);
      const medico = medicoQueAssina(dados.medicoId);
      const agoraJa = agora();
      const autor = autoria();
      repoPrescricoes.atualizar(anterior.id, acoes.substituir(anterior, agoraJa, autor));
      const nova = repoPrescricoes.inserir(
        acoes.novaPrescricao({
          id: gerarId(),
          agora: agoraJa,
          autor,
          internacao: { id: int.id, pacienteId: int.pacienteId },
          medicoId: medico.id,
          itens: montarItens(dados, int.pacienteId),
          anterior,
        }),
      );
      registrarAtividade(
        'prescricao_assinada',
        tpr.atividades.renovada(nomePaciente(int.pacienteId)),
        int.id,
      );
      return detalhar(nova);
    }),
  );
};

/** Mudança numa prescrição existente, conferindo a versão (R-G1). */
const mudar = (
  id: string,
  versao: number,
  fn: (p: Prescricao, agora: Date, autor: ReturnType<typeof autoria>) => Partial<Prescricao>,
): Promise<PrescricaoDetalhada> =>
  executar(() =>
    transacao(() => {
      const p = obterOuErro(id);
      conferirVersao(p, versao);
      return detalhar(repoPrescricoes.atualizar(p.id, fn(p, agora(), autoria())));
    }),
  );

/** D51: o médico que entrou no plantão assume a prescrição. */
export const assumir = (
  id: string,
  versao: number,
  medicoId?: string,
): Promise<PrescricaoDetalhada> =>
  mudar(id, versao, (p, quando, autor) => {
    const medico = medicoQueAssina(medicoId);
    return acoes.assumir(p, medico.id, nomeMedico(medico.id), quando, autor);
  });

export const suspenderItem = async (
  id: string,
  itemId: string,
  motivo: string,
  versao: number,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaSuspensao, { motivo });
  return mudar(id, versao, (p, quando, autor) =>
    acoes.suspenderItem(p, itemId, dados.motivo, quando, autor),
  );
};

// ───────────────────────── aprazar e checar (BL-21.2, BL-21.3) ─────────────────────────

export const aprazarItem = async (
  id: string,
  itemId: string,
  inicio: string,
  versao: number,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaAprazamento, { inicio });
  return mudar(id, versao, (p, quando, autor) =>
    acoes.aprazarItem(p, itemId, dados.inicio, quando, autor),
  );
};

export const ajustarHorario = async (
  id: string,
  itemId: string,
  entrada: { de: string; para: string; motivo: string },
  versao: number,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaAjusteAprazamento, entrada);
  return mudar(id, versao, (p, quando, autor) =>
    acoes.ajustarHorario(p, itemId, dados, quando, autor),
  );
};

export const administrar = async (
  id: string,
  itemId: string,
  entrada: EntradaAdministracao,
  versao: number,
): Promise<PrescricaoDetalhada> => {
  const dados = validarCom((await esquemas()).esquemaAdministracao, entrada);
  return mudar(id, versao, (p, quando, autor) =>
    acoes.administrar(p, itemId, dados, quando, autor, gerarId()),
  );
};

// ───────────────────────── chamadas de outros módulos ─────────────────────────

/** Alta, óbito ou transferência externa encerram a prescrição (dentro da transação da alta). */
export function encerrarPrescricoesDaAlta(internacaoId: string, tipoAlta: string, em: string) {
  for (const p of daInternacao(internacaoId)) {
    const mudanca = acoes.encerrar(p, acoes.motivoDaAlta(tipoAlta), new Date(em), autoria());
    if (mudanca) repoPrescricoes.atualizar(p.id, mudanca);
  }
}

/** Alta desfeita (L8): reabre o que aquela alta encerrou. */
export function reabrirPrescricoesDaAlta(internacaoId: string, altaEm: string) {
  for (const p of daInternacao(internacaoId)) {
    const mudanca = acoes.reabrir(p, altaEm, agora(), autoria());
    if (mudanca) repoPrescricoes.atualizar(p.id, mudanca);
  }
}

/**
 * BL-21.4: a dispensação pela prescrição — a prescrição é do paciente e está ativa; os
 * medicamentos fora dela (devolvidos aqui) pedem justificativa.
 */
export function conferirPrescricaoDaDispensacao(
  prescricaoId: string,
  pacienteId: string,
  medicamentoIds: string[],
): string[] {
  const p = obterOu(repoPrescricoes.obter(prescricaoId), tpr.regras.naoEncontrada);
  if (p.pacienteId !== pacienteId) {
    throw erroCampo('prescricaoId', tpr.regras.prescricaoDeOutroPaciente);
  }
  if (situacaoAtual(p, agora()) !== 'ativa') {
    throw conflito('prescricao_inativa', tpr.regras.naoAtiva, 'prescricaoId');
  }
  return acoes.foraDaPrescricao(p, medicamentoIds);
}
