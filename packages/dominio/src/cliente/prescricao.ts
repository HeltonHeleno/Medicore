/**
 * Fase 48 (BL-21) — Cliente HTTP da prescrição, com as mesmas assinaturas do serviço do navegador
 * (`apps/web/src/services/prescricao.ts`). A versão carregada vai no `If-Match`.
 */
import type { EntradaAdministracao, EntradaPrescricao } from '../schemas/prescricao';
import type { PlanoDeCuidados, PrescricaoDetalhada } from '../types/prescricao';
import { criarChamada, type TransporteApi } from './cadastros';

const enc = encodeURIComponent;

/** A assinatura (D51): senha e, se o usuário tiver MFA, o código do autenticador. */
export interface Assinatura {
  senha?: string;
  codigo?: string;
}

export interface SugestaoDispensacao {
  prescricao: PrescricaoDetalhada;
  itens: { medicamentoId: string; quantidade: number }[];
}

export function criarClientePrescricao(transporte: TransporteApi) {
  const chamar = criarChamada(transporte);
  const post = <T>(caminho: string, corpo?: unknown, versao?: number) =>
    chamar<T>({ metodo: 'POST', caminho, corpo, versao });
  const item = (id: string, itemId: string, acao: string) =>
    `/prescricoes/${enc(id)}/itens/${enc(itemId)}/${acao}`;

  return {
    listarPrescricoes: (internacaoId: string) =>
      chamar<PrescricaoDetalhada[]>({
        metodo: 'GET',
        caminho: '/prescricoes',
        consulta: { internacaoId },
      }),
    obterPrescricao: (id: string) =>
      chamar<PrescricaoDetalhada>({ metodo: 'GET', caminho: `/prescricoes/${enc(id)}` }),
    planoDeCuidados: (setorId?: string) =>
      chamar<PlanoDeCuidados>({
        metodo: 'GET',
        caminho: '/prescricoes/plano',
        consulta: { setorId },
      }),
    sugestaoDispensacao: (id: string) =>
      chamar<SugestaoDispensacao>({
        metodo: 'GET',
        caminho: `/prescricoes/${enc(id)}/dispensacao`,
      }),
    prescrever: (entrada: EntradaPrescricao, assinatura: Assinatura) =>
      post<PrescricaoDetalhada>('/prescricoes', { ...entrada, assinatura }),
    renovar: (id: string, entrada: EntradaPrescricao, assinatura: Assinatura, versao: number) =>
      post<PrescricaoDetalhada>(
        `/prescricoes/${enc(id)}/renovar`,
        { ...entrada, assinatura },
        versao,
      ),
    assumir: (id: string, versao: number, medicoId?: string) =>
      post<PrescricaoDetalhada>(`/prescricoes/${enc(id)}/assumir`, { medicoId }, versao),
    suspenderItem: (id: string, itemId: string, motivo: string, versao: number) =>
      post<PrescricaoDetalhada>(item(id, itemId, 'suspender'), { motivo }, versao),
    aprazarItem: (id: string, itemId: string, inicio: string, versao: number) =>
      post<PrescricaoDetalhada>(item(id, itemId, 'aprazar'), { inicio }, versao),
    ajustarHorario: (
      id: string,
      itemId: string,
      dados: { de: string; para: string; motivo: string },
      versao: number,
    ) => post<PrescricaoDetalhada>(item(id, itemId, 'ajustar'), dados, versao),
    administrar: (id: string, itemId: string, dados: EntradaAdministracao, versao: number) =>
      post<PrescricaoDetalhada>(item(id, itemId, 'administracoes'), dados, versao),
  };
}

export type ClientePrescricao = ReturnType<typeof criarClientePrescricao>;
