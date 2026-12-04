/**
 * Fase 33 (BL-18) — Textos das alergias estruturadas: registrar, inativar, "sem alergias
 * conhecidas", revisar o texto antigo e o alerta da dispensação. Fora do pacote inicial.
 */
import type { TipoAlergia } from '../../types/paciente';

export const tal = {
  titulo: 'Alergias do paciente',
  registrar: 'Registrar alergia',
  semAlergias: 'Sem alergias conhecidas',
  semAlergiasAcao: 'Registrar "sem alergias conhecidas"',
  semAlergiasRegistrado: (data: string, autor: string) =>
    `Sem alergias conhecidas — registrado em ${data} por ${autor}.`,
  naoInformadas: 'Nenhuma alergia registrada. "Não informadas" não é o mesmo que "sem alergias".',
  historico: 'Histórico',
  inativas: (n: number) => (n === 1 ? '1 inativa' : `${n} inativas`),
  inativar: 'Inativar',
  inativarTitulo: (nome: string) => `Inativar a alergia a ${nome}?`,
  inativarDescricao: 'A alergia sai dos alertas e fica no histórico do paciente.',
  inativada: (data: string, motivo: string) => `Inativada em ${data}: ${motivo}`,
  naoCodificada: 'não codificada',
  naoCodificadaAjuda:
    'Fora do catálogo: o alerta da farmácia compara pelo texto (pode deixar passar nomes diferentes).',
  doTextoAntigo: 'do texto antigo',
  registradaPor: (data: string, autor: string) => `${data} · ${autor}`,

  campos: {
    substancia: 'Substância',
    substanciaAjuda: 'Busque no catálogo. Se não achar, use o texto digitado (não codificada).',
    usarTexto: (texto: string) => `Usar "${texto}" (não codificada)`,
    tipo: 'Tipo',
    reacao: 'Reação',
    reacaoAjuda: 'Ex.: urticária, edema de glote, broncoespasmo',
    gravidade: 'Gravidade',
    origem: 'Origem',
    motivo: 'Motivo',
    motivoAjuda: 'Ex.: descartada após teste de provocação',
  },
  tipos: {
    medicamento: 'Medicamento',
    alimento: 'Alimento',
    latex: 'Látex',
    contraste: 'Contraste',
    outro: 'Outro',
  } satisfies Record<TipoAlergia, string>,
  gravidades: {
    leve: 'Leve',
    moderada: 'Moderada',
    grave: 'Grave',
    anafilaxia: 'Anafilaxia',
  },
  origens: { relatada: 'Relatada', confirmada: 'Confirmada' },

  sucesso: {
    registrada: (nome: string) => `Alergia a ${nome} registrada.`,
    inativada: (nome: string) => `Alergia a ${nome} inativada.`,
    semAlergias: 'Registrado: sem alergias conhecidas.',
    revisada: 'Alergias revisadas.',
  },

  // BL-18.4
  revisar: {
    aviso: 'Alergias em texto antigo, a revisar',
    avisoAjuda:
      'O texto abaixo veio do cadastro antigo. Confirme cada sugestão (ou corrija) para o alerta da farmácia passar a usar o código.',
    acao: 'Revisar',
    titulo: 'Revisar as alergias do texto antigo',
    texto: 'Texto antigo',
    sugestao: (termo: string) => `Do texto: "${termo}"`,
    incluir: 'Incluir',
    nenhuma: 'Nenhuma sugestão tirada do texto. Registre as alergias à mão, se houver.',
    acrescentar: 'Acrescentar outra',
    confirmar: 'Confirmar revisão',
    semItens: 'Confirmar sem nenhuma alergia do texto',
    listaDescricao:
      'Cadastros com alergias em texto livre, de antes da lista estruturada. Enquanto não forem revisados, o alerta da farmácia segue pelo texto.',
    listaVazia: 'Nenhum cadastro com alergias a revisar.',
    colunas: { paciente: 'Paciente', texto: 'Texto antigo', acoes: 'Ações' },
    total: (n: number) => (n === 1 ? '1 paciente' : `${n} pacientes`),
  },

  // BL-18.5
  dispensacao: {
    porCodigo: (substancia: string, gravidade: string) =>
      `Alergia registrada a ${substancia} (${gravidade}).`,
    porTexto: 'Verificação por texto: alergia não codificada.',
    porTextoAntigo: 'Verificação pelo texto antigo, ainda não revisado.',
    segundoProfissional: 'Segundo profissional que confirmou',
    segundoProfissionalAjuda:
      'Anafilaxia: outra pessoa da equipe confere a dispensação. Informe o nome completo.',
    segundoProfissionalObrigatorio:
      'Anafilaxia: informe o segundo profissional que confirmou a dispensação.',
  },

  erros: {
    repetida: 'Esta substância já está entre as alergias ativas do paciente.',
    naoEncontrada: 'Alergia não encontrada.',
    jaInativa: 'Esta alergia já está inativa.',
    comAlergias:
      'O paciente tem alergias ativas ou texto a revisar: "sem alergias conhecidas" não se aplica.',
    nadaARevisar: 'Não há texto antigo a revisar neste cadastro.',
    codigoDesconhecido: 'Substância fora do catálogo.',
  },
};
