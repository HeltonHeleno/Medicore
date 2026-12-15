/** Fase 50 (BL-31, D53) — Contrato do painel de chamada (a TV) e dos painéis cadastrados. */
import { z } from 'zod';
import { CORES_RISCO } from '../types/emergencia';

const instante = z.string();

export const painelChamada = z.object({
  geradoEm: instante,
  chamadas: z.array(
    z.object({ chave: z.string(), numero: z.string(), sala: z.string(), em: instante }),
  ),
  esperas: z.array(
    z.object({
      cor: z.enum(CORES_RISCO as [string, ...string[]]),
      mediaMin: z.number().int().nullable(),
      aguardando: z.number().int(),
    }),
  ),
});

export const dispositivoPainel = z.object({
  id: z.string(),
  nome: z.string(),
  criadoEm: instante,
  criadoPor: z.string().optional(),
  ativadoEm: instante.optional(),
  revogadoEm: instante.optional(),
});

export const novoPainel = z.object({
  nome: z.string().trim().min(3, 'Informe o nome do painel').max(80),
});

/** O token só volta aqui, ao criar (no banco fica só o hash). */
export const painelCriado = z.object({ painel: dispositivoPainel, token: z.string() });

/** A TV troca o token do link por um cookie (o token não fica na URL nem no histórico). */
export const ligarPainel = z.object({ token: z.string().min(20).max(200) });
