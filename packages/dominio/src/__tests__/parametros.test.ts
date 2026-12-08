/**
 * Fase 38 (BL-50, D43, R-CF1, R-CF2) — Registro dos parâmetros: padrões de `limites.ts`, valores
 * em vigor, faixa e ordem dos tempos-alvo; as regras passam a ler o valor em vigor.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RequisicaoApi } from '../cliente/cadastros';
import { criarClienteParametros } from '../cliente/parametros';
import * as limites from '../config/limites';
import {
  CHAVES_PARAMETRO,
  conferirParametros,
  ehChaveParametro,
  GRUPOS_PARAMETRO,
  higienizacaoRefMin,
  PARAMETROS,
  parametro,
  registrarParametros,
  tempoAlvoMin,
  valoresEmVigor,
} from '../config/parametros';
import { alteracaoParametros, filtroHistoricoParametros } from '../contrato/parametros';
import {
  efeitoDaMudanca,
  mensagemDaFalha,
  tcf,
  valorDoParametro,
} from '../i18n/pt-BR/configuracoes';
import { pode } from '../permissoes';
import { calcularPrazo } from '../utils/fila';

afterEach(() => registrarParametros({}));

describe('o inventário (38.0.1)', () => {
  it('cada parâmetro tem padrão de limites.ts dentro da sua faixa', () => {
    for (const c of CHAVES_PARAMETRO) {
      const d = PARAMETROS[c];
      expect(GRUPOS_PARAMETRO).toContain(d.grupo);
      expect(Number.isInteger(d.padrao)).toBe(true);
      expect(d.padrao).toBeGreaterThanOrEqual(d.min);
      expect(d.padrao).toBeLessThanOrEqual(d.max);
      expect(tcf.itens[c].nome).toBeTruthy();
    }
    expect(PARAMETROS['emergencia.tempoAlvo.laranja'].padrao).toBe(limites.TEMPO_ALVO_MIN.laranja);
    expect(PARAMETROS['farmacia.quantidadeAlta'].padrao).toBe(
      limites.LIMITE_CONFIRMACAO_QUANTIDADE,
    );
  });

  it('a chave é reconhecida', () => {
    expect(ehChaveParametro('leitos.reservaDestaqueH')).toBe(true);
    expect(ehChaveParametro('retencao.auditoria')).toBe(false);
  });
});

describe('o registro', () => {
  it('sem nada registrado, vale o padrão', () => {
    expect(parametro('agenda.antecedenciaMaxDias')).toBe(180);
    expect(tempoAlvoMin('laranja')).toBe(10);
    expect(higienizacaoRefMin('terminal')).toBe(60);
    expect(higienizacaoRefMin('isolamento')).toBe(90);
    expect(Object.keys(valoresEmVigor())).toEqual(CHAVES_PARAMETRO);
  });

  it('registra os valores válidos e ignora o resto', () => {
    registrarParametros({
      'emergencia.tempoAlvo.laranja': 15,
      'leitos.higienizacaoIsolamentoMin': 120,
      'farmacia.vencendoDias': 1, // fora da faixa
      'agenda.toleranciaPassadoMin': 2.5, // não inteiro
      'leitos.reservaDestaqueH': '3', // não número
      'outra.coisa': 4, // desconhecida
    });
    expect(tempoAlvoMin('laranja')).toBe(15);
    expect(higienizacaoRefMin('isolamento')).toBe(120);
    expect(parametro('farmacia.vencendoDias')).toBe(60);
    expect(parametro('agenda.toleranciaPassadoMin')).toBe(5);
    expect(parametro('leitos.reservaDestaqueH')).toBe(2);
    // Registrar de novo troca tudo (o que sumiu volta ao padrão).
    registrarParametros({});
    expect(tempoAlvoMin('laranja')).toBe(10);
  });

  it('R-CF2: o prazo da triagem usa o tempo-alvo em vigor na hora', () => {
    const em = '2026-11-09T12:00:00.000Z';
    const antes = calcularPrazo({}, { risco: 'laranja', em });
    registrarParametros({ 'emergencia.tempoAlvo.laranja': 15 });
    const depois = calcularPrazo({}, { risco: 'laranja', em });
    expect(antes).toBe('2026-11-09T12:10:00.000Z');
    expect(depois).toBe('2026-11-09T12:15:00.000Z');
  });
});

describe('R-CF1: conferir uma mudança', () => {
  it('aceita valores inteiros na faixa e em ordem', () => {
    expect(conferirParametros({ 'emergencia.tempoAlvo.laranja': 15 })).toEqual({});
    expect(conferirParametros({ 'leitos.utiAlertaOcupacao': 100 })).toEqual({});
  });

  it('recusa fora da faixa e não inteiro', () => {
    expect(
      conferirParametros({
        'agenda.antecedenciaMaxDias': 1000,
        'leitos.utiAlertaOcupacao': 49,
        'farmacia.quantidadeAlta': 20.5,
      }),
    ).toEqual({
      'agenda.antecedenciaMaxDias': 'parametro_faixa',
      'leitos.utiAlertaOcupacao': 'parametro_faixa',
      'farmacia.quantidadeAlta': 'parametro_inteiro',
    });
  });

  it('os tempos-alvo não diminuem do vermelho ao azul', () => {
    // O amarelo mudado para menos que o laranja: a falha fica no amarelo.
    registrarParametros({ 'emergencia.tempoAlvo.laranja': 30 });
    expect(conferirParametros({ 'emergencia.tempoAlvo.amarelo': 20 })).toEqual({
      'emergencia.tempoAlvo.amarelo': 'parametro_ordem_cores',
    });
    // O laranja mudado para mais que o amarelo em vigor: a falha fica no laranja.
    registrarParametros({ 'emergencia.tempoAlvo.amarelo': 20 });
    expect(conferirParametros({ 'emergencia.tempoAlvo.laranja': 25 })).toEqual({
      'emergencia.tempoAlvo.laranja': 'parametro_ordem_cores',
    });
    // Mudando os dois juntos, em ordem, passa.
    expect(
      conferirParametros({
        'emergencia.tempoAlvo.laranja': 25,
        'emergencia.tempoAlvo.amarelo': 30,
      }),
    ).toEqual({});
  });

  it('as mensagens trazem a faixa e o efeito', () => {
    expect(mensagemDaFalha('emergencia.tempoAlvo.laranja', 'parametro_faixa')).toBe(
      'Use um valor de 5 min a 30 min.',
    );
    expect(mensagemDaFalha('leitos.reservaDestaqueH', 'parametro_faixa')).toBe(
      'Use um valor de 1 hora a 24 horas.',
    );
    expect(mensagemDaFalha('farmacia.quantidadeAlta', 'parametro_inteiro')).toBe(
      tcf.falhas.parametro_inteiro,
    );
    expect(efeitoDaMudanca('emergencia.tempoAlvo.laranja', 10, 15)).toBe(
      'Tempo-alvo do laranja: passa de 10 min para 15 min.',
    );
    expect(valorDoParametro('leitos.utiAlertaOcupacao', 90)).toBe('90%');
    expect(valorDoParametro('farmacia.vencendoDias', 1)).toBe('1 dia');
    expect(valorDoParametro('farmacia.quantidadeAlta', 1)).toBe('1 unidade');
    expect(valorDoParametro('farmacia.quantidadeAlta', 60)).toBe('60 unidades');
  });
});

describe('contrato, cliente e permissões', () => {
  it('a alteração exige chaves conhecidas, inteiros e sem repetição', () => {
    const ok = { mudancas: [{ chave: 'emergencia.tempoAlvo.laranja', de: 10, para: 15 }] };
    expect(alteracaoParametros.safeParse(ok).success).toBe(true);
    expect(alteracaoParametros.safeParse({ mudancas: [] }).success).toBe(false);
    expect(
      alteracaoParametros.safeParse({ mudancas: [{ chave: 'x', de: 1, para: 2 }] }).success,
    ).toBe(false);
    expect(
      alteracaoParametros.safeParse({
        mudancas: [ok.mudancas[0], { ...ok.mudancas[0], para: 20 }],
      }).success,
    ).toBe(false);
    expect(
      alteracaoParametros.safeParse({ mudancas: [{ ...ok.mudancas[0], para: 1.5 }] }).success,
    ).toBe(false);
    expect(filtroHistoricoParametros.safeParse({}).success).toBe(true);
    expect(filtroHistoricoParametros.safeParse({ chave: 'nada' }).success).toBe(false);
  });

  it('só o Administrador altera; Gestão vê', () => {
    expect(pode(['administrador'], 'parametros.editar')).toBe(true);
    expect(pode(['gestao'], 'parametros.editar')).toBe(false);
    expect(pode(['gestao'], 'parametros.ver')).toBe(true);
    expect(pode(['medico'], 'parametros.ver')).toBe(false);
  });

  it('o cliente chama as três rotas', async () => {
    const transporte = vi.fn(async (_r: RequisicaoApi) => ({ status: 200, corpo: {} }));
    const c = criarClienteParametros(transporte);
    const entrada = { mudancas: [{ chave: 'leitos.reservaDestaqueH', de: 2, para: 3 }] };
    await c.emVigor();
    await c.alterar(entrada);
    await c.historico('leitos.reservaDestaqueH');
    await c.historico();
    expect(transporte.mock.calls.map(([r]) => [r.metodo, r.caminho, r.corpo, r.consulta])).toEqual([
      ['GET', '/parametros', undefined, {}],
      ['PUT', '/parametros', entrada, {}],
      ['GET', '/parametros/historico', undefined, { chave: 'leitos.reservaDestaqueH' }],
      ['GET', '/parametros/historico', undefined, {}],
    ]);
  });
});
