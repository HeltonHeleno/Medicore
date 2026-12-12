// Fase 41 (BL-61): a regra da `main`, o workflow e o modelo de PR precisam continuar de acordo.
// Se alguém renomear o job agregado ou criar um job fora dele, a `main` deixaria de esperar por
// tudo — e só se descobriria no primeiro merge vermelho.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Raiz do repositório: a primeira pasta acima da atual que tem `.github`. */
function raizDoRepositorio(): string {
  let pasta = process.cwd();
  while (!existsSync(join(pasta, '.github')) && dirname(pasta) !== pasta) pasta = dirname(pasta);
  return pasta;
}
const raiz = raizDoRepositorio();
const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');

interface Regra {
  type: string;
  parameters?: Record<string, unknown>;
}
interface Ruleset {
  target: string;
  enforcement: string;
  bypass_actors: unknown[];
  conditions: { ref_name: { include: string[] } };
  rules: Regra[];
}

const ruleset = JSON.parse(ler('.github/rulesets/main.json')) as Ruleset;
const workflow = ler('.github/workflows/verificacoes.yml');
const modelo = ler('.github/pull_request_template.md');

const regra = (tipo: string) => ruleset.rules.find((r) => r.type === tipo);

/** Jobs do workflow: chave (2 espaços de recuo dentro de `jobs:`) → bloco de texto. */
function jobs(yml: string): Map<string, string> {
  const depois = yml.slice(yml.indexOf('\njobs:\n') + '\njobs:\n'.length);
  const mapa = new Map<string, string>();
  let atual: string | undefined;
  for (const linha of depois.split('\n')) {
    const chave = /^ {2}([a-z][\w-]*):\s*$/.exec(linha);
    if (chave) {
      atual = chave[1];
      mapa.set(atual, '');
    } else if (/^\S/.test(linha)) {
      break;
    } else if (atual) {
      mapa.set(atual, `${mapa.get(atual)}${linha}\n`);
    }
  }
  return mapa;
}

describe('regra da main (.github/rulesets/main.json)', () => {
  it('vale para a branch padrão, ativa e sem exceções', () => {
    expect(ruleset.target).toBe('branch');
    expect(ruleset.enforcement).toBe('active');
    expect(ruleset.conditions.ref_name.include).toEqual(['~DEFAULT_BRANCH']);
    expect(ruleset.bypass_actors).toEqual([]);
  });

  it('exige PR, impede force-push e exclusão', () => {
    expect(regra('pull_request')).toBeDefined();
    expect(regra('non_fast_forward')).toBeDefined();
    expect(regra('deletion')).toBeDefined();
    expect(regra('pull_request')?.parameters?.['required_review_thread_resolution']).toBe(true);
  });

  it('exige o check agregado do GitHub Actions, com a branch atualizada', () => {
    const p = regra('required_status_checks')?.parameters;
    expect(p?.['strict_required_status_checks_policy']).toBe(true);
    expect(p?.['required_status_checks']).toEqual([
      { context: 'verificacoes', integration_id: 15368 },
    ]);
  });
});

describe('workflow Verificações', () => {
  const todos = jobs(workflow);
  const agregado = todos.get('verificacoes') ?? '';

  it('roda em todo PR e no push da main', () => {
    expect(workflow).toMatch(/^on:\n {2}pull_request:\n {2}push:\n {4}branches: \[main\]/m);
  });

  it('o job agregado tem o nome que a regra exige e roda mesmo com falha', () => {
    expect(agregado).toMatch(/^ {4}name: verificacoes$/m);
    expect(agregado).toMatch(/^ {4}if: \$\{\{ always\(\) \}\}$/m);
  });

  it('o job agregado depende de todos os outros jobs', () => {
    const needs = /^ {4}needs: \[([^\]]*)\]/m
      .exec(agregado)?.[1]
      .split(',')
      .map((n) => n.trim());
    const outros = [...todos.keys()].filter((j) => j !== 'verificacoes');
    expect(outros.length).toBeGreaterThan(0);
    expect([...(needs ?? [])].sort()).toEqual(outros.sort());
  });
});

describe('modelo de PR', () => {
  it.each([
    'verificacoes',
    'docs/PR_FASE_NN.md',
    'Cobertura dos **três** pacotes',
    'i18n:verificar',
    'Pacote inicial medido',
    'Sem dados pessoais nos relatos de erro',
    'axe sem violações',
    'OpenAPI',
    'Permissões das ações novas',
    'auditoria',
    'Migração revisada',
    'backlog **com código**',
  ])('tem "%s"', (trecho) => {
    expect(modelo).toContain(trecho);
  });
});
