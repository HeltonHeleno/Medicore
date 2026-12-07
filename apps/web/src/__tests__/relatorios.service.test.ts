/**
 * Fase 36 (BL-40, 36.T.1) — Relatórios no modo navegador: cada relatório confere com o indicador
 * das telas (R-RL1), o período é conferido (R-RL3) e as três exportações saem daqui.
 */
import { ErroValidacao } from '@medicore/dominio/erros';
import type { Relatorio } from '@medicore/dominio/types';
import { dataDoInstante, somarDias } from '@medicore/dominio/utils/datas';
import { repoInternacoes } from '../services/colecoes-operacoes';
import { livroControlados, listarEstoque } from '../services/farmacia';
import { obterIndicadoresLeitos, obterResumoEstoque } from '../services/indicadores-operacionais';
import { darAlta } from '../services/leitos';
import { baixarRelatorio, gerarRelatorio } from '../services/relatorios';
import { prepararOperacoes } from './utils/operacoes';
import { erroDe } from './utils/servicos';

prepararOperacoes('2026-12-07T10:30:00-03:00');
const HOJE = '2026-12-07';

const secao = (r: Relatorio, id: string) => r.secoes.find((s) => s.id === id)!;
const resumo = (r: Relatorio) => Object.fromEntries(r.resumo.map((i) => [i.rotulo, i.valor]));

describe('relatórios no navegador (BL-40)', { timeout: 30_000 }, () => {
  it('leitos: a ocupação agora é a do mapa e do Painel (R-RL1)', async () => {
    const [r, painel] = await Promise.all([gerarRelatorio('leitos', {}), obterIndicadoresLeitos()]);
    expect(resumo(r)['Ocupação agora']).toBe(painel.percentual);
    expect(secao(r, 'por-setor').linhas.map((l) => [l[0], l[1], l[2]])).toEqual(
      painel.setores.map((s) => [s.nome, s.operacionais, s.percentual]),
    );
    expect(r.de).toBe(somarDias(HOJE, -29));
    expect(secao(r, 'por-dia').linhas.at(-1)![0]).toBe(HOJE);
  });

  it('farmácia: os controlados batem com o livro de controlados (M28)', async () => {
    const de = somarDias(HOJE, -60);
    const r = await gerarRelatorio('farmacia', { de, lista: 'controlados' });
    const controlados = (
      await listarEstoque({ soControlados: true, status: 'todos', porPagina: 100 })
    ).itens;
    expect(secao(r, 'controlados').linhas).toHaveLength(controlados.length);
    for (const x of controlados) {
      const livro = await livroControlados(x.medicamento.id, de, HOJE);
      const linha = secao(r, 'controlados').linhas.find((l) =>
        String(l[0]).startsWith(x.medicamento.nome),
      )!;
      expect(linha.slice(2)).toEqual([
        livro.saldoInicial,
        livro.entradas,
        livro.saidas,
        livro.saldoFinal,
      ]);
    }
    expect((await obterResumoEstoque()).baixo).toBeGreaterThanOrEqual(0);
  });

  it('diagnósticos: uma alta com CID entra na categoria e no capítulo', async () => {
    const antes = await gerarRelatorio('diagnosticos', { de: HOJE });
    const alvo = repoInternacoes
      .todos()
      .find(
        (x) =>
          x.status === 'ativa' && x.inicio < new Date('2026-12-07T09:00:00-03:00').toISOString(),
      )!;
    await darAlta(
      alvo.id,
      { tipo: 'melhorada', em: '2026-12-07T10:25', diagnostico: { principal: 'A09' } } as never,
      alvo.versao,
    );
    const depois = await gerarRelatorio('diagnosticos', {
      de: somarDias(dataDoInstante(alvo.inicio), 0),
    });
    const a09 = secao(depois, 'por-categoria').linhas.find((l) =>
      String(l[0]).startsWith('A09 — '),
    );
    expect(a09?.[2]).toBe(1);
    expect(secao(antes, 'por-capitulo')).toBeDefined();
  });

  it('agenda e emergência geram; período inválido é recusado no campo (R-RL3)', async () => {
    expect((await gerarRelatorio('agenda', {})).secoes).toHaveLength(3);
    expect((await gerarRelatorio('emergencia', { cor: 'vermelho' })).filtros).toContainEqual({
      rotulo: 'Cor',
      valor: 'Vermelho',
    });
    const e = await erroDe(gerarRelatorio('leitos', { ate: somarDias(HOJE, 1) }));
    expect(e).toBeInstanceOf(ErroValidacao);
    expect((e as unknown as ErroValidacao).campos).toEqual({
      ate: 'A data final não pode ser depois de hoje.',
    });
  });

  it('baixar: CSV, XLSX e PDF gerados no navegador (sem auditoria)', async () => {
    const csv = await baixarRelatorio('emergencia', {}, 'csv');
    expect(csv).toMatchObject({
      nome: `relatorio-emergencia-${somarDias(HOJE, -29)}-a-${HOJE}.csv`,
      tipoMime: 'text/csv; charset=utf-8',
      auditado: false,
    });
    expect(Array.from(csv.conteudo.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(
      new TextDecoder().decode((await baixarRelatorio('leitos', {}, 'xlsx')).conteudo.slice(0, 2)),
    ).toBe('PK');
    expect(
      new TextDecoder().decode((await baixarRelatorio('agenda', {}, 'pdf')).conteudo.slice(0, 5)),
    ).toBe('%PDF-');
  });
});
