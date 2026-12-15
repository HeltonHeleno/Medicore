/** 24.2.6 — Migrações: as 14 tabelas (Fase 31: + bloqueios) (+ `rotinas`, Fase 26), as restrições escritas à mão e `db:migrar` idempotente. */
import { readFileSync } from 'node:fs';
import { MODELOS_MEDICOS } from '@medicore/dominio/seeds/medicos';
import { disponibilidadeDoFormatoAntigo } from '@medicore/dominio/utils/agenda';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrar } from '../src/banco/migrar';
import { semear } from '../src/banco/semear';
import { criarBancoDeTeste, type BancoDeTeste } from './apoio/banco';

let b: BancoDeTeste;
beforeAll(async () => {
  b = await criarBancoDeTeste();
});
afterAll(async () => b.encerrar());

const linhas = async (consulta: ReturnType<typeof sql>) =>
  (await b.dono.execute(consulta)).rows as Record<string, unknown>[];

describe('migrações', () => {
  it('criam as 13 tabelas, a das rotinas, as de acesso (Fase 28) e as da auditoria (Fase 29)', async () => {
    const tabelas = await linhas(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`,
    );
    expect(tabelas.map((t) => t.table_name)).toEqual([
      'atendimentos',
      'atividades',
      'auditoria',
      'auditoria_selos',
      'bloqueios_agenda',
      'cid10',
      'cid10_capitulos',
      'cid10_grupos',
      'cid10_versoes',
      'codigos_recuperacao',
      'consultas',
      'convites',
      'dispensacoes',
      'internacoes',
      'leitos',
      'lembretes',
      'lista_espera',
      'lotes',
      'medicamentos',
      'medicos',
      'mfa_pendentes',
      'movimentacoes',
      'notificacoes_lidas',
      'notificacoes_preferencias',
      'operadoras',
      'pacientes',
      'paineis_chamada',
      'parametros',
      'parametros_historico',
      'perfis_usuario',
      'prescricoes',
      'procedimentos_padrao',
      'resumos',
      'rotinas',
      'sessoes',
      'setores',
      'solicitacoes',
      'tentativas_login',
      'tuss',
      'tuss_versoes',
      'usuarios',
      'usuarios_fotos',
    ]);
  });

  it('rodar de novo não muda nada (idempotente)', async () => {
    const antes = await linhas(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
    await migrar(b.urlDono);
    await migrar(b.urlDono);
    const depois = await linhas(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
    expect(depois).toEqual(antes);
    expect(antes[0]!.n).toBe(21); // 0000 a 0020 (… convênios, lembretes, painéis, prescrições)
  });

  it('a migração 0001 cria o EXCLUDE, o papel da aplicação e a colação pt-BR', async () => {
    const restricao = await linhas(
      sql`select contype from pg_constraint where conname = 'consultas_sem_sobreposicao_por_medico'`,
    );
    expect(restricao).toEqual([{ contype: 'x' }]);
    expect(
      await linhas(sql`select 1 as ok from pg_roles where rolname = 'medicore_app'`),
    ).toHaveLength(1);
    const ordem = await linhas(
      sql`select x from (values ('Leito 10'), ('Júlia'), ('julia'), ('Leito 2'), ('Ana')) v(x) order by x collate pt_br_base, x`,
    );
    // "Júlia" e "julia" empatam na colação; o desempate (`, x`) usa a ordem binária.
    expect(ordem.map((l) => l.x)).toEqual(['Ana', 'Júlia', 'julia', 'Leito 2', 'Leito 10']);
  });

  it('a migração 0007 converte a disponibilidade antiga igual ao domínio (Fase 31)', async () => {
    // O UPDATE da migração, rodado de novo sobre médicos gravados no formato antigo.
    const arquivo = readFileSync(
      new URL('../drizzle/0007_janelas_bloqueios.sql', import.meta.url),
      'utf8',
    );
    const update = arquivo
      .split('--> statement-breakpoint')
      .find((p) => p.includes('UPDATE "medicos"'))!;
    await semear(b.dono);
    await b.dono.execute(sql.raw(`set medicore.auditar = 'nao'`));
    for (const m of MODELOS_MEDICOS) {
      await b.dono.execute(
        sql`update medicos set disponibilidade = ${JSON.stringify(m.disponibilidade)}::jsonb where id = ${m.id}`,
      );
    }
    await b.dono.execute(sql.raw(update));
    await b.dono.execute(sql.raw(`reset medicore.auditar`));
    const convertidos = await linhas(sql`select id, disponibilidade from medicos order by id`);
    expect(convertidos).toHaveLength(MODELOS_MEDICOS.length);
    for (const linha of convertidos) {
      const modelo = MODELOS_MEDICOS.find((m) => m.id === linha.id)!;
      expect(linha.disponibilidade, modelo.id).toEqual(
        disponibilidadeDoFormatoAntigo(modelo.disponibilidade),
      );
    }
    // Rodar de novo não muda o formato novo.
    await b.dono.execute(sql.raw(update));
    expect(await linhas(sql`select id, disponibilidade from medicos order by id`)).toEqual(
      convertidos,
    );
  });
});
