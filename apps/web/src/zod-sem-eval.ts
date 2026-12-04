/**
 * Fase 30 (BL-04.1) — O CSP do app não libera `eval`. O zod 4 testa se pode compilar as validações
 * com `Function(...)`; sob o CSP, o teste falha (e gera um aviso de violação) e ele segue sem
 * compilar. Aqui o modo `jitless` já vem ligado: nenhuma tentativa, nenhum aviso.
 *
 * O zod lê a configuração de `globalThis.__zod_globalConfig` (e mantém a que já existir), então
 * isto não traz o zod para o pacote inicial. Precisa ser o primeiro import do `main.tsx`.
 */
const g = globalThis as { __zod_globalConfig?: Record<string, unknown> };
g.__zod_globalConfig = { ...g.__zod_globalConfig, jitless: true };

export {};
