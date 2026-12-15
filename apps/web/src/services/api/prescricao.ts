/**
 * Fase 48 (BL-21) — Modo API: toma o lugar de `services/prescricao.ts`. A assinatura (senha e, com
 * MFA, o código) vai no corpo de prescrever e renovar; o médico que assina é o do usuário (D51).
 */
import { criarClientePrescricao } from '@medicore/dominio/cliente/prescricao';
import type * as L from '../prescricao';
import { transporte } from './cliente';

const c = criarClientePrescricao(transporte);

/** Com login: a tela pede a senha (e o código do autenticador). */
export const ASSINATURA_COM_SENHA = true;
export const listarPrescricoes: typeof L.listarPrescricoes = c.listarPrescricoes;
export const obterPrescricao: typeof L.obterPrescricao = c.obterPrescricao;
export const planoDeCuidados: typeof L.planoDeCuidados = c.planoDeCuidados;
export const sugestaoDispensacao: typeof L.sugestaoDispensacao = c.sugestaoDispensacao;
export const prescrever: typeof L.prescrever = c.prescrever;
export const renovar: typeof L.renovar = c.renovar;
export const assumir: typeof L.assumir = c.assumir;
export const suspenderItem: typeof L.suspenderItem = c.suspenderItem;
export const aprazarItem: typeof L.aprazarItem = c.aprazarItem;
export const ajustarHorario: typeof L.ajustarHorario = c.ajustarHorario;
export const administrar: typeof L.administrar = c.administrar;
