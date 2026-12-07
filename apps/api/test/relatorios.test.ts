/**
 * Fase 36 (BL-40, 36.T) — Relatórios na API: o contrato, a mesma ocupação do Painel (R-RL1), o
 * período (R-RL3), as três exportações com a auditoria (36.6.2), as permissões por tipo (D41) e um
 * ano em menos de 3 s.
 */
import { relatorio as contrato } from '@medicore/dominio/contrato/relatorios';
import type { Relatorio } from '@medicore/dominio/types';
import { TIPOS_RELATORIO } from '@medicore/dominio/types/relatorio';
import { dataDoInstante, somarDias } from '@medicore/dominio/utils/datas';
import { sql } from 'drizzle-orm';
import { semear } from '../src/banco/semear';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo } from './apoio/sessao';

let api: ApiDeTeste;
beforeAll(async () => {
  api = await criarApiDeTeste();
  await semear(api.banco.dono, { substituir: true });
}, 60_000);
afterAll(async () => api.encerrar());

const get = (url: string, headers?: Record<string, string>) =>
  api.app.inject({ method: 'GET', url: `/api/v1${url}`, ...(headers ? { headers } : {}) });
const hoje = () => dataDoInstante(new Date());

describe('GET /relatorios/:tipo', () => {
  it('os cinco relatórios seguem o contrato', async () => {
    for (const tipo of TIPOS_RELATORIO) {
      const r = await get(`/relatorios/${tipo}`);
      expect(r.statusCode, `${tipo}: ${r.body.slice(0, 200)}`).toBe(200);
      expect(contrato.safeParse(r.json()).success).toBe(true);
      expect((r.json() as Relatorio).secoes.length).toBeGreaterThan(1);
    }
  });

  it('R-RL1: a ocupação agora é a mesma do Painel, no total e por setor', async () => {
    const r = (await get('/relatorios/leitos')).json() as Relatorio;
    const painel = (await get('/indicadores/leitos')).json() as {
      percentual: number;
      setores: { nome: string; percentual: number }[];
    };
    expect(r.resumo[0]).toMatchObject({ rotulo: 'Ocupação agora', valor: painel.percentual });
    const porSetor = r.secoes.find((s) => s.id === 'por-setor')!;
    expect(porSetor.linhas.map((l) => [l[0], l[2]])).toEqual(
      painel.setores.map((s) => [s.nome, s.percentual]),
    );
    // O último dia (hoje) conta os internados agora.
    const porDia = r.secoes.find((s) => s.id === 'por-dia')!;
    expect(porDia.linhas.at(-1)![0]).toBe(hoje());
  });

  it('agenda: as consultas do período (lidas por data no banco)', async () => {
    const de = somarDias(hoje(), -29);
    const r = (await get(`/relatorios/agenda?de=${de}`)).json() as Relatorio;
    const { rows } = await api.banco.dono.execute<{ n: number }>(
      sql`select count(*)::int as n from consultas
          where (inicio at time zone 'America/Sao_Paulo')::date between ${de}::date and ${hoje()}::date
          and status <> 'cancelada'`,
    );
    expect(r.resumo[0]).toMatchObject({ rotulo: 'Consultas', valor: rows[0]!.n });
  });

  it('diagnósticos: os dados de exemplo têm CID nas internações encerradas', async () => {
    const r = (await get('/relatorios/diagnosticos')).json() as Relatorio;
    expect(r.secoes[0]!.linhas.length).toBeGreaterThan(3);
  });

  it('R-RL3 e E-01: período invertido, futuro, longo, data inválida e item inexistente', async () => {
    const campos = async (url: string) => {
      const r = await get(url);
      expect(r.statusCode, url).toBe(422);
      return Object.keys((r.json() as { campos: object }).campos);
    };
    expect(await campos(`/relatorios/leitos?de=${hoje()}&ate=${somarDias(hoje(), -1)}`)).toEqual([
      'de',
    ]);
    expect(await campos(`/relatorios/leitos?ate=${somarDias(hoje(), 1)}`)).toEqual(['ate']);
    expect(await campos(`/relatorios/leitos?de=${somarDias(hoje(), -366)}`)).toEqual(['de']);
    expect(await campos('/relatorios/leitos?setorId=nao-existe')).toEqual(['setorId']);
    expect((await get('/relatorios/leitos?de=07-12-2026')).statusCode).toBe(422);
    expect((await get('/relatorios/emergencia?cor=roxo')).statusCode).toBe(422);
    expect((await get('/relatorios/nao-existe')).statusCode).toBe(404);
  });

  it('36.T.3: um ano em menos de 3 s', async () => {
    const de = somarDias(hoje(), -364);
    for (const tipo of TIPOS_RELATORIO) {
      const inicio = performance.now();
      const r = await get(`/relatorios/${tipo}?de=${de}`);
      expect(r.statusCode).toBe(200);
      expect(performance.now() - inicio, tipo).toBeLessThan(3000);
    }
  });
});

describe('exportação (BL-40.6) e auditoria (36.6.2)', () => {
  const exportacoes = async () =>
    (
      await api.banco.dono.execute<{ detalhe: string; acao: string; usuario_nome: string | null }>(
        sql`select detalhe, acao, usuario_nome from auditoria where entidade = 'relatorios' order by id`,
      )
    ).rows;

  it('CSV, XLSX e PDF com nome, tipo e cabeçalho; cada uma fica registrada', async () => {
    const antes = (await exportacoes()).length;
    const csv = await get('/relatorios/farmacia/exportar?formato=csv&lista=controlados');
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(csv.headers['content-disposition']).toMatch(
      /^attachment; filename="relatorio-farmacia-\d{4}-\d{2}-\d{2}-a-\d{4}-\d{2}-\d{2}\.csv"$/,
    );
    expect(csv.headers['cache-control']).toBe('no-store');
    expect(csv.rawPayload.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(csv.body).toContain('Controlados;Só os controlados (todas as listas)');

    const xlsx = await get('/relatorios/leitos/exportar?formato=xlsx');
    expect(xlsx.headers['content-type']).toMatch(/spreadsheetml/);
    expect(xlsx.rawPayload.subarray(0, 2).toString()).toBe('PK');

    const pdf = await get('/relatorios/agenda/exportar?formato=pdf');
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.rawPayload.subarray(0, 8).toString()).toBe('%PDF-1.4');

    const novas = (await exportacoes()).slice(antes);
    expect(novas.map((x) => x.acao)).toEqual(['exportacao', 'exportacao', 'exportacao']);
    expect(novas[0]!.detalhe).toBe(
      'exportacao_relatorio (tipo=farmacia formato=csv lista=controlados)',
    );
    expect(novas[1]!.detalhe).toBe('exportacao_relatorio (tipo=leitos formato=xlsx)');
    expect(novas[0]!.usuario_nome).toBeTruthy();
  });

  it('formato inválido ou período inválido: 422 e nada registrado', async () => {
    const antes = (await exportacoes()).length;
    expect((await get('/relatorios/leitos/exportar?formato=docx')).statusCode).toBe(422);
    expect((await get('/relatorios/leitos/exportar')).statusCode).toBe(422);
    expect(
      (await get(`/relatorios/leitos/exportar?formato=csv&ate=${somarDias(hoje(), 3)}`)).statusCode,
    ).toBe(422);
    expect((await exportacoes()).length).toBe(antes);
  });
});

describe('permissões por tipo (D41)', () => {
  it('a Farmácia vê só o relatório da farmácia; o Médico, nenhum', async () => {
    const inject = api.app.inject.bind(api.app) as Parameters<typeof entrarComo>[0];
    const farmacia = await entrarComo(inject, 'farmacia');
    const comCookie = { cookie: farmacia.cookie };
    expect((await get('/relatorios/farmacia', comCookie)).statusCode).toBe(200);
    expect((await get('/relatorios/farmacia/exportar?formato=csv', comCookie)).statusCode).toBe(
      200,
    );
    const negado = await get('/relatorios/leitos', comCookie);
    expect(negado.statusCode).toBe(403);
    expect(negado.json()).toMatchObject({ codigo: 'permissao', acao: 'ver relatórios' });
    const medico = await entrarComo(inject, 'medico');
    expect((await get('/relatorios/farmacia', { cookie: medico.cookie })).statusCode).toBe(403);
  });
});
