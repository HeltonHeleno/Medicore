/**
 * Fase 47 (BL-16.1) — As colunas dos modelos de importação. O cabeçalho do arquivo é comparado
 * sem acento, maiúscula ou pontuação ("Data de nascimento" = "data_nascimento" = "DATA NASCIMENTO").
 *
 * `campo` é o caminho no esquema do formulário: o erro do zod volta para a coluna certa.
 */
import { t } from '../i18n/pt-BR';
import type { TipoImportacao } from '../types/importacao';
import { arquivoCsv } from './csv';

export interface ColunaImportacao {
  chave: string;
  rotulo: string;
  campo: string;
  obrigatoria?: boolean;
  /** Valor da linha de exemplo do modelo (fictício). */
  exemplo: string;
}

const c = (
  chave: string,
  rotulo: string,
  campo: string,
  exemplo = '',
  obrigatoria = false,
): ColunaImportacao => ({ chave, rotulo, campo, exemplo, obrigatoria });

/** BL-16.1: o paciente de exemplo é fictício (o CPF é o de teste conhecido, 529.982.247-25). */
export const COLUNAS_PACIENTE: readonly ColunaImportacao[] = [
  c('nome', 'Nome', 'nome', 'Maria Exemplo da Silva', true),
  c('nomeSocial', 'Nome social', 'nomeSocial'),
  c('cpf', 'CPF', 'cpf', '529.982.247-25'),
  c('tipoDocumento', 'Outro documento', 'documento.tipo'),
  c('numeroDocumento', 'Número do documento', 'documento.numero'),
  c('paisEmissor', 'País emissor', 'documento.paisEmissor'),
  c('dataNascimento', 'Data de nascimento', 'dataNascimento', '15/03/1985', true),
  c('sexo', 'Sexo', 'sexo', 'Feminino', true),
  c('telefone', 'Telefone', 'telefone', '(11) 91234-5678'),
  c('email', 'E-mail', 'email', 'maria.exemplo@exemplo.com.br'),
  c('cep', 'CEP', 'endereco.cep'),
  c('logradouro', 'Logradouro', 'endereco.logradouro'),
  c('numero', 'Número', 'endereco.numero'),
  c('complemento', 'Complemento', 'endereco.complemento'),
  c('bairro', 'Bairro', 'endereco.bairro'),
  c('cidade', 'Cidade', 'endereco.cidade'),
  c('uf', 'UF', 'endereco.uf'),
  c('convenio', 'Convênio', 'convenio.nome', 'Particular'),
  c('plano', 'Plano', 'convenio.planoId'),
  c('carteirinha', 'Carteirinha', 'convenio.carteirinha'),
  c('validadeCarteirinha', 'Validade da carteirinha', 'convenio.validade'),
  c('tipoSanguineo', 'Tipo sanguíneo', 'tipoSanguineo'),
  c('responsavelNome', 'Responsável', 'responsavel.nome'),
  c('responsavelCpf', 'CPF do responsável', 'responsavel.cpf'),
  c('responsavelParentesco', 'Parentesco do responsável', 'responsavel.parentesco'),
  c('responsavelTelefone', 'Telefone do responsável', 'responsavel.telefone'),
  c('observacoes', 'Observações', 'observacoes'),
  c('consentimentoLgpd', 'Consentimento LGPD', 'consentimentoLgpd', 'Sim', true),
];

export const DIAS_COLUNAS = [
  'domingo',
  'segunda',
  'terca',
  'quarta',
  'quinta',
  'sexta',
  'sabado',
] as const;
const ROTULOS_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const EXEMPLO_DIAS = ['', '08:00-12:00 14:00-18:00', '', '08:00-12:00', '', '13:00-17:00', ''];

/** BL-16.1: o médico de exemplo é fictício; os dias têm até 3 horários separados por espaço. */
export const COLUNAS_MEDICO: readonly ColunaImportacao[] = [
  c('nome', 'Nome', 'nome', 'Paulo Exemplo Souza', true),
  c('tratamento', 'Tratamento', 'tratamento', 'Dr.', true),
  c('crm', 'CRM', 'crm.numero', '123456', true),
  c('ufCrm', 'UF do CRM', 'crm.uf', 'SP', true),
  c('departamento', 'Departamento', 'departamentoId', 'Cardiologia', true),
  c('telefone', 'Telefone', 'telefone', '(11) 3456-7890', true),
  c('email', 'E-mail', 'email', 'paulo.exemplo@exemplo.com.br', true),
  c('duracao', 'Duração da consulta (min)', 'disponibilidade.duracaoPadraoMin', '30', true),
  ...DIAS_COLUNAS.map((d, i) =>
    c(d, ROTULOS_DIAS[i]!, `disponibilidade.semana.${i}`, EXEMPLO_DIAS[i]),
  ),
];

export const COLUNAS: Record<TipoImportacao, readonly ColunaImportacao[]> = {
  pacientes: COLUNAS_PACIENTE,
  medicos: COLUNAS_MEDICO,
};

/** BL-16.1: o modelo, com o cabeçalho e uma linha de exemplo. */
export function modeloCsv(tipo: TipoImportacao) {
  const cols = COLUNAS[tipo];
  return arquivoCsv(`modelo-${tipo}.csv`, [cols.map((x) => x.rotulo), cols.map((x) => x.exemplo)]);
}

/** O rótulo da coluna de um caminho do esquema (`endereco.cep` → "CEP"). */
export function colunaDoCampo(tipo: TipoImportacao, caminho: string): string | undefined {
  const cols = COLUNAS[tipo];
  const exata = cols.find((x) => x.campo === caminho);
  if (exata) return exata.rotulo;
  const prefixo = cols.find((x) => caminho.startsWith(`${x.campo}.`));
  if (prefixo) return prefixo.rotulo;
  // "responsavel" (o responsável inteiro) → a primeira coluna do grupo.
  if (caminho.startsWith('disponibilidade')) return undefined;
  return cols.find((x) => x.campo.startsWith(`${caminho}.`))?.rotulo;
}

/** Os rótulos dos sexos e dos tipos de documento aceitos (com o código). */
export const ROTULOS_SEXO = t.pacientes.sexos;
