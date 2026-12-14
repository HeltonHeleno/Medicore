/**
 * Fase 44 — Modo API: no servidor, a saída da lista de espera faz parte do agendamento
 * (`POST /consultas`); aqui não há nada a fazer.
 */
import type * as L from '../espera-saida';

export const encerrarAtendidos: typeof L.encerrarAtendidos = () => undefined;
