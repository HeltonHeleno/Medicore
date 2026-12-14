/**
 * Fase 45 (BL-14, D48) — As regras de convênio que o cadastro de pacientes e a agenda usam no
 * modo navegador: as mesmas de `apps/api/src/servicos/convenios.ts` (`conferirConvenioPaciente`)
 * e de `consultas.ts` (`procedimentoDaConsulta`), com as contas do domínio.
 *
 * Carregado sob demanda por `pacientes.ts` e `consultas.ts` (fora do pacote inicial, 14.5).
 */
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { tcv } from '@medicore/dominio/i18n/pt-BR/convenios';
import type {
  Consulta,
  Convenio,
  PadroesProcedimento,
  Paciente,
  TipoConsulta,
} from '@medicore/dominio/types';
import { TIPOS_CONSULTA } from '@medicore/dominio/types';
import { autoria } from '@medicore/dominio/utils/autor';
import {
  conferirConvenio,
  PADROES_INICIAIS,
  procedimentoEAutorizacao,
} from '@medicore/dominio/utils/convenios';
import { agora } from '@medicore/dominio/utils/relogio';
import { tabelaTuss } from '@medicore/dominio/utils/tuss-registro';
import { repoOperadoras, repoPadroes } from './colecoes';

/** BL-14.3: o padrão gravado de cada tipo; sem registro, o do domínio. */
export function padroesLocais(): PadroesProcedimento {
  const padroes = { ...PADROES_INICIAIS };
  for (const l of repoPadroes.todos()) {
    if ((TIPOS_CONSULTA as readonly string[]).includes(l.id)) {
      padroes[l.id as TipoConsulta] = l.codigo;
    }
  }
  return padroes;
}

/** R-CV3: confere e devolve o convênio com o nome da operadora; falha vira erro no campo. */
export function conferirConvenioPaciente(novo: Convenio, anterior?: Convenio): Convenio {
  const r = conferirConvenio(repoOperadoras.todos(), novo, anterior);
  if ('convenio' in r) return r.convenio;
  const { campo, codigo } = r.falha;
  if (codigo === 'convenio_inativo') {
    throw new ErroConflito(
      'convenio_inativo',
      campo === 'convenio.planoId' ? tcv.conflitos.planoInativo : tcv.conflitos.operadoraInativa,
      { campo },
    );
  }
  throw new ErroValidacao({
    [campo]:
      campo === 'convenio.planoId'
        ? tcv.conflitos.planoNaoEncontrado
        : tcv.conflitos.operadoraNaoEncontrada,
  });
}

/** BL-14.3 e BL-14.4: o procedimento da consulta e a autorização que o plano exige. */
export function procedimentoDaConsulta(
  paciente: Paciente,
  dados: { tipo: TipoConsulta; procedimentoCodigo?: string; numeroAutorizacao?: string },
  anterior?: Consulta,
): Pick<Consulta, 'procedimento' | 'autorizacao'> {
  const r = procedimentoEAutorizacao({
    padroes: padroesLocais(),
    tabela: tabelaTuss().porCodigo,
    operadoras: repoOperadoras.todos(),
    convenio: paciente.convenio,
    tipo: dados.tipo,
    escolhido: dados.procedimentoCodigo,
    numero: dados.numeroAutorizacao,
    anterior,
    agora: agora().toISOString(),
    autor: autoria().autor,
  });
  if (r === 'invalido')
    throw new ErroValidacao({ procedimentoCodigo: tcv.procedimentoDesconhecido });
  return r;
}
