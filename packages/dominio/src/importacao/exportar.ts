/**
 * Fase 47 (BL-16.3) — As listas de pacientes, médicos e consultas em CSV (para o Excel em
 * português). O documento do paciente sai oculto ("***.982.247-**"), salvo para quem pode ver o CPF
 * completo (BL-03). A lista de médicos usa as colunas do modelo de importação.
 */
import { nomeDepartamento } from '../config/departamentos';
import { t } from '../i18n/pt-BR';
import { tim } from '../i18n/pt-BR/importacao';
import type { ConsultaDetalhada } from '../types/consulta';
import type { ArquivoCsv, ListaExportacao } from '../types/importacao';
import type { Medico } from '../types/medico';
import type { Paciente } from '../types/paciente';
import { formatarData, dataDoInstante, horaDoInstante, hojeNoFuso } from '../utils/datas';
import { rotuloDocumentoOculto } from '../utils/documentos-texto';
import { mascararCpf, mascararTelefone } from '../utils/mascaras';
import { COLUNAS_MEDICO, DIAS_COLUNAS } from './colunas';
import { arquivoCsv } from './csv';

export const nomeDaExportacao = (lista: ListaExportacao, hoje = hojeNoFuso()) =>
  `${tim.arquivos[lista]}-${hoje}.csv`;

const situacao = (ativo: boolean) => (ativo ? tim.ativo : tim.inativo);

/** O documento por inteiro (CPF formatado, tipo e número) ou o motivo de estar sem. */
function documentoCompleto(p: Pick<Paciente, 'cpf' | 'documento' | 'semDocumento'>): string {
  if (p.documento) return `${t.identificacao.tipos[p.documento.tipo]} ${p.documento.numero}`;
  if (p.cpf) return mascararCpf(p.cpf);
  return t.identificacao.motivos[p.semDocumento?.motivo ?? 'outro'];
}

export function pacientesEmCsv(
  pacientes: readonly Paciente[],
  opcoes: { verCpf: boolean; hoje?: string },
): ArquivoCsv {
  const f = tim.colunasPaciente;
  return arquivoCsv(nomeDaExportacao('pacientes', opcoes.hoje), [
    [
      f.nome,
      f.nomeSocial,
      f.documento,
      f.dataNascimento,
      f.sexo,
      f.telefone,
      f.email,
      f.cidade,
      f.uf,
      f.convenio,
      tim.colunas.situacao,
    ],
    ...pacientes.map((p) => [
      p.nome,
      p.nomeSocial ?? '',
      opcoes.verCpf ? documentoCompleto(p) : rotuloDocumentoOculto(p),
      formatarData(p.dataNascimento),
      t.pacientes.sexos[p.sexo],
      p.telefone ? mascararTelefone(p.telefone) : '',
      p.email ?? '',
      p.endereco?.cidade ?? '',
      p.endereco?.uf ?? '',
      p.convenio.tipo === 'convenio' ? p.convenio.nome : tim.particular,
      situacao(p.ativo),
    ]),
  ]);
}

/** "08:00-12:00 14:00-18:00" (o formato da importação). */
const janelasEmTexto = (js: readonly { inicio: string; fim: string }[]) =>
  js.map((j) => `${j.inicio}-${j.fim}`).join(' ');

export function medicosEmCsv(medicos: readonly Medico[], hoje?: string): ArquivoCsv {
  return arquivoCsv(nomeDaExportacao('medicos', hoje), [
    [...COLUNAS_MEDICO.map((c) => c.rotulo), tim.colunas.situacao],
    ...medicos.map((m) => [
      m.nome,
      m.tratamento,
      m.crm.numero,
      m.crm.uf,
      nomeDepartamento(m.departamentoId),
      mascararTelefone(m.telefone),
      m.email,
      String(m.disponibilidade.duracaoPadraoMin),
      ...DIAS_COLUNAS.map((_, i) => janelasEmTexto(m.disponibilidade.semana[i] ?? [])),
      situacao(m.ativo),
    ]),
  ]);
}

export function consultasEmCsv(consultas: readonly ConsultaDetalhada[], hoje?: string): ArquivoCsv {
  const a = t.agenda;
  return arquivoCsv(nomeDaExportacao('consultas', hoje), [
    [
      tim.colunasConsulta.data,
      tim.colunasConsulta.inicio,
      tim.colunasConsulta.fim,
      tim.colunasConsulta.paciente,
      tim.colunasConsulta.medico,
      tim.colunasConsulta.departamento,
      tim.colunasConsulta.tipo,
      tim.colunasConsulta.procedimento,
      tim.colunasConsulta.situacao,
      tim.colunasConsulta.encaixe,
      tim.colunasConsulta.confirmada,
    ],
    ...consultas.map((c) => [
      formatarData(dataDoInstante(c.inicio)),
      horaDoInstante(c.inicio),
      horaDoInstante(c.fim),
      c.pacienteNome,
      c.medicoNome,
      c.departamentoNome,
      a.tipos[c.tipo],
      c.procedimento ? `${c.procedimento.codigo} ${c.procedimento.descricao}` : '',
      t.status[c.status],
      c.encaixe ? tim.sim : tim.nao,
      c.confirmacao ? tim.sim : tim.nao,
    ]),
  ]);
}
