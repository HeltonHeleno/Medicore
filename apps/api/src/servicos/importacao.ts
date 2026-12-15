/**
 * Fase 47 (BL-16.2, D50) — Importação de pacientes e médicos em CSV.
 *
 * - Pré-visualização: a mesma função do navegador (`previaImportacao`), com os cadastros que podem
 *   repetir um documento ou uma pessoa (A20) lidos do banco. Nada é gravado.
 * - Importação: o mesmo arquivo de novo; a pré-visualização roda **dentro** da transação e só as
 *   linhas válidas são gravadas, cada uma num ponto de salvamento: a linha que falhar na gravação
 *   (o mesmo CPF gravado por outra pessoa no meio tempo) fica de fora sem desfazer as outras. Cada
 *   cadastro entra na auditoria pelo gatilho da tabela; o arquivo vira uma atividade.
 */
import { ErroConflito, ErroValidacao } from '@medicore/dominio/erros';
import { tim } from '@medicore/dominio/i18n/pt-BR/importacao';
import {
  previaImportacao,
  resultadoImportacao,
  semDados,
  type ContextoImportacao,
  type PreviaComDados,
} from '@medicore/dominio/importacao/previa';
import type {
  PreviaImportacao,
  ProblemaLinha,
  ResultadoImportacao,
  TipoImportacao,
} from '@medicore/dominio/types/importacao';
import type { DadosMedico } from '@medicore/dominio/schemas/medico';
import type { DadosPaciente } from '@medicore/dominio/schemas/paciente';
import type { Medico, Operadora, Paciente } from '@medicore/dominio/types';
import { chaveDocumento } from '@medicore/dominio/utils/documentos';
import { inArray, or } from 'drizzle-orm';
import type { Banco } from '../banco/conexao';
import { deLinha } from '../banco/conversao';
import { medicos, operadoras, pacientes } from '../banco/esquema';
import { indicePara } from '../seguranca/campos';
import { registrarAtividade } from './atividades';
import type { Executor } from './comum';
import { inserirMedico } from './medicos';
import { inserirPaciente } from './pacientes';

const VAZIO: ContextoImportacao = { pacientes: [], medicos: [], operadoras: [] };

/** Em lotes, para a consulta não passar do limite de parâmetros do PostgreSQL. */
const emLotes = <T>(xs: readonly T[], n = 1000): T[][] =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/**
 * Os cadastros que podem repetir as linhas: mesma data de nascimento, mesmo CPF ou mesmo
 * documento (pelos índices cifrados, Fase 30). Uma primeira passada sem contexto diz quais são.
 */
async function pacientesParecidos(tx: Executor, previa: PreviaComDados): Promise<Paciente[]> {
  if (previa.tipo !== 'pacientes' || previa.validos.length === 0) return [];
  const datas = [...new Set(previa.validos.map((v) => v.dados.dataNascimento))];
  const cpfs = previa.validos.flatMap((v) =>
    v.dados.cpf ? [indicePara('pacientes', 'cpf', v.dados.cpf)] : [],
  );
  const docs = previa.validos.flatMap((v) =>
    v.dados.documento
      ? [indicePara('pacientes', 'documento', chaveDocumento(v.dados.documento))]
      : [],
  );
  const achados = new Map<string, Paciente>();
  const lotes = Math.max(emLotes(datas).length, emLotes(cpfs).length, emLotes(docs).length);
  for (let i = 0; i < lotes; i++) {
    const d = emLotes(datas)[i] ?? [];
    const c = emLotes(cpfs)[i] ?? [];
    const o = emLotes(docs)[i] ?? [];
    const linhas = await tx
      .select()
      .from(pacientes)
      .where(
        or(
          d.length ? inArray(pacientes.dataNascimento, d) : undefined,
          c.length ? inArray(pacientes.cpfHash, c) : undefined,
          o.length ? inArray(pacientes.documentoHash, o) : undefined,
        ),
      );
    for (const l of linhas) achados.set(l.id, deLinha<Paciente>(pacientes, l));
  }
  return [...achados.values()];
}

async function contexto(
  tx: Executor,
  tipo: TipoImportacao,
  texto: string,
): Promise<ContextoImportacao> {
  if (tipo === 'medicos') {
    const ms = (await tx.select().from(medicos)).map((l) => deLinha<Medico>(medicos, l));
    return { ...VAZIO, medicos: ms };
  }
  const ops = (await tx.select().from(operadoras)).map((l) => deLinha<Operadora>(operadoras, l));
  const primeira = previaImportacao(tipo, texto, { ...VAZIO, operadoras: ops });
  return { ...VAZIO, operadoras: ops, pacientes: await pacientesParecidos(tx, primeira) };
}

async function previaNoBanco(
  tx: Executor,
  tipo: TipoImportacao,
  texto: string,
): Promise<PreviaComDados> {
  return previaImportacao(tipo, texto, await contexto(tx, tipo, texto));
}

/** BL-16.2: a pré-visualização (nada é gravado). */
export function previaDoArquivo(
  banco: Banco,
  tipo: TipoImportacao,
  texto: string,
): Promise<PreviaImportacao> {
  return banco.transaction(
    async (tx) => semDados(await previaNoBanco(tx as unknown as Executor, tipo, texto)),
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}

/** A linha que falhou na gravação: o conflito volta como o erro da linha. */
function falhaDaLinha(erro: unknown): ProblemaLinha | undefined {
  if (erro instanceof ErroConflito) return { mensagem: erro.message };
  // Índice único (o mesmo documento gravado por outra transação ao mesmo tempo).
  if ((erro as { code?: string } | null)?.code === '23505') {
    return { mensagem: tim.documentoJaCadastrado('outro cadastro') };
  }
  return undefined;
}

/** BL-16.2 (D50): grava as linhas válidas numa transação e devolve a situação de cada linha. */
export function importarArquivo(
  banco: Banco,
  tipo: TipoImportacao,
  texto: string,
): Promise<ResultadoImportacao> {
  return banco.transaction(async (tx) => {
    const ex = tx as unknown as Executor;
    const previa = await previaNoBanco(ex, tipo, texto);
    if (previa.problemaArquivo) throw new ErroValidacao({ conteudo: previa.problemaArquivo });
    const falhas = new Map<number, ProblemaLinha>();
    for (const v of previa.validos) {
      try {
        await tx.transaction(async (sp) => {
          const e = sp as unknown as Executor;
          if (previa.tipo === 'pacientes') {
            await inserirPaciente(e, v.dados as DadosPaciente, { atividade: false });
          } else {
            await inserirMedico(e, v.dados as DadosMedico, { atividade: false });
          }
        });
      } catch (erro) {
        const falha = falhaDaLinha(erro);
        if (!falha) throw erro;
        falhas.set(v.linha, falha);
      }
    }
    const resultado = resultadoImportacao(semDados(previa), falhas);
    if (resultado.importadas > 0) {
      await registrarAtividade(
        ex,
        'cadastros_importados',
        tim.atividade(resultado.importadas, tipo),
      );
    }
    return resultado;
  });
}
