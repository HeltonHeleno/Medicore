/**
 * Fase 45 (BL-14.1) — Operadoras de demonstração. **Fictícias**: nomes inventados e registros na
 * ANS da faixa 9999xx, que não pertencem a nenhuma operadora real. As do hospital (e os registros
 * de verdade) vêm do faturamento (👤). Os pacientes de exemplo continuam com o convênio em texto
 * livre ("a revisar", BL-14.2).
 */
import type { Operadora } from '../types';

export function gerarOperadoras(momento: string): Operadora[] {
  const base = { versao: 1, criadoEm: momento, atualizadoEm: momento, ativa: true };
  return [
    {
      ...base,
      id: 'op-vida-plena',
      nome: 'Vida Plena Saúde (demonstração)',
      registroAns: '999901',
      planos: [
        { id: 'pl-vp-essencial', nome: 'Essencial', ativo: true, exigemAutorizacao: ['10101020'] },
        { id: 'pl-vp-completo', nome: 'Completo', ativo: true, exigemAutorizacao: [] },
      ],
    },
    {
      ...base,
      id: 'op-cuidar-mais',
      nome: 'Cuidar Mais (demonstração)',
      registroAns: '999902',
      planos: [
        {
          id: 'pl-cm-ambulatorial',
          nome: 'Ambulatorial',
          ativo: true,
          exigemAutorizacao: ['10101020', '10102019'],
        },
      ],
    },
  ];
}
