/**
 * Serviço de pacientes (processos P1–P5).
 * As funções públicas são assíncronas (imitam uma API); a lógica fica em funções
 * síncronas para rodar inteira dentro de `transacao`.
 */
import { autoria } from '@medicore/dominio/utils/autor';
import { consentimentoAtualizado } from '@medicore/dominio/utils/consentimento-contato';
import { POR_PAGINA } from '@medicore/dominio/config/limites';
import { t } from '@medicore/dominio/i18n/pt-BR';
import type {
  DadosPaciente,
  EntradaPaciente,
  EntradaRecemNascido,
} from '@medicore/dominio/schemas/paciente';
import type {
  Consulta,
  DocumentoPaciente,
  DuplicadoSugerido,
  FiltrosPacientes,
  Paciente,
  PacienteResumo,
  Paginado,
  StatusFiltro,
} from '@medicore/dominio/types';
import { filtrarPorTermo, ordenar, paginar } from '@medicore/dominio/utils/busca';
import { idade } from '@medicore/dominio/utils/datas';
import { gerarId } from '@medicore/dominio/utils/id';
import { nomeExibicaoPaciente } from '@medicore/dominio/utils/cadastros';
import { situacaoAlergias } from '@medicore/dominio/utils/alergias-situacao';
import { identificacaoDe, semDocumentoAinda } from '@medicore/dominio/utils/identificacao';
import { rotuloDocumentoOculto } from '@medicore/dominio/utils/documentos-texto';
import { agora } from '@medicore/dominio/utils/relogio';
import { registrarAtividade } from './atividades';
import { repoConsultas, repoPacientes } from './colecoes';
import {
  ErroConcorrencia,
  ErroConflito,
  ErroNaoEncontrado,
  ErroValidacao,
} from '@medicore/dominio/erros';
import { executar } from './infra';
import { transacao } from './repositorio';

export { nomeExibicaoPaciente };

export const filtrarStatus = <T extends { ativo: boolean }>(
  itens: readonly T[],
  status: StatusFiltro,
) => (status === 'todos' ? [...itens] : itens.filter((i) => i.ativo === (status === 'ativos')));

/** Consultas agendadas que ainda não começaram. */
export const consultasFuturasAgendadas = (filtro: (c: Consulta) => boolean): Consulta[] => {
  const momento = agora().getTime();
  return repoConsultas
    .todos()
    .filter((c) => c.status === 'agendada' && new Date(c.inicio).getTime() >= momento && filtro(c))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
};

function resumir(p: Paciente, proximas: Map<string, string>): PacienteResumo {
  return {
    id: p.id,
    nomeExibicao: nomeExibicaoPaciente(p),
    cpfMascarado: rotuloDocumentoOculto(p),
    identificacao: identificacaoDe(p),
    idade: idade(p.dataNascimento),
    telefone: p.telefone,
    convenioNome: p.convenio.tipo === 'convenio' ? p.convenio.nome : t.convenio.particular,
    temAlergias: situacaoAlergias(p).temAlergia,
    proximaConsulta: proximas.get(p.id),
    ativo: p.ativo,
  };
}

function obterOuFalhar(id: string): Paciente {
  const p = repoPacientes.obter(id);
  if (!p) throw new ErroNaoEncontrado(t.erros.pacienteNaoEncontrado);
  return p;
}

// Esquemas zod carregados sob demanda: o Painel e as listas só leem dados e não precisam
// baixar o zod (14.5). Só as gravações validam.
async function validar(entrada: EntradaPaciente): Promise<DadosPaciente> {
  const { esquemaPaciente } = await import('@medicore/dominio/schemas/paciente');
  const r = esquemaPaciente.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return r.data;
}

// Fase 32: as regras dos documentos (chave, A20, recém-nascido) vêm sob demanda, como o zod.
const regrasDocumentos = () => import('@medicore/dominio/utils/documentos');
type Regras = Awaited<ReturnType<typeof regrasDocumentos>>;

const comDocumento = (
  { chaveDocumento }: Regras,
  doc: Pick<DocumentoPaciente, 'tipo' | 'numero'>,
  ignorarId?: string,
) => {
  const chave = chaveDocumento(doc);
  return repoPacientes
    .todos()
    .find((p) => p.id !== ignorarId && p.documento && chaveDocumento(p.documento) === chave);
};

/** R-P1 e R-ID1: o CPF e o documento (tipo + número) são únicos. */
function garantirDocumentoUnico(
  regras: Regras,
  dados: Pick<DadosPaciente, 'cpf' | 'documento'>,
  ignorarId?: string,
) {
  if (dados.cpf) {
    const existente = repoPacientes.todos().find((p) => p.cpf === dados.cpf && p.id !== ignorarId);
    if (existente) {
      throw new ErroConflito('cpf_duplicado', t.erros.cpfDuplicado, {
        campo: 'cpf',
        detalhes: { id: existente.id },
      });
    }
  }
  if (dados.documento) {
    const existente = comDocumento(regras, dados.documento, ignorarId);
    if (existente) {
      throw new ErroConflito('documento_duplicado', t.erros.documentoDuplicado, {
        campo: 'documento.numero',
        detalhes: { id: existente.id },
      });
    }
  }
}

/** Campos opcionais: na edição, o que veio vazio precisa apagar o valor anterior. */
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

// ───────────────────────── leitura ─────────────────────────

/** R-G3: por padrão, só ativos. Busca por nome, nome social, CPF ou telefone (A4). */
export const listarPacientes = (
  filtros: FiltrosPacientes = {},
): Promise<Paginado<PacienteResumo>> =>
  executar(() => {
    const proximas = new Map<string, string>();
    for (const c of consultasFuturasAgendadas(() => true)) {
      if (!proximas.has(c.pacienteId)) proximas.set(c.pacienteId, c.inicio);
    }

    const base = filtrarStatus(repoPacientes.todos(), filtros.status ?? 'ativos');
    const achados = filtrarPorTermo(base, filtros.busca, {
      textos: (p) => [p.nome, p.nomeSocial, p.documento?.numero],
      digitos: (p) => [
        p.cpf,
        p.telefone,
        p.documento?.tipo === 'cns' ? p.documento.numero : undefined,
      ],
    }).map((p) => resumir(p, proximas));

    const chave = {
      nome: (r: PacienteResumo) => r.nomeExibicao,
      idade: (r: PacienteResumo) => r.idade,
      proximaConsulta: (r: PacienteResumo) => r.proximaConsulta,
    }[filtros.ordenarPor ?? 'nome'];

    return paginar(
      ordenar(achados, chave, filtros.ordem),
      filtros.pagina,
      filtros.porPagina ?? POR_PAGINA,
    );
  });

export const obterPaciente = (id: string): Promise<Paciente> => executar(() => obterOuFalhar(id));

/** Para a validação do formulário enquanto o usuário digita (R-P1). */
export const cpfDisponivel = (cpf: string, ignorarId?: string): Promise<boolean> =>
  executar(() => !repoPacientes.todos().some((p) => p.cpf === cpf && p.id !== ignorarId));

/** Cadastro que já usa este CPF (para o link "Abrir cadastro existente"), ou `null`. */
export const pacienteComCpf = (
  cpf: string,
  ignorarId?: string,
): Promise<{ id: string; nomeExibicao: string } | null> =>
  executar(() => {
    const p = repoPacientes.todos().find((x) => x.cpf === cpf && x.id !== ignorarId);
    return p ? { id: p.id, nomeExibicao: nomeExibicaoPaciente(p) } : null;
  });

/** Fase 32 (R-ID1): cadastro que já usa este documento, ou `null`. */
export const pacienteComDocumento = async (
  doc: Pick<DocumentoPaciente, 'tipo' | 'numero'>,
  ignorarId?: string,
): Promise<{ id: string; nomeExibicao: string } | null> => {
  const regras = await regrasDocumentos();
  return executar(() => {
    const p = comDocumento(regras, doc, ignorarId);
    return p ? { id: p.id, nomeExibicao: nomeExibicaoPaciente(p) } : null;
  });
};

/** A20: cadastros que podem ser o mesmo paciente (documento igual ou nome e nascimento). */
export const duplicadosDoPaciente = async (id: string): Promise<DuplicadoSugerido[]> => {
  const { sugerirDuplicados } = await regrasDocumentos();
  return executar(() => {
    const alvo = obterOuFalhar(id);
    const todos = repoPacientes.todos();
    return sugerirDuplicados(alvo, todos).map((s) => {
      const p = todos.find((x) => x.id === s.pacienteId)!;
      return {
        ...s,
        nomeExibicao: nomeExibicaoPaciente(p),
        dataNascimento: p.dataNascimento,
        documento: rotuloDocumentoOculto(p),
        ativo: p.ativo,
      };
    });
  });
};

/** O paciente já teve alguma consulta? (R-P3: só sem consultas pode ser excluído). */
export const pacienteTemConsultas = (id: string): Promise<boolean> =>
  executar(() => repoConsultas.todos().some((c) => c.pacienteId === id));

/** Quantas consultas seriam canceladas ao inativar (texto do diálogo de confirmação). */
export const consultasFuturasDoPaciente = (id: string): Promise<Consulta[]> =>
  executar(() => consultasFuturasAgendadas((c) => c.pacienteId === id));

// ───────────────────────── escrita ─────────────────────────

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
export const criarPaciente = async (entrada: EntradaPaciente): Promise<Paciente> => {
  const dados = await validar(entrada);
  const regras = await regrasParaInserir();
  return executar(() => transacao(() => inserirPaciente(regras, dados)));
};

/** O que `inserirPaciente` precisa (módulos carregados sob demanda). */
export const regrasParaInserir = async () => ({
  documentos: await regrasDocumentos(),
  convenios: await import('./convenios-regras'),
});

/**
 * P1 dentro de uma transação aberta. Fase 47 (BL-16.2): a importação chama uma vez por linha, sem
 * a atividade de cada cadastro (fica uma só, do arquivo).
 */
export function inserirPaciente(
  regras: Awaited<ReturnType<typeof regrasParaInserir>>,
  dados: DadosPaciente,
  opcoes: { atividade?: boolean } = {},
): Paciente {
  garantirDocumentoUnico(regras.documentos, dados);
  const convenio = regras.convenios.conferirConvenioPaciente(dados.convenio);
  const momento = agora().toISOString();
  const paciente = repoPacientes.inserir({
    ...semConsentimento(dados),
    convenio,
    id: gerarId(),
    criadoEm: momento,
    atualizadoEm: momento,
    versao: 1,
    ativo: true,
    consentimentoLgpd: { aceito: true, em: momento },
    ...comContato(undefined, dados, momento),
  });
  if (opcoes.atividade !== false) {
    registrarAtividade(
      'paciente_cadastrado',
      t.textosAtividade.pacienteCadastrado(nomeExibicaoPaciente(paciente)),
      paciente.id,
    );
  }
  return paciente;
}

/** P2 — `versao` é a que a tela carregou (R-G1). */
export const atualizarPaciente = async (
  id: string,
  entrada: EntradaPaciente,
  versao: number,
): Promise<Paciente> => {
  const dados = await validar(entrada);
  const regras = await regrasDocumentos();
  const convenios = await import('./convenios-regras');
  return executar(() =>
    transacao(() => {
      const atual = obterOuFalhar(id);
      if (atual.versao !== versao) throw new ErroConcorrencia();
      garantirDocumentoUnico(regras, dados, id);
      const convenio = convenios.conferirConvenioPaciente(dados.convenio, atual.convenio);
      const identificado = semDocumentoAinda(atual) && Boolean(dados.cpf || dados.documento);
      const paciente = repoPacientes.atualizar(id, {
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
        consentimentoLgpd: atual.consentimentoLgpd ?? { aceito: true, em: agora().toISOString() },
        consentimentoContato: comContato(atual, dados, agora().toISOString()).consentimentoContato,
      });
      if (identificado) {
        registrarAtividade(
          'paciente_identificado',
          t.textosAtividade.pacienteIdentificado(nomeExibicaoPaciente(paciente)),
          id,
        );
      }
      return paciente;
    }),
  );
};

/**
 * Fase 32 (BL-13.2): recém-nascido cadastrado a partir da mãe (ativa). Responsável, telefone,
 * convênio e endereço vêm dela; a identificação é "sem documento — recém-nascido".
 */
export const cadastrarRecemNascido = async (
  maeId: string,
  entrada: EntradaRecemNascido,
): Promise<Paciente> => {
  const { esquemaRecemNascido } = await import('@medicore/dominio/schemas/paciente');
  const { montarRecemNascido } = await import('@medicore/dominio/utils/cadastros-sem-documento');
  const r = esquemaRecemNascido.safeParse(entrada);
  if (!r.success) throw ErroValidacao.deZod(r.error);
  return executar(() =>
    transacao(() => {
      const mae = obterOuFalhar(maeId);
      if (!mae.ativo || mae.unidoA) {
        throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
      }
      const momento = agora().toISOString();
      const irmaos = repoPacientes.todos().filter((p) => p.maeId === maeId);
      const paciente = repoPacientes.inserir({
        ...montarRecemNascido(mae, r.data, irmaos, momento),
        id: gerarId(),
        criadoEm: momento,
        atualizadoEm: momento,
        versao: 1,
      });
      registrarAtividade(
        'recem_nascido_cadastrado',
        t.textosAtividade.recemNascidoCadastrado(paciente.nome, nomeExibicaoPaciente(mae)),
        paciente.id,
      );
      return paciente;
    }),
  );
};

/**
 * P3 / R-P2: inativa e cancela, na mesma transação, as consultas futuras agendadas.
 * Devolve quantas consultas foram canceladas.
 */
export const inativarPaciente = async (id: string, motivo?: string): Promise<number> => {
  const { pendenciasPaciente } = await import('./pendencias-modulos');
  return executar(() =>
    transacao(() => {
      const paciente = obterOuFalhar(id);
      if (!paciente.ativo) return 0;
      // R-X2: internação ativa ou atendimento aberto impedem a inativação (E-17).
      const pendencias = pendenciasPaciente(id);
      if (pendencias.length > 0) {
        throw new ErroConflito(
          'pendencias_modulos',
          t.operacoes.pendenciasInativarPaciente(pendencias.length),
          { detalhes: { itens: pendencias } },
        );
      }
      const momento = agora().toISOString();
      const futuras = consultasFuturasAgendadas((c) => c.pacienteId === id);
      const motivoCancelamento = t.conflitos.motivoPacienteInativado;
      for (const c of futuras) {
        repoConsultas.atualizar(c.id, {
          status: 'cancelada',
          motivoCancelamento,
          eventos: [...c.eventos, { tipo: 'cancelada', em: momento, detalhe: motivoCancelamento }],
        });
      }
      repoPacientes.atualizar(id, {
        ativo: false,
        inativadoEm: momento,
        motivoInativacao: motivo?.trim() || undefined,
      });
      registrarAtividade(
        'paciente_inativado',
        t.textosAtividade.pacienteInativado(nomeExibicaoPaciente(paciente)),
        id,
      );
      return futuras.length;
    }),
  );
};

/** P4 */
export const reativarPaciente = (id: string): Promise<Paciente> =>
  executar(() =>
    transacao(() => {
      const p = obterOuFalhar(id);
      // Fase 32: o cadastro unido a outro não volta (o paciente continua no que ficou).
      if (p.unidoA) throw new ErroConflito('paciente_inativo', t.erros.pacienteInativo);
      return repoPacientes.atualizar(id, {
        ativo: true,
        inativadoEm: undefined,
        motivoInativacao: undefined,
      });
    }),
  );

/**
 * P5 / R-P3 / R-X3: só quem nunca teve consulta, internação, atendimento, pedido de leito
 * nem dispensação pode ser excluído de vez.
 */
export const excluirPaciente = async (id: string): Promise<void> => {
  const { temHistoricoNosModulos } = await import('./pendencias-modulos');
  return executar(() =>
    transacao(() => {
      obterOuFalhar(id);
      if (repoConsultas.todos().some((c) => c.pacienteId === id)) {
        throw new ErroConflito('tem_historico', t.conflitos.temHistorico);
      }
      if (temHistoricoNosModulos(id)) {
        throw new ErroConflito('tem_historico', t.operacoes.pendenciasExcluirPaciente);
      }
      repoPacientes.remover(id);
    }),
  );
};

/** R-X2: pendências nos módulos (para o diálogo de inativação mostrar antes de confirmar). */
export const pendenciasDoPaciente = async (id: string) => {
  const { pendenciasPaciente } = await import('./pendencias-modulos');
  return executar(() => pendenciasPaciente(id));
};
