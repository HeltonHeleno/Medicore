import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { configDefaults } from 'vitest/config';
import { SERVICOS_DO_MODO_API } from './src/services/api/trocas.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

/**
 * Fase 23 (BL-05.1): com `SENTRY_AUTH_TOKEN` (só no build da Vercel), os mapas de código são
 * gerados, enviados ao Sentry e apagados de `dist/` antes da publicação. Sem o token (local, CI),
 * o build não gera mapas e não fala com o Sentry.
 */
const enviarMapas = Boolean(process.env.SENTRY_AUTH_TOKEN);

const SERVICOS = resolve(dirname(fileURLToPath(import.meta.url)), 'src', 'services');

/**
 * Fase 27 (BL-01.7) — Com `VITE_API_URL`, as telas passam a usar a API sem mudar uma linha: cada
 * `import … from '…/services/pacientes'` resolve para `services/api/pacientes.ts`. Sem a chave, o
 * app continua com os dados no navegador (a demonstração atual na Vercel, até a API ser publicada).
 * No modo API, o repositório local (`localStorage`) nem entra no pacote.
 */
function modoApi(): Plugin {
  const trocas = new Map(
    SERVICOS_DO_MODO_API.map((n) => [resolve(SERVICOS, n), resolve(SERVICOS, 'api', `${n}.ts`)]),
  );
  return {
    name: 'medicore-modo-api',
    enforce: 'pre',
    resolveId(origem, importador) {
      if (!importador || !origem.startsWith('.')) return null;
      if (importador.startsWith(resolve(SERVICOS, 'api'))) return null;
      const alvo = resolve(dirname(importador.split('?')[0]!), origem).replace(/\.ts$/, '');
      return trocas.get(alvo) ?? null;
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const usarApi = Boolean(env.VITE_API_URL);
  /**
   * Fase 28: com `VITE_API_URL=/`, o app chama `/api` no próprio endereço e o Vite repassa à API
   * (`VITE_API_PROXY`, ex.: `http://localhost:3000`): o cookie da sessão fica do próprio app, como
   * na Vercel (`middleware.ts`).
   */
  const proxy = env.VITE_API_PROXY
    ? { '/api': { target: env.VITE_API_PROXY, changeOrigin: true, xfwd: true } }
    : undefined;
  return {
    server: { proxy },
    preview: { proxy },
    define: {
      __VERSAO_APP__: JSON.stringify(version),
    },
    plugins: [
      usarApi && modoApi(),
      react(),
      tailwindcss(),
      enviarMapas &&
        sentryVitePlugin({
          org: process.env.SENTRY_ORG,
          project: process.env.SENTRY_PROJECT ?? 'medicore-web',
          authToken: process.env.SENTRY_AUTH_TOKEN,
          release: { name: `medicore@${version}` },
          sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] },
          telemetry: false,
        }),
    ],
    build: {
      sourcemap: enviarMapas ? 'hidden' : false,
      rolldownOptions: {
        output: {
          // Separa as bibliotecas em pacotes com nomes claros e cache independente.
          codeSplitting: {
            // Cada grupo leva só os arquivos que casam com o teste; as dependências
            // compartilhadas ficam onde já estavam.
            includeDependenciesRecursively: false,
            groups: [
              {
                name: 'react',
                priority: 20,
                test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|clsx)[\\/]/,
              },
              // Fase 20: um pacote por módulo operacional (páginas, componentes, serviço e
              // textos). Menos arquivos na lista de pré-carga do pacote inicial (RS-12).
              // Fase 37: no modo navegador, as funções pequenas do domínio que a primeira tela já
              // usa vão num arquivo só (cada arquivo a mais no pacote inicial custa os seus
              // `import`/`export`). No modo API, várias delas nem entram no pacote inicial.
              ...(usarApi
                ? []
                : [
                    {
                      name: 'dominio-base',
                      priority: 8,
                      test: /packages[\\/]dominio[\\/]src[\\/](utils[\\/](datas|agenda|busca|validacao|bloqueios|alergias-situacao|cadastros|identificacao|mascaras|encaixe|espera-base|autor|consentimento-contato|documentos-texto)|erros|config[\\/](departamentos|registro-parametros|limites)|types[\\/](consulta|lembrete))\.ts$/,
                    },
                  ]),
              {
                name: 'modulo-leitos',
                priority: 5,
                // Fase 34: a estrutura hospitalar vai junto (os diálogos usam os componentes dos
                // leitos; em pacotes separados, um importaria o outro e os textos chegariam vazios).
                test: /src[\\/]((pages|components)[\\/](leitos|estrutura)[\\/]|hooks[\\/]useAcoesLeito|i18n[\\/]pt-BR[\\/]estrutura|schemas[\\/]estrutura)/,
              },
              {
                name: 'modulo-emergencia',
                priority: 5,
                test: /src[\\/]((pages|components)[\\/]emergencia[\\/]|hooks[\\/]useAcoesAtendimento)/,
              },
              {
                name: 'modulo-farmacia',
                priority: 5,
                test: /src[\\/]((pages|components)[\\/]farmacia[\\/])/,
              },
              {
                name: 'graficos',
                priority: 10,
                test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|es-toolkit|decimal\.js-light|immer|reselect|redux|@reduxjs[\\/]toolkit|redux-thunk|react-redux|use-sync-external-store|eventemitter3|tiny-invariant)[\\/]/,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.ts',
      passWithNoTests: true,
      // Os testes de ponta a ponta (Playwright) ficam em e2e/ e rodam com `npm run test:e2e`.
      exclude: [...configDefaults.exclude, 'e2e/**'],
      // Roda em UTC para provar que as datas usam o fuso do hospital, não o do computador (M3).
      env: { TZ: 'UTC' },
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/__tests__/**',
          'src/main.tsx',
          'src/vite-env.d.ts',
          'src/pages/UiShowcase.tsx',
          'src/pages/vitrine/**',
        ],
        reporter: ['text', 'text-summary', 'html'],
        // Metas: utils/ ≥ 90% e services/ ≥ 85% (Fase 8); components/ui/ ≥ 70%.
        thresholds: {
          'src/utils/**': { statements: 90, branches: 90, functions: 90, lines: 90 },
          'src/services/**': { statements: 85, branches: 85, functions: 85, lines: 85 },
          'src/components/ui/**': { statements: 70, branches: 70, functions: 70, lines: 70 },
        },
      },
    },
  };
});
