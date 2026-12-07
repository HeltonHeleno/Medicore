/** Fase 37 (BL-44) — Notificações no modo API: calculadas no servidor para o usuário da sessão. */
import { criarClienteNotificacoes } from '@medicore/dominio/cliente/notificacoes';
import type * as L from '../notificacoes';
import { transporte } from './cliente';

const c = criarClienteNotificacoes(transporte);

export const listarNotificacoes: typeof L.listarNotificacoes = c.listar;
export const marcarLidas: typeof L.marcarLidas = c.marcarLidas;
export const obterPreferencias: typeof L.obterPreferencias = c.preferencias;
export const salvarPreferencias: typeof L.salvarPreferencias = c.salvarPreferencias;
