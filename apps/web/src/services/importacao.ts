/**
 * Fase 47 (BL-16.2, D50) — Importação de cadastros no modo navegador: a mesma pré-visualização da
 * API (domínio), com os cadastros do armazenamento local; a gravação roda numa transação (se o
 * armazenamento encher no meio, nada fica gravado). No modo API, `api/importacao.ts`.
 */
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { tim } from '@medicore/dominio/i18n/pt-BR/importacao';
import {
  previaImportacao as previaDoDominio,
  resultadoImportacao,
  semDados,
  type PreviaComDados,
} from '@medicore/dominio/importacao/previa';
import type { DadosMedico } from '@medicore/dominio/schemas/medico';
import type { DadosPaciente } from '@medicore/dominio/schemas/paciente';
import type {
  PreviaImportacao,
  ProblemaLinha,
  ResultadoImportacao,
  TipoImportacao,
} from '@medicore/dominio/types/importacao';
import { registrarAtividade } from './atividades';
import { repoMedicos, repoOperadoras, repoPacientes } from './colecoes';
import { executar } from './infra';
import { inserirMedico } from './medicos';
import { inserirPaciente, regrasParaInserir } from './pacientes';
import { transacao } from './repositorio';

const previaLocal = (tipo: TipoImportacao, conteudo: string): PreviaComDados =>
  previaDoDominio(tipo, conteudo, {
    pacientes: tipo === 'pacientes' ? repoPacientes.todos() : [],
    medicos: tipo === 'medicos' ? repoMedicos.todos() : [],
    operadoras: tipo === 'pacientes' ? repoOperadoras.todos() : [],
  });

/** BL-16.2: confere cada linha (nada é gravado). */
export const previaImportacao = (
  tipo: TipoImportacao,
  conteudo: string,
): Promise<PreviaImportacao> => executar(() => semDados(previaLocal(tipo, conteudo)));

/** D50: grava só as linhas válidas, de uma vez. */
export async function importarCadastros(
  tipo: TipoImportacao,
  conteudo: string,
): Promise<ResultadoImportacao> {
  const regras = tipo === 'pacientes' ? await regrasParaInserir() : undefined;
  return executar(() =>
    transacao(() => {
      const previa = previaLocal(tipo, conteudo);
      if (previa.problemaArquivo) throw new ErroValidacao({ conteudo: previa.problemaArquivo });
      const falhas = new Map<number, ProblemaLinha>();
      for (const v of previa.validos) {
        try {
          if (previa.tipo === 'pacientes') {
            inserirPaciente(regras!, v.dados as DadosPaciente, { atividade: false });
          } else {
            inserirMedico(v.dados as DadosMedico, { atividade: false });
          }
        } catch (erro) {
          // As regras conferem antes de gravar: a linha recusada não deixa nada pela metade.
          if (!(erro instanceof ErroConflito)) throw erro;
          falhas.set(v.linha, { mensagem: erro.message });
        }
      }
      const r = resultadoImportacao(semDados(previa), falhas);
      if (r.importadas > 0) {
        registrarAtividade('cadastros_importados', tim.atividade(r.importadas, tipo));
      }
      return r;
    }),
  );
}
