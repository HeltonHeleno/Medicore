<!--
Fase 41 (BL-61.2): modelo de todo PR. Apague o que não se aplica, nunca a checagem.
A `main` só aceita o PR com o check "verificacoes" verde e a branch atualizada (docs/REVISAO_PR.md).
-->

## Resumo

<!-- O que muda e por quê, em 2 a 5 linhas. -->

- **Fase / item:** Fase NN · BL-xx
- **Descrição completa:** `docs/PR_FASE_NN.md` <!-- processos, números, desvios e capturas -->
- **Depende de:** <!-- outro PR que precisa entrar antes, ou "nenhum" -->

## Definição de pronto

**Sempre**

- [ ] `verificacoes` verde neste PR (lint, formato, textos, testes e cobertura, API e banco, pacote, e2e nos dois modos)
- [ ] Cobertura dos **três** pacotes rodada antes de abrir o PR (`dominio` ≥ 90%, serviços da API ≥ 85%, `components/ui/` ≥ 70%)
- [ ] Textos visíveis em `packages/dominio/src/i18n` (`npm run i18n:verificar`)
- [ ] Pacote inicial medido; crescimento na onda: \_\_\_ kB (teto +5 kB)
- [ ] Sem dados pessoais nos relatos de erro (Sentry)
- [ ] `docs/PR_FASE_NN.md`, plano de execução, painel da especificação e `BACKLOG_MEDICORE.md` atualizados
- [ ] Pendência nova anotada no backlog **com código** (BL-xx)

**Quando a mudança tem tela**

- [ ] Capturas em 375 e 1280 px, claro e escuro, conferidas
- [ ] Teclado e escala de cinza; axe sem violações nas telas e diálogos novos
- [ ] Sessão de uso no navegador sem erros no console

**Quando a mudança toca a API ou o banco**

- [ ] Rotas novas no OpenAPI, com teste de contrato
- [ ] Permissões das ações novas na matriz e com teste (negado por padrão)
- [ ] Gravações e leituras sensíveis na auditoria
- [ ] Migração revisada, com a lista de limpeza dos testes e o plano de volta

## Desvios e decisões

<!-- Decisões aprovadas (D-xx), desvios da especificação e o motivo. "Nenhum" se não houver. -->

## Depende de alguém (👤)

<!-- Validações de negócio, configuração em Google Cloud, Vercel ou GitHub, jurídico. -->
