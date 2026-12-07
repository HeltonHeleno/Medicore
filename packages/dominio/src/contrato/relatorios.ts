/**
 * Fase 36 (BL-40, D41) — Contrato das rotas de relatórios: os filtros (query string) e a forma do
 * relatório, igual a `types/relatorio`. As regras do período (R-RL3) ficam em `relatorios/comum`.
 */
import { z } from 'zod';
import { FORMATOS_EXPORTACAO, TIPOS_RELATORIO } from '../types/relatorio';

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');
const vazioParaNada = <T extends z.ZodType>(e: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), e.optional());

export const tipoRelatorio = z.enum(TIPOS_RELATORIO);
export const formatoExportacao = z.enum(FORMATOS_EXPORTACAO);

export const filtrosRelatorio = z.object({
  de: vazioParaNada(data),
  ate: vazioParaNada(data),
  setorId: vazioParaNada(z.string().max(100)),
  cor: vazioParaNada(z.enum(['vermelho', 'laranja', 'amarelo', 'verde', 'azul'])),
  medicamentoId: vazioParaNada(z.string().max(100)),
  lista: vazioParaNada(z.enum(['A1', 'A2', 'A3', 'B1', 'B2', 'C1', 'C5', 'controlados'])),
  medicoId: vazioParaNada(z.string().max(100)),
  departamentoId: vazioParaNada(z.string().max(100)),
});

export const consultaExportacao = filtrosRelatorio.extend({ formato: formatoExportacao });

const tipoValor = z.enum(['texto', 'inteiro', 'decimal', 'percentual', 'minutos', 'data']);
const valorCelula = z.union([z.string(), z.number(), z.null()]);

export const secaoRelatorio = z.object({
  id: z.string(),
  titulo: z.string(),
  colunas: z.array(z.object({ rotulo: z.string(), tipo: tipoValor })),
  linhas: z.array(z.array(valorCelula)),
  total: z.array(valorCelula).optional(),
  grafico: z.object({ rotulo: z.number().int(), valor: z.number().int() }).optional(),
  nota: z.string().optional(),
});

export const relatorio = z.object({
  tipo: tipoRelatorio,
  titulo: z.string(),
  de: data,
  ate: data,
  filtros: z.array(z.object({ rotulo: z.string(), valor: z.string() })),
  geradoEm: z.string().describe('Data e hora em ISO 8601, UTC'),
  resumo: z.array(
    z.object({
      rotulo: z.string(),
      valor: z.number().nullable(),
      tipo: tipoValor,
      ajuda: z.string().optional(),
    }),
  ),
  secoes: z.array(secaoRelatorio),
});
