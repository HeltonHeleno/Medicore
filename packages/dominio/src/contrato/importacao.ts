/**
 * Fase 47 (BL-16, D50) — Contrato da importação (pré-visualização e gravação, o mesmo arquivo nas
 * duas) e das exportações das listas (os filtros são os das listas).
 */
import { z } from 'zod';
import { IMPORTACAO_MAX_CARACTERES } from '../config/limites';
import { TIPOS_IMPORTACAO } from '../types/importacao';
import { filtrosAgenda, filtrosMedicos, filtrosPacientes } from './cadastros';

export const tipoImportacao = z.enum(TIPOS_IMPORTACAO);

/** O texto do arquivo (já decodificado pelo navegador: UTF-8 ou o CSV do Excel). */
export const arquivoImportacao = z.object({
  conteudo: z.string().max(IMPORTACAO_MAX_CARACTERES),
});

const problemaLinha = z.object({ coluna: z.string().optional(), mensagem: z.string() });

export const previaImportacao = z.object({
  tipo: tipoImportacao,
  total: z.number().int(),
  validas: z.number().int(),
  invalidas: z.number().int(),
  problemaArquivo: z.string().optional(),
  colunasIgnoradas: z.array(z.string()),
  linhas: z.array(
    z.object({
      linha: z.number().int(),
      nome: z.string(),
      valida: z.boolean(),
      erros: z.array(problemaLinha),
      avisos: z.array(problemaLinha),
    }),
  ),
});

export const resultadoImportacao = previaImportacao.extend({ importadas: z.number().int() });

/** As exportações aceitam os filtros das telas (a paginação e a ordem não mudam o arquivo). */
export const filtrosExportacaoPacientes = filtrosPacientes;
export const filtrosExportacaoMedicos = filtrosMedicos;
export const filtrosExportacaoConsultas = filtrosAgenda;
