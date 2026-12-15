/** Fase 42 (BL-06, R-TR1) — Contrato do canal de eventos. */
import { describe, expect, it } from 'vitest';
import {
  avisoDoBanco,
  COLECAO_DA_TABELA,
  DURACAO_CONEXAO_MS,
  eventoMudanca,
  INTERVALO_PING_MS,
  LEITURA_DA_COLECAO,
  TABELAS_COM_EVENTOS,
} from '../contrato/eventos';
import { ACOES } from '../permissoes';

describe('canal de eventos', () => {
  it('cada tabela vira uma coleção com a ação de leitura definida', () => {
    expect(TABELAS_COM_EVENTOS).toHaveLength(20); // Fase 44: + lista_espera; Fase 45: + operadoras, procedimentos_padrao; Fase 46: + lembretes; Fase 48: + prescricoes
    for (const t of TABELAS_COM_EVENTOS) {
      const colecao = COLECAO_DA_TABELA[t];
      expect(ACOES).toContain(LEITURA_DA_COLECAO[colecao]);
    }
    // Os nomes que as telas assinam (repositório do navegador).
    expect(COLECAO_DA_TABELA.bloqueios_agenda).toBe('bloqueios');
    expect(COLECAO_DA_TABELA.solicitacoes).toBe('solicitacoes_leito');
    expect(COLECAO_DA_TABELA.resumos).toBe('resumos_mensais');
    expect(COLECAO_DA_TABELA.lista_espera).toBe('lista_espera');
  });

  it('o aviso do banco e o evento só têm coleção, id e versão (R-TR1)', () => {
    expect(avisoDoBanco.parse({ t: 'leitos', id: 'L1', v: 3 })).toEqual({
      t: 'leitos',
      id: 'L1',
      v: 3,
    });
    expect(avisoDoBanco.parse({ t: 'leitos', id: null, v: null }).id).toBeNull();
    expect(avisoDoBanco.safeParse({ id: 'x' }).success).toBe(false);
    expect(Object.keys(eventoMudanca.shape).sort()).toEqual(['colecao', 'id', 'versao']);
  });

  it('a conexão fecha antes do limite de 300 s dos proxies, com ping bem antes', () => {
    expect(DURACAO_CONEXAO_MS).toBeLessThan(300_000);
    expect(INTERVALO_PING_MS * 2).toBeLessThan(60_000);
  });
});
