/**
 * Fase 43 (BL-11.2) — GET /consultas/contagem: a visão do mês conta pela mesma regra da agenda,
 * sem o teto de 1.000 linhas, e recusa períodos maiores que 42 dias.
 */
import { contagemDia } from '@medicore/dominio/contrato/cadastros';
import type { ConsultaDetalhada } from '@medicore/dominio/types';
import type { ContagemDia } from '@medicore/dominio/utils/contagem-agenda';
import { semanasDoMes } from '@medicore/dominio/utils/entrada-data';
import { dataDoInstante } from '@medicore/dominio/utils/datas';
import { semear } from '../src/banco/semear';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';

let api: ApiDeTeste;
beforeAll(async () => {
  api = await criarApiDeTeste();
  await semear(api.banco.dono, { substituir: true });
}, 60_000);
afterAll(async () => api.encerrar());

const get = (url: string) => api.app.inject({ method: 'GET', url: `/api/v1${url}` });

describe('GET /consultas/contagem', () => {
  it('bate com a agenda dia a dia na grade do mês atual', async () => {
    const grade = semanasDoMes(dataDoInstante(new Date())).flat();
    const de = grade[0]!;
    const ate = grade.at(-1)!;
    const r = await get(`/consultas/contagem?de=${de}&ate=${ate}`);
    expect(r.statusCode, r.body.slice(0, 200)).toBe(200);
    const contagem = r.json() as ContagemDia[];
    expect(contagem.every((c) => contagemDia.safeParse(c).success)).toBe(true);
    const agenda = (await get(`/consultas?de=${de}&ate=${ate}`)).json() as ConsultaDetalhada[];
    expect(agenda.length).toBeGreaterThan(0);
    const total = contagem.reduce((s, c) => s + c.total, 0);
    expect(total).toBe(agenda.length);
    for (const c of contagem) {
      const doDia = agenda.filter((a) => dataDoInstante(a.inicio) === c.data);
      expect(c.total, c.data).toBe(doDia.length);
      expect(c.agendadas, c.data).toBe(doDia.filter((a) => a.status === 'agendada').length);
    }
  });

  it('422 sem período, com mais de 42 dias ou com início depois do fim', async () => {
    expect((await get('/consultas/contagem')).statusCode).toBe(422);
    const longo = await get('/consultas/contagem?de=2026-01-01&ate=2026-03-01');
    expect(longo.statusCode).toBe(422);
    expect(longo.body).toContain('ate');
    expect((await get('/consultas/contagem?de=2026-02-10&ate=2026-02-01')).statusCode).toBe(422);
  });

  it('não é confundida com /consultas/:id', async () => {
    const r = await get('/consultas/contagem?de=2026-02-01&ate=2026-02-07');
    expect(r.statusCode).toBe(200);
    expect(Array.isArray(r.json())).toBe(true);
  });
});
