/**
 * Fase 32 (BL-13.2, BL-13.3) — Monta os cadastros sem documento: o recém-nascido (a partir da
 * mãe) e o não identificado (a partir do atendimento provisório da emergência). Os dois modos
 * usam estas funções; o serviço só confere as regras de estado e grava.
 */
import { t } from '../i18n/pt-BR';
import type { DadosRecemNascido } from '../schemas/paciente';
import type { Atendimento } from '../types/emergencia';
import type { Paciente } from '../types/paciente';
import { nomeExibicaoPaciente } from './cadastros';
import { normalizarNome } from './documentos';

type NovoPaciente = Omit<Paciente, 'id' | 'criadoEm' | 'atualizadoEm' | 'versao'>;

/**
 * Recém-nascido: responsável, telefone, convênio e endereço vêm da mãe. Gêmeos com o nome
 * padrão ganham um número ("RN de Maria Souza (2)"), para não parecerem o mesmo cadastro.
 */
export function montarRecemNascido(
  mae: Paciente,
  dados: DadosRecemNascido,
  irmaos: readonly Pick<Paciente, 'nome'>[],
  momento: string,
): NovoPaciente {
  const base = dados.nome ?? t.identificacao.nomeRecemNascido(mae.nome);
  const iguais = irmaos.filter((i) =>
    normalizarNome(i.nome).startsWith(normalizarNome(base)),
  ).length;
  const nome = iguais > 0 ? `${base} (${iguais + 1})` : base;
  return {
    nome,
    dataNascimento: dados.dataNascimento,
    sexo: dados.sexo,
    telefone: mae.telefone,
    convenio: mae.convenio,
    ...(mae.endereco ? { endereco: mae.endereco } : {}),
    responsavel: {
      nome: nomeExibicaoPaciente(mae),
      ...(mae.cpf ? { cpf: mae.cpf } : {}),
      parentesco: t.identificacao.parentescoMae,
      telefone: mae.telefone,
    },
    semDocumento: {
      motivo: 'recem_nascido',
      ...(dados.horaNascimento ? { horaNascimento: dados.horaNascimento } : {}),
    },
    maeId: mae.id,
    ativo: true,
    consentimentoLgpd: { aceito: true, em: momento },
  };
}

/**
 * Não identificado: o nome é sequencial ("Não identificado 0007"); a data de nascimento sai da
 * idade aproximada (1º de janeiro do ano estimado; sem idade, adulto de 30 anos) e fica marcada
 * como estimada. Sem consentimento: ele é pedido quando a pessoa for identificada.
 */
export function montarNaoIdentificado(
  atendimento: Pick<Atendimento, 'id' | 'provisorio'>,
  maiorNumero: number,
  hoje: string,
): NovoPaciente {
  const ano = Number(hoje.slice(0, 4)) - (atendimento.provisorio?.idadeAproximada ?? 30);
  const descricao = atendimento.provisorio?.descricao?.trim();
  return {
    nome: t.identificacao.nomeNaoIdentificado(String(maiorNumero + 1).padStart(4, '0')),
    dataNascimento: `${String(Math.max(ano, 1900)).padStart(4, '0')}-01-01`,
    sexo: atendimento.provisorio?.sexo ?? 'nao_informado',
    telefone: '',
    convenio: { tipo: 'particular' },
    semDocumento: {
      motivo: 'nao_identificado',
      ...(descricao ? { descricao: descricao.slice(0, 500) } : {}),
      idadeEstimada: true,
      atendimentoId: atendimento.id,
    },
    ativo: true,
  };
}

/** Prefixo do nome do não identificado (para a busca da API: `nome like 'Não identificado %'`). */
export const prefixoNaoIdentificado = () => t.identificacao.nomeNaoIdentificado('');

/**
 * O número do próximo não identificado: o maior entre os nomes no padrão, mais 1. Quem já foi
 * identificado (e mudou de nome) deixa de contar, mas os números dos que estão no padrão não se
 * repetem.
 */
export function proximoNaoIdentificado(nomes: readonly string[]): number {
  const prefixo = normalizarNome(prefixoNaoIdentificado());
  let maior = 0;
  for (const nome of nomes) {
    const n = normalizarNome(nome);
    if (!n.startsWith(prefixo)) continue;
    const numero = Number(nome.trim().split(' ').pop());
    if (Number.isInteger(numero) && numero > maior) maior = numero;
  }
  return maior;
}
