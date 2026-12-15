/**
 * Fase 47 (BL-16, D50, 47.T.1) — Importação e exportação em CSV na API: pré-visualização sem
 * gravar, gravação só das válidas numa transação, A20 contra o banco, 5.000 linhas (BOM, `;` e
 * `,`), auditoria e permissões.
 */
import {
  previaImportacao as contratoPrevia,
  resultadoImportacao as contratoResultado,
} from '@medicore/dominio/contrato/importacao';
import { COLUNAS_MEDICO, COLUNAS_PACIENTE } from '@medicore/dominio/importacao/colunas';
import type { Paciente } from '@medicore/dominio/types';
import type { PreviaImportacao, ResultadoImportacao } from '@medicore/dominio/types/importacao';
import { count, eq, sql } from 'drizzle-orm';
import { deLinha } from '../src/banco/conversao';
import { atividades, medicos, pacientes } from '../src/banco/esquema';
import { semear } from '../src/banco/semear';
import { criarApiDeTeste, type ApiDeTeste } from './apoio/api';
import { entrarComo } from './apoio/sessao';

let api: ApiDeTeste;
beforeAll(async () => {
  api = await criarApiDeTeste();
  await semear(api.banco.dono, { substituir: true });
}, 60_000);
afterAll(async () => api.encerrar());

/** CPF válido a partir de 9 dígitos. */
function cpfDe(n: number): string {
  const base = String(n).padStart(9, '0').slice(0, 9).split('').map(Number);
  const dv = (ds: number[]) => {
    const s = ds.reduce((acc, d, i) => acc + d * (ds.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  return [...base, d1, dv([...base, d1])].join('');
}

const CAB_P = COLUNAS_PACIENTE.map((c) => c.rotulo);
const linhaP = (extra: Record<string, string>) => {
  const v: Record<string, string> = {
    dataNascimento: '15/03/1985',
    sexo: 'Feminino',
    telefone: '(11) 91234-5678',
    consentimentoLgpd: 'Sim',
    ...extra,
  };
  return COLUNAS_PACIENTE.map((c) => v[c.chave] ?? '');
};
const csv = (linhas: string[][], sep = ';') =>
  linhas.map((l) => l.map((x) => (x.includes(sep) ? `"${x}"` : x)).join(sep)).join('\r\n');

const post = (url: string, conteudo: string, headers?: Record<string, string>) =>
  api.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    payload: { conteudo },
    ...(headers ? { headers } : {}),
  });
const get = (url: string, headers?: Record<string, string>) =>
  api.app.inject({ method: 'GET', url: `/api/v1${url}`, ...(headers ? { headers } : {}) });

const totalPacientes = async () =>
  (await api.banco.dono.select({ n: count() }).from(pacientes))[0]!.n;

describe('POST /importacao/pacientes/previa (BL-16.2)', () => {
  it('confere cada linha, segue o contrato e não grava nada', async () => {
    const antes = await totalPacientes();
    const r = await post(
      '/importacao/pacientes/previa',
      csv([
        CAB_P,
        linhaP({ nome: 'Ana Previa Teste', cpf: cpfDe(201) }),
        linhaP({ nome: 'Sem Sexo Teste', cpf: cpfDe(202), sexo: '' }),
      ]),
    );
    expect(r.statusCode, r.body).toBe(200);
    expect(contratoPrevia.safeParse(r.json()).success).toBe(true);
    expect(r.json()).toMatchObject({ total: 2, validas: 1, invalidas: 1 });
    expect(await totalPacientes()).toBe(antes);
  });

  it('A20: o CPF de um cadastro do banco é erro; o nome parecido com a mesma data, aviso', async () => {
    const [linha] = await api.banco.dono
      .select()
      .from(pacientes)
      .where(sql`${pacientes.cpfHash} is not null`)
      .limit(1);
    const existente = deLinha<Paciente>(pacientes, linha!);
    const [dd, mm, aaaa] = [
      existente.dataNascimento.slice(8),
      existente.dataNascimento.slice(5, 7),
      existente.dataNascimento.slice(0, 4),
    ];
    const r = await post(
      '/importacao/pacientes/previa',
      csv([
        CAB_P,
        linhaP({ nome: 'Pessoa Repetida', cpf: existente.cpf!, telefone: '(11) 92222-3333' }),
        linhaP({
          nome: `${existente.nome}a`,
          cpf: cpfDe(203),
          dataNascimento: `${dd}/${mm}/${aaaa}`,
          ...(existente.responsavel ? {} : {}),
        }),
      ]),
    );
    const p = r.json() as PreviaImportacao;
    expect(p.linhas[0]!.erros[0]!.mensagem).toMatch(/Já existe um cadastro com este documento/);
    expect(p.linhas[1]!.avisos.map((a) => a.mensagem).join()).toMatch(/Pode ser o mesmo paciente/);
  });
});

describe('POST /importacao/pacientes (D50)', () => {
  it('grava só as válidas numa transação, com uma atividade e a auditoria de cada cadastro', async () => {
    const antes = await totalPacientes();
    const r = await post(
      '/importacao/pacientes',
      csv([
        CAB_P,
        linhaP({ nome: 'Bruno Importado Teste', cpf: cpfDe(301) }),
        linhaP({ nome: 'Carla Importada Teste', cpf: cpfDe(302), email: 'invalido@' }),
        linhaP({ nome: 'Davi Importado Teste', cpf: cpfDe(303), sexo: 'M' }),
      ]),
    );
    expect(r.statusCode, r.body).toBe(200);
    expect(contratoResultado.safeParse(r.json()).success).toBe(true);
    const res = r.json() as ResultadoImportacao;
    expect(res).toMatchObject({ total: 3, importadas: 2, invalidas: 1 });
    expect(await totalPacientes()).toBe(antes + 2);

    const ativ = await api.banco.dono
      .select()
      .from(atividades)
      .where(eq(atividades.tipo, 'cadastros_importados'));
    expect(ativ.at(-1)!.descricao).toBe('2 cadastros de pacientes importados (CSV)');
    const { rows } = await api.banco.dono.execute<{ n: number }>(
      sql`select count(*)::int as n from auditoria
          where entidade = 'pacientes' and acao = 'inclusao' and em >= now() - interval '1 minute'`,
    );
    expect(rows[0]!.n).toBeGreaterThanOrEqual(2);

    // O mesmo arquivo de novo: os documentos já estão gravados.
    const de_novo = await post(
      '/importacao/pacientes',
      csv([CAB_P, linhaP({ nome: 'Bruno Importado Teste', cpf: cpfDe(301) })]),
    );
    expect(de_novo.json()).toMatchObject({ importadas: 0, invalidas: 1 });
  });

  it('o arquivo recusado inteiro (sem as colunas) é E-01, sem gravar', async () => {
    const r = await post('/importacao/pacientes', 'Nome;CPF\nAna;1');
    expect(r.statusCode).toBe(422);
    expect((r.json() as { campos: Record<string, string> }).campos.conteudo).toMatch(
      /Faltam as colunas/,
    );
  });

  it('47.T.1: 5.000 linhas com BOM e vírgula, acentos; a pré-visualização e a gravação', async () => {
    const linhas = Array.from({ length: 5000 }, (_, i) =>
      linhaP({
        nome: `José Conceição Número ${i}`,
        cpf: cpfDe(400_000 + i),
        dataNascimento: `${(i % 28) + 1}/${(Math.floor(i / 28) % 12) + 1}/${1940 + (i % 60)}`,
        observacoes: 'açúcar; café',
      }),
    );
    const texto = `﻿${csv([CAB_P, ...linhas], ',')}`;
    const t0 = Date.now();
    const previa = await post('/importacao/pacientes/previa', texto);
    expect(previa.statusCode, previa.body.slice(0, 300)).toBe(200);
    expect(previa.json()).toMatchObject({ total: 5000, validas: 5000 });
    const antes = await totalPacientes();
    const r = await post('/importacao/pacientes', texto);
    expect(r.statusCode, r.body.slice(0, 300)).toBe(200);
    expect(r.json()).toMatchObject({ importadas: 5000 });
    expect(await totalPacientes()).toBe(antes + 5000);
    expect(Date.now() - t0).toBeLessThan(90_000);
    const [p] = await api.banco.dono
      .select()
      .from(pacientes)
      .where(eq(pacientes.nome, 'José Conceição Número 7'));
    expect(deLinha<Paciente>(pacientes, p!).observacoes).toBe('açúcar; café');

    const demais = await post(
      '/importacao/pacientes/previa',
      csv([CAB_P, ...linhas, linhaP({ nome: 'Uma Amais', cpf: cpfDe(9) })]),
    );
    expect((demais.json() as PreviaImportacao).problemaArquivo).toMatch(/limite é 5\.000/);
  }, 180_000);
});

describe('POST /importacao/medicos', () => {
  it('grava o médico com a disponibilidade; CRM repetido fica de fora', async () => {
    const v = (extra: Record<string, string>) => {
      const base: Record<string, string> = {
        nome: 'Helena Importada Teste',
        tratamento: 'Dra.',
        crm: '987001',
        ufCrm: 'MG',
        departamento: 'Pediatria',
        telefone: '(31) 3456-7890',
        email: 'helena.importada@exemplo.com.br',
        duracao: '30',
        terca: '07:00-11:00',
        ...extra,
      };
      return COLUNAS_MEDICO.map((c) => base[c.chave] ?? '');
    };
    const antes = (await api.banco.dono.select({ n: count() }).from(medicos))[0]!.n;
    const r = await post(
      '/importacao/medicos',
      csv([
        COLUNAS_MEDICO.map((c) => c.rotulo),
        v({}),
        v({ email: 'outra@exemplo.com.br', nome: 'Outra Pessoa Teste' }),
      ]),
    );
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json()).toMatchObject({ importadas: 1, invalidas: 1 });
    expect((await api.banco.dono.select({ n: count() }).from(medicos))[0]!.n).toBe(antes + 1);
  });
});

describe('GET /exportacao/* (BL-16.3)', () => {
  it('pacientes: CSV para o Excel, com os filtros, e a exportação na auditoria', async () => {
    const r = await get('/exportacao/pacientes?busca=Bruno%20Importado&status=todos');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toBe('text/csv;charset=utf-8');
    expect(r.headers['content-disposition']).toMatch(/attachment; filename="pacientes-.*\.csv"/);
    expect(r.body.startsWith('﻿Nome;Nome social;Documento;')).toBe(true);
    const linhas = r.body.trim().split('\r\n');
    expect(linhas).toHaveLength(2);
    // A conta de teste tem todos os perfis: vê o CPF completo.
    const c = cpfDe(301);
    expect(linhas[1]).toContain(`${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`);
    const { rows } = await api.banco.dono.execute<{ detalhe: string }>(
      sql`select detalhe from auditoria where entidade = 'pacientes' and acao = 'exportacao'
          order by id desc limit 1`,
    );
    expect(rows[0]!.detalhe).toBe(
      'exportacao_lista (lista=pacientes busca=Bruno Importado ordem=asc ordenarPor=nome status=todos cpf_completo)',
    );
  });

  it('BL-03: a Gestão exporta com o documento oculto; o Médico não exporta', async () => {
    const inject = api.app.inject.bind(api.app) as Parameters<typeof entrarComo>[0];
    const gestao = await entrarComo(inject, 'gestao');
    const r = await get('/exportacao/pacientes?busca=Bruno%20Importado&status=todos', {
      cookie: gestao.cookie,
    });
    expect(r.statusCode).toBe(200);
    const c = cpfDe(301);
    expect(r.body).toContain(`;***.${c.slice(3, 6)}.${c.slice(6, 9)}-**;`);
    expect(r.body).not.toContain(`${c.slice(0, 3)}.${c.slice(3, 6)}`);
    const medico = await entrarComo(inject, 'medico');
    const negado = await get('/exportacao/consultas', { cookie: medico.cookie });
    expect(negado.statusCode).toBe(403);
    expect(negado.json()).toMatchObject({ acao: 'exportar listas' });
  });

  it('só o Administrador importa', async () => {
    const inject = api.app.inject.bind(api.app) as Parameters<typeof entrarComo>[0];
    const recepcao = await entrarComo(inject, 'recepcao');
    const r = await post('/importacao/pacientes/previa', csv([CAB_P]), {
      cookie: recepcao.cookie,
      'x-csrf-token': recepcao.csrf,
    });
    expect(r.statusCode).toBe(403);
    expect(r.json()).toMatchObject({ acao: 'importar cadastros' });
  });

  it('médicos e consultas: as colunas e os filtros da tela', async () => {
    const m = await get('/exportacao/medicos?departamentoId=pediatria&status=todos');
    expect(m.statusCode).toBe(200);
    expect(m.body).toContain('Helena Importada Teste;Dra.;987001;MG;Pediatria;');
    expect(m.body).not.toContain(';Cardiologia;');
    const c = await get('/exportacao/consultas?status=cancelada');
    expect(c.statusCode).toBe(200);
    const linhas = c.body.trim().split('\r\n').slice(1);
    expect(linhas.length).toBeGreaterThan(0);
    expect(linhas.every((l) => l.includes(';Cancelada;'))).toBe(true);
  });
});
