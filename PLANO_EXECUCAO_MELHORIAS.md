# ✅ MediCore — Plano de Execução das Melhorias (Backlog 2.x)

> **O que é:** a lista de trabalho, na ordem em que deve ser feita, para implementar **as 40 melhorias do `BACKLOG_MEDICORE.md`**. Cada melhoria é uma fase. Cada **processo** da especificação (`BL-10.2`, `BL-21.3`…) vira uma **etapa com as suas tarefas**. Cada tarefa é pequena (de 15 minutos a 2 horas) e tem um checkbox.
> **Base:** [`PLANO_MELHORIAS_MEDICORE.md`](PLANO_MELHORIAS_MEDICORE.md) (Revisão 1), que é a **especificação**: decisões, processos, regras e critérios. Em caso de dúvida, vale a especificação.
> **Fases:** 22 a 64, em 4 ondas, precedidas da Etapa 0 (preparação) e com um encerramento por onda (versões 2.0.0, 2.3.0, 2.9.0 e 3.x).
> **Estimativa:** ~231 dias úteis (1 desenvolvedor) se todos os itens da Onda 4 forem aprovados · ver [cronograma](#-cronograma-por-onda)
> **Criado em:** 12/11/2026 · **Situação (12/12/2026):** 🟨 **Ondas 1 e 2 com o código pronto e na `main`; versão 2.3.0 encerrada; Onda 3 em andamento: Fases 41 (proteger a `main`, PR #26 mesclado) e 42 (tempo real, branch `feat/fase-42-tempo-real`)**. Falta o que depende de você: aplicar a regra da `main` (`docs/REVISAO_PR.md`), mover a tag `v2.3.0`, publicar a API no Google Cloud, a lista de liberação dos dados reais (`docs/backend/PUBLICACAO.md`, 9.7), o jurídico, as validações da Onda 2 e as decisões da Onda 3. Versão 1.2.0 publicada em 13/11/2026

---

## 📋 Sumário

1. [Como usar](#-como-usar)
2. [Painel de execução](#-painel-de-execução)
3. [Cronograma por onda](#-cronograma-por-onda)
4. [Rotina de cada fase (git, PR e fechamento)](#-rotina-de-cada-fase-git-pr-e-fechamento)
5. [Comandos de referência](#-comandos-de-referência)
6. [Lições dos planos anteriores aplicadas aqui](#-lições-dos-planos-anteriores-aplicadas-aqui)
7. [Etapa 0 — Preparação](#etapa-0--preparação)
8. [Onda 1 — Agora (Fases 22–30, versão 2.0.0)](#onda-1--agora-fases-2230-versão-200)
9. [Onda 2 — Próximo (Fases 31–40, versões 2.1–2.3)](#onda-2--próximo-fases-3140-versões-2123)
10. [Onda 3 — Depois (Fases 41–56, versões 2.4–2.9)](#onda-3--depois-fases-4156-versões-2429)
11. [Onda 4 — Ideias (Fases 57–64, versão 3.x)](#onda-4--ideias-fases-5764-versão-3x)
12. [Diário de execução](#-diário-de-execução)

---

## 🧭 Como usar

**Formato de cada tarefa**

```
- [ ] **31.2.3** O que fazer — `arquivo(s)` · 🔗 referência na especificação · ✔ como verificar
```

- **Número** `fase.etapa.tarefa`. A etapa corresponde ao **processo** da especificação: na Fase 31 (BL-10), a etapa 31.2 é o processo **BL-10.2**. As etapas `.0` (abertura), `.T` (testes), `.V` (verificação) e `.F` (fechamento) se repetem em todas as fases.
- **🔗 Referência**: processo (`BL-10.2`), decisão (`D36`), regra (`R-AG2`), algoritmo (`A19`), erro (`E-19`) ou risco (`RS-19`). Leia antes de começar.
- **✔ Verificação**: o que precisa ser verdade para marcar o checkbox.
- **Use na mensagem de commit** o número da etapa: `fase-31: 31.2 registrar bloqueio de agenda`.

**Regras**
1. Siga a ordem das fases dentro da onda, salvo onde o painel diz que dá para paralelizar.
2. Teste junto com o código: cada processo termina com o seu teste. Não acumule testes para o fim.
3. Nenhuma fase começa com as decisões dela pendentes: se a decisão não foi aprovada, a fase fica 🟥.
4. **Itens da Onda 4** começam pela etapa `.0` "Seguir ou não". Resposta "não": marque a fase ⏸️, registre o motivo no Diário e devolva o item ao backlog.
5. Trabalho novo que surgir vai para o Diário e para o `BACKLOG_MEDICORE.md`, **com código, no mesmo dia** (lição do Encerramento da 1.2.0: pendências adiadas sem número se perdem).
6. Todo texto visível vai para `src/i18n/`. Até a 2.0.0, todo dado é fictício (RS-20).
7. Ao fechar cada fase, marque também o `BACKLOG_MEDICORE.md` (✅ com a data) e o painel da especificação.

**Legenda:** ⬜ não iniciada · 🟨 em andamento · ✅ concluída · 🟥 bloqueada · ⏸️ adiada (decisão "não seguir") · ⭐ tarefa crítica · 👤 tarefa manual ou feita por você (git, contrato, decisão, verificação com pessoa)

---

## 📊 Painel de execução

| Etapa / Fase | Melhoria | Processos | Tarefas | Dias | Status | Início | Fim |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Etapa 0 | Preparação (1.2.0 publicada, acessos, decisões, contratos) | — | 12 | 2 | 🟨 | 13/11 | |
| **Onda 1** | **Agora — versão 2.0.0** | | | **49** | | | |
| Fase 22 | BL-60 Integração contínua | 4 | 18 | 2 | 🟨 | 13/11 | |
| Fase 23 | BL-05 Monitoramento de erros | 4 | 12 | 2 | 🟨 | 13/11 | |
| Fase 24 | BL-01 Backend (1/4): monorepo, API, banco e contrato | 3 | 23 | 8 | ✅ | 16/11 | 16/11 |
| Fase 25 | BL-01 Backend (2/4): cadastros e agenda | 1 | 12 | 7 | 🟨 | 16/11 | |
| Fase 26 | BL-01 Backend (3/4): leitos, emergência, farmácia e rotinas | 2 | 15 | 9 | 🟨 | 16/11 | |
| Fase 27 | BL-01 Backend (4/4): navegador na API e ambientes | 2 | 15 | 5 | 🟨 | 16/11 | |
| Fase 28 | BL-02 Autenticação e perfis | 7 | 21 | 8 | 🟨 | 17/11 | |
| Fase 29 | BL-03 Auditoria (LGPD) | 5 | 11 | 4 | 🟨 | 17/11 | |
| Fase 30 | BL-04 Criptografia, backup e guarda | 6 | 9 | 4 | 🟨 | 03/12 | |
| Encerramento 1 | Versão 2.0.0 com dados reais | — | 6 | 1 | 🟨 | 04/12 | |
| **Onda 2** | **Próximo — versões 2.1 a 2.3** | | | **47** | | | |
| Fase 31 | BL-10 Agenda por dia e bloqueios | 4 | 14 | 6 | 🟨 | 04/12 | |
| Fase 32 | BL-13 Pacientes sem CPF | 4 | 13 | 5 | 🟨 | 04/12 | |
| Fase 33 | BL-18 Alergias estruturadas | 5 | 14 | 6 | 🟨 | 04/12 | |
| Fase 34 | BL-30 Estrutura hospitalar | 4 | 10 | 5 | 🟨 | 05/12 | |
| Fase 35 | BL-23 CID-10 | 3 | 7 | 4 | 🟨 | 07/12 | |
| Fase 36 | BL-40 Relatórios | 6 | 14 | 7 | 🟨 | 07/12 | |
| Fase 37 | BL-44 Notificações | 4 | 9 | 4 | 🟨 | 07/12 | |
| Fase 38 | BL-50 Configurações | 4 | 8 | 6 | 🟨 | 08/12 | |
| Fase 39 | BL-51 Meu perfil | 4 | 6 | 2 | 🟨 | 11/12 | |
| Fase 40 | BL-17 Campo de data | 3 | 6 | 2 | 🟨 | 11/12 | |
| Encerramento 2 | Versão 2.3.0 | — | 5 | 0,5 | 🟨 | 11/12 | |
| **Onda 3** | **Depois — versões 2.4 a 2.9** | | | **~70** | | | |
| Fase 41 | BL-61 Revisão por PR | 3 | 4 | 0,5 | 🟨 | 12/12 | |
| Fase 42 | BL-06 Tempo real | 4 | 9 | 5 | 🟨 | 12/12 | |
| Fase 43 | BL-11 Calendário semanal e mensal | 3 | 8 | 5 | 🟨 | 14/12 | |
| Fase 44 | BL-12 Encaixes e lista de espera | 4 | 7 | 4 | 🟨 | 14/12 | |
| Fase 45 | BL-14 Convênios e procedimentos | 4 | 7 | 5 | 🟨 | 14/12 | |
| Fase 46 | BL-15 Lembretes | 5 | 10 | 9 | 🟨 | 14/12 | |
| Fase 47 | BL-16 Importação e exportação CSV | 3 | 7 | 4 | 🟨 | 15/12 | |
| Fase 48 | BL-21 Prescrição e aprazamento | 5 | 13 | 12 | 🟨 | 15/12 | |
| Fase 49 | BL-24 Protocolo de classificação | 4 | 6 | 6 | ⬜ | | |
| Fase 50 | BL-31 Painel de chamada | 3 | 4 | 3 | 🟨 | 15/12 | |
| Fase 51 | BL-32 Dispensação ambulatorial | 2 | 3 | 3 | ⬜ | | |
| Fase 52 | BL-34 Inventário com código de barras | 4 | 5 | 4 | ⬜ | | |
| Fase 53 | BL-35 Gráfico dos sinais vitais | 2 | 3 | 1 | ⬜ | | |
| Fase 54 | BL-36 Ícones na linha do tempo | 2 | 3 | 1 | ⬜ | | |
| Fase 55 | BL-41 Desempenho por departamento | 3 | 5 | 3 | ⬜ | | |
| Fase 56 | BL-45 Busca global | 3 | 4 | 4 | ⬜ | | |
| Encerramento 3 | Versão 2.9.0 | — | 5 | 0,5 | ⬜ | | |
| **Onda 4** | **Ideias — versão 3.x** | | | **~65** | | | |
| Fase 57 | BL-07 PWA offline | 4 | 5 | 6 | ⬜ | | |
| Fase 58 | BL-20 Prontuário eletrônico | 5 | 7 | 15 | ⬜ | | |
| Fase 59 | BL-22 Interações medicamentosas | 4 | 5 | 6 | ⬜ | | |
| Fase 60 | BL-33 Compras e fornecedores | 4 | 5 | 9 | ⬜ | | |
| Fase 61 | BL-42 Tela de Análises | 4 | 5 | 8 | ⬜ | | |
| Fase 62 | BL-43 Assistente com IA | 3 | 5 | 8 | ⬜ | | |
| Fase 63 | BL-46 Central de mensagens | 4 | 5 | 8 | ⬜ | | |
| Fase 64 | BL-52 Outros idiomas | 4 | 5 | 5 | ⬜ | | |
| Encerramento 4 | Versão 3.x | — | 4 | 0,5 | ⬜ | | |
| **Total** | **40 melhorias** | **161** | **409** | **~231** | ⬜ | | |

**Ordem das ondas**

```mermaid
flowchart LR
    E0[Etapa 0<br/>1.2.0 publicada] --> O1[Onda 1<br/>CI, monitoramento,<br/>backend, login,<br/>auditoria, backup<br/>→ 2.0.0]
    O1 --> O2[Onda 2<br/>agenda, documentos,<br/>alergias, estrutura,<br/>CID-10, relatórios,<br/>notificações, config<br/>→ 2.3.0]
    O2 --> O3[Onda 3<br/>tempo real, calendário,<br/>convênios, lembretes,<br/>prescrição…<br/>→ 2.9.0]
    O3 --> O4[Onda 4<br/>seguir ou não<br/>→ 3.x]
```

> **Duas pessoas:** na Onda 1, uma faz 22 → 23 e a outra prepara a 24 (monorepo). Na Onda 2, BL-13 + BL-18 com uma e BL-10 + BL-30 com outra; depois BL-23 → BL-40. Na Onda 3, BL-06 libera BL-31, BL-44 em tempo real e BL-46.

---

## 📅 Cronograma por onda

| Semanas | Onda | Fases | Entrega verificável |
|:---:|---|---|---|
| 0 | Etapa 0 | — | 1.2.0 em produção; decisões D21–D35 aprovadas; contratos de hospedagem e Sentry |
| 1 | Onda 1 | 22, 23 | PR com teste quebrado fica vermelho; erro provocado aparece no Sentry sem dados pessoais |
| 2–3 | Onda 1 | 24 | Monorepo; API e banco sobem com 1 comando; OpenAPI publicado |
| 4–5 | Onda 1 | 25 | Cadastros e agenda no servidor com os testes de serviço verdes contra o banco |
| 6–7 | Onda 1 | 26 | Módulos no servidor; 500 operações aleatórias sem violação contra o banco |
| 8 | Onda 1 | 27 | Navegador na API; cenários e2e 1–10 verdes; demonstração 2.0-beta publicada |
| 9–10 | Onda 1 | 28 | Login com MFA; matriz ação × perfil 100% testada |
| 11 | Onda 1 | 29, 30 | Auditoria; criptografia de campo; restauração testada; **2.0.0 com dados reais** |
| 12–21 | Onda 2 | 31–40 | 2.1.0 (semana 15), 2.2.0 (semana 18), 2.3.0 (semana 21) |
| 22–35 | Onda 3 | 41–56 | 2.4.0 a 2.9.0, uma a cada 2–3 semanas |
| 36+ | Onda 4 | 57–64 | Só os itens com "seguir" aprovado |

> **Margem:** a Onda 1 não tem folga. Se a Fase 26 passar de 12 dias, separe a farmácia numa fase própria e registre no Diário.

---

## 🔁 Rotina de cada fase (git, PR e fechamento)

**Abertura (`N.0`)**
1. 👤 Atualizar a `main` e criar a branch `feat/fase-N-<nome>`
2. Confirmar a base verde (a partir da Fase 22: o último check da `main` verde)
3. Ler a melhoria na especificação: processos, decisões, regras e critérios de conclusão
4. Conferir que as decisões da fase estão aprovadas (senão, a fase fica 🟥)

**Durante**
- Um commit por etapa (processo), com a mensagem `fase-N: N.E descrição`
- Migração de banco junto do código que a usa, revisada e com plano de volta

**Fechamento (`N.F`)**
1. Integração contínua verde (lint, formato, i18n, cobertura, build, pacote, e2e)
2. Metas de cobertura (`dominio` ≥ 90%, serviços da API ≥ 85%, `components/ui/` ≥ 70%)
3. Pacote inicial medido; crescimento acima de 5 kB na onda precisa de justificativa
4. Telas novas em 375, 768 e 1280 px, claro e escuro, teclado, escala de cinza, axe sem violações
5. A partir da Fase 28: permissões das ações novas testadas; a partir da Fase 29: auditoria das ações novas
6. Sessão de uso no navegador (~10 min) com as telas da fase, sem erros no console (lição do Encerramento)
7. `docs/PR_FASE_N.md` com resumo, processos entregues, números, desvios e capturas
8. Checkboxes deste plano, painel da especificação e `BACKLOG_MEDICORE.md` atualizados
9. 👤 PR revisado e mesclado (a partir da Fase 41, com a `main` protegida)

---

## 🛠️ Comandos de referência

| Para quê | Comando (a partir de) |
|---|---|
| Rodar o app (hoje) | `npm run dev` |
| Subir API + banco locais | `docker compose up -d && npm run dev --workspaces` (Fase 24) |
| Migrações do banco | `npm run db:gerar` · `npm run db:migrar` · `npm run db:semear` (Fase 24) |
| Testes do domínio e do app | `npm run test --workspace packages/dominio` · `npm run test --workspace apps/web` |
| Testes da API (com banco em contêiner) | `npm run test --workspace apps/api` (Fase 24) |
| Testes de contrato | `npm run test:contrato` (Fase 24) |
| Ponta a ponta contra a API | `npm run test:e2e` (Fase 27: sobe API, banco e app) |
| Carga | `npm run carga` (k6, Fase 27) |
| Pacote inicial | `npm run pacote:medir` |
| Textos fora do i18n | `npm run i18n:verificar` |
| Documentação da API | `http://localhost:3000/api/v1/docs` (Fase 24) |

---

## 🎓 Lições dos planos anteriores aplicadas aqui

| Lição (Encerramento da 1.2.0) | Como este plano aplica |
|---|---|
| O orçamento de armazenamento usou tamanhos estimados e só a Fase 21 mostrou o problema | Medições reais logo na fase que cria o dado: carga e p95 já na Fase 27, não no fim da onda |
| Sem acesso de escrita ao GitHub, os PRs se acumularam e não houve prévia | Etapa 0 resolve o acesso; Fase 22 (CI) primeiro; um PR por fase, mesclado antes da próxima |
| Pendências adiadas "para depois" sem número se perderam | Regra 5 do [Como usar](#-como-usar): toda pendência vira código no backlog no mesmo dia |
| O pacote inicial chegou ao teto | Teto de +5 kB por onda; telas novas sempre sob demanda; `pacote:medir` na CI |
| Um bug só apareceu no uso real (alta no mesmo minuto) | Sessão de uso no navegador no fechamento de toda fase com tela |
| Testes de tela instáveis sob carga | Na CI, os testes rodam sob carga real; teste instável é corrigido na hora, nunca repetido até passar |
| Invariantes, e2e com relógio fixo e verificação por fase funcionaram | Continuam: invariantes viram restrições do banco e rotina noturna; os cenários 1–10 rodam contra a API |

---

## Etapa 0 — Preparação

**Objetivo:** começar com a 1.2.0 publicada, os acessos resolvidos e as decisões da Onda 1 aprovadas. **Duração:** 2 dias.

### 0.1 Fechar a 1.2.0

- [x] **0.1.1** 👤 Mesclar na `main` os PRs das Fases 19, 20 e 21 e o `release/1.2.0`, nessa ordem · ✔ Vercel "Ready" na produção — *13/11: PRs #5, #6 e #7 mesclados; `main` = `c487e33`, mesma árvore do `release/1.2.0`*
- [x] **0.1.2** 👤 Criar e enviar a tag `v1.2.0` — *13/11: movida para `c487e33` (merge do `release/1.2.0`)*
- [x] **0.1.3** Testar a URL publicada: emergência → internação → dispensação → alta, no desktop e no celular · ✔ sem erros no console — *13/11: testada por você*
- [ ] **0.1.4** 👤 Verificações manuais pendentes da 1.2.0: NVDA (P1, P9, Painel, L1, E2, F3), revisão de termos e mensagens, testes com duas abas · 🔗 `docs/VERIFICACAO_MANUAL.md` · ✔ registro preenchido; correções viram itens do backlog

### 0.2 Acessos

- [ ] **0.2.1** 👤 Instalar o app do Claude no repositório do GitHub (ou definir quem faz os pushes) · ✔ um push de teste numa branch funciona
- [ ] **0.2.2** 👤 Confirmar o acesso ao time da Vercel e às variáveis de ambiente dos projetos

### 0.3 Decisões e contratos da Onda 1

- [x] **0.3.1** 👤 Aprovar ou ajustar D21–D35 · 🔗 [Decisões](PLANO_MELHORIAS_MEDICORE.md#-decisões-propostas) · ✔ resultado no Registro da especificação — *13/11: aprovadas como recomendadas*
- [ ] **0.3.2** 👤 Escolher o provedor de hospedagem da API e do banco com região no Brasil (D23) e iniciar o contrato de operador de dados com o jurídico · 🔗 RS-21 — *13/11: provedor escolhido, Google Cloud em São Paulo (D23); falta o contrato*
- [ ] **0.3.3** 👤 Criar a conta do Sentry (ou alternativa da D34) e o projeto `medicore-web`
- [ ] **0.3.4** 👤 Indicar quem aprova os itens clínicos e jurídicos das Ondas 3 e 4 (direção clínica, farmácia, enfermagem, jurídico)

### 0.4 Linha de base

- [x] **0.4.1** Registrar no Diário os números de partida (iguais aos finais da 1.2.0): 672 Vitest, 139 Playwright, cobertura 92,3%, pacote 153,6 kB, Lighthouse do Painel 99 · ✔ tabela da linha de base preenchida — *13/11: medida de novo na `main`, mesmos números*
- [ ] **0.4.2** Atualizar o painel de execução: Etapa 0 ✅

---

## Onda 1 — Agora (Fases 22–30, versão 2.0.0)

## Fase 22 — BL-60 Integração contínua no GitHub

**Objetivo:** nada entra na `main` sem as verificações. **Duração:** 2 dias. **Branch:** `feat/fase-22-integracao-continua`. **Especificação:** BL-60, D35.

### 22.0 Abertura
- [x] **22.0.1** 👤 Criar a branch a partir da `main` com a 1.2.0 — *13/11: criada sobre a `docs/plano-melhorias` (planos + Etapa 0)*
- [x] **22.0.2** Rodar localmente a sequência completa (`lint`, `format:check`, `i18n:verificar`, `test:coverage`, `build`, `pacote:medir`, `test:e2e`) e anotar o tempo de cada uma — *lint 2,7 s · format 13,5 s · i18n 1,8 s · cobertura 254 s · build 19 s · pacote 0,3 s · e2e 7,0 min (2 workers)*
- [x] **22.0.3** Corrigir a formatação dos 10 `docs/PR_FASE_*.md` que hoje falham no `format:check` (8–13, 16, 18–20), senão o primeiro PR com CI já fica vermelho · ✔ `npm run format:check` verde

### 22.1 Verificar um PR · BL-60.1
- [x] **22.1.1** ⭐ `.github/workflows/verificacoes.yml`: gatilho em `pull_request` e `push` na `main`; Node 22; `npm ci` com cache · ✔ o workflow aparece no PR — *escrito e validado com `actionlint`; 13/11: rodou no PR #8 e na `main`*
- [x] **22.1.2** Passos `lint`, `format:check` e `i18n:verificar` em um job rápido (`estatica`)
- [x] **22.1.3** Job `testes`: `test:coverage` com as metas de `vite.config.ts`; anexar o relatório de cobertura
- [x] **22.1.4** Job `pacote`: `build` e `pacote:medir` (falha com marcador dos módulos)
- [x] **22.1.5** Job `e2e`: instalar o Chromium do Playwright com cache; `test:e2e`; anexar o relatório e os traces das falhas — *em 2 partes (`--shard`); 3,2 min por parte localmente*
- [x] **22.1.6** Check obrigatório agregado "verificacoes" que depende dos quatro jobs · ✔ um PR com um teste quebrado de propósito fica vermelho — *13/11: comprovado sem querer na 1ª execução do PR #8: um teste instável falhou e o `verificacoes` ficou vermelho. O teste foi corrigido (22.F.4)*

### 22.2 Verificar a `main` · BL-60.2
- [x] **22.2.1** Mesmo workflow no push da `main`; aviso por e-mail ao responsável quando falhar · ✔ commit verde mostra o check

### 22.3 Publicar só com tudo verde · BL-60.3
- [ ] **22.3.1** 👤 Na Vercel, ligar "esperar os checks do GitHub" para a produção · ✔ com o check vermelho, a produção não muda — *13/11: não confirmado; a versão do PR #8 ficou pronta 2,5 min antes de o check terminar, o que indica que ainda não está ligado*
- [x] **22.3.2** Documentar no README (seção Deploy) como a publicação depende da CI

### 22.4 Comparar o pacote · BL-60.4
- [x] **22.4.1** Passo que mede o pacote da `main` (em cache) e do PR e comenta a diferença no PR · ✔ comentário com "153,6 kB → X kB (±Y)" — *13/11: comentário "153,6 kB → 153,6 kB (±0,0 kB)" no PR #8, comparando com a medição da `main`*
- [x] **22.4.2** Aviso (não falha) quando o crescimento passar de 5 kB

### 22.F Fechamento
- [x] **22.F.1** Tempo total do workflow < 15 min (paralelismo dos jobs) · ✔ número no Diário — *13/11: 3 min 00 s na `main`; 3 min 22 s no PR*
- [x] **22.F.4** Corrigir o teste instável da 1ª execução (`leitos.paginas.test.tsx`, busca de paciente no mapa: digitação letra a letra em 130 cartões passou de 5 s na CI) · ✔ 3 execuções com 1 CPU e cobertura; `test:coverage` com 2 CPUs verde — *13/11, branch `fix/fase-22-pendencias`*
- [x] **22.F.2** `docs/PR_FASE_22.md`; painel e backlog (BL-60 ✅)
- [x] **22.F.3** 👤 PR revisado e mesclado — *13/11: PR #8 mesclado às 13:45, antes de a 1ª execução terminar (ela ficou vermelha); por isso a 22.F.4 e a antecipação da Fase 41*

## Fase 23 — BL-05 Monitoramento de erros

**Objetivo:** erros de produção visíveis, sem dados pessoais. **Duração:** 2 dias. **Branch:** `feat/fase-23-monitoramento`. **Especificação:** BL-05, D34.

### 23.0 Abertura
- [ ] **23.0.1** 👤 Criar a branch; conferir o projeto no Sentry (0.3.3) e a chave pública (DSN) nas variáveis da Vercel — *13/11: branch criada sobre a `fix/fase-22-pendencias`; 👤 falta o projeto no Sentry e o DSN na Vercel*

### 23.1 Capturar um erro da tela · BL-05.1
- [x] **23.1.1** Instalar o SDK do Sentry carregado **sob demanda** (depois da primeira pintura), para não pesar no pacote inicial · ✔ `pacote:medir` com crescimento < 1 kB — *+0,4 kB (153,6 → 154,0); o SDK (53 kB) vem sob demanda*
- [x] **23.1.2** Ligar no `errorElement` do roteador, no `ErrorState` e em erros não tratados; incluir rota sem parâmetros, versão e ambiente — *`ErroDeRota`; `useAsync`/`useColecao`, que alimentam o `ErrorState`; `error` e `unhandledrejection`*
- [x] **23.1.3** ⭐ Filtro `beforeSend` que remove nomes, CPF, e-mail, telefone, alergias, valores de campos, corpo e parâmetros de requisições · 🔗 D34 — *`src/monitoramento/limpeza.ts` + `dataCollection` do SDK desligada*
- [x] **23.1.4** Teste do filtro: evento com um paciente de exemplo inteiro não sai com nenhum dado pessoal · ✔ teste unitário — *23 testes da limpeza; também conferido com o SDK real contra um Sentry falso local*
- [x] **23.1.5** Enviar os mapas de código no build da Vercel (e não publicá-los) — *ligado só com `SENTRY_AUTH_TOKEN`; com token falso, os mapas foram apagados e o build terminou*

### 23.2 Capturar um erro da API · BL-05.2
- [ ] **23.2.1** Deixar pronto o módulo de captura da API (usado a partir da Fase 24), com o mesmo filtro e o `id` do evento na resposta 500 — *limpeza pronta e sem depender do SDK; o módulo da API passa para a 24.3.6*
- [x] **23.2.2** A tela de erro mostra "código {id}" quando houver · 🔗 E-09 — *"Código do erro para o suporte: 01234567"*

### 23.3 Alertar a equipe · BL-05.3
- [ ] **23.3.1** 👤 Regras de alerta: erro novo e pico (> 10 em 5 min) por e-mail

### 23.4 Monitorar as invariantes · BL-05.4
- [x] **23.4.1** Deixar anotado para a Fase 26 (rotina A17 no servidor → evento no Sentry) · ✔ tarefa 26.2.4 existe

### 23.F Fechamento
- [ ] **23.F.1** Erro provocado em homologação aparece com a pilha legível e sem dados pessoais · ✔ captura no PR — *conferido localmente com o SDK real (Sentry falso); 👤 falta em homologação, depois do DSN*
- [ ] **23.F.2** `docs/PR_FASE_23.md`; painel; backlog (BL-05 ✅); 👤 PR mesclado — *PR_FASE_23 e plano atualizados; BL-05 🟨 até o DSN; 👤 PR*

## Fase 24 — BL-01 Backend (1/4): monorepo, API, banco e contrato

**Objetivo:** API e banco funcionando localmente, com o contrato publicado. **Duração:** 8 dias. **Branch:** `feat/fase-24-backend-fundacao`. **Especificação:** BL-01.1 a BL-01.3, D21–D25, D28.

### 24.0 Abertura
- [x] **24.0.1** 👤 Criar a branch; conferir D21–D25 e D28 aprovadas — *16/11: sobre a `feat/fase-23-monitoramento`; D21–D25 e D28 aprovadas na Etapa 0*
- [x] **24.0.2** Inventário das funções exportadas de `src/services/` (nome, entrada, saída, coleções lidas e gravadas) · ✔ tabela em `docs/backend/INVENTARIO.md` — *181 funções em 24 arquivos, 51 em transação, com o destino de cada arquivo*

### 24.1 Montar o monorepo · BL-01.1
- [x] **24.1.1** ⭐ Workspaces do npm: mover o app para `apps/web` sem mudar código; ajustar scripts, Vite, Vitest, Playwright e a Vercel (diretório raiz) · ✔ 672 testes e 139 e2e verdes; prévia da Vercel igual — *372 arquivos movidos, imports de 226 reescritos por script; 717 Vitest e 139 e2e verdes; 👤 falta conferir a prévia da Vercel (saída em `apps/web/dist`)*
- [x] **24.1.2** Criar `packages/dominio` e mover tipos (`types/`), esquemas (`schemas/`) e textos de erro usados pelas regras — *também os textos (`i18n`), as classes de erro, `config/` e os seeds; desvio registrado no Diário*
- [x] **24.1.3** Mover para o domínio os algoritmos puros: `fila`, `fefo`, `alergia`, `compatibilidade-leito`, `tempos`, `sinais-vitais`, `consistencia`, `datas`, `agenda` · ✔ testes de `utils/` passam no pacote novo com a mesma cobertura — *15 algoritmos (os 9 do plano e as dependências: `busca`, `validacao`, `relogio`, `autor`, `id`, `indicadores`); `utils/` com 96% no pacote novo*
- [x] **24.1.4** O app passa a importar do `@medicore/dominio`; `pacote:medir` sem crescimento — *pacote 154,0 → 153,9 kB*
- [x] **24.1.5** A CI (Fase 22) roda por workspace — *typecheck por pacote e job "API e banco"; 👤 falta a 1ª execução no GitHub*

### 24.2 Subir a API e o banco · BL-01.2
- [x] **24.2.1** `apps/api` com Fastify, TypeScript, carregamento de configuração por variáveis de ambiente (validadas com zod) e logs estruturados sem dados pessoais
- [x] **24.2.2** `docker-compose.yml` com PostgreSQL 16 e a API; `npm run dev` sobe tudo · ✔ `/api/v1/saude` responde 200 — *`docker compose up -d` (banco) + `npm run dev` (API e app); o Docker Hub está bloqueado aqui: fluxo simulado num PostgreSQL 16 local; 👤 rodar numa máquina com Docker*
- [x] **24.2.3** ⭐ Esquema Drizzle com as 13 tabelas (cadastros, agenda, atividades, leitos, internações, solicitações, atendimentos, medicamentos, lotes, movimentações, dispensações, resumos) e os campos de versão e datas
- [x] **24.2.4** ⭐ Restrições da arquitetura: `UNIQUE`, índices únicos parciais (R-L1, R-E10), `CHECK` de estoque, `EXCLUDE` de consultas sobrepostas, `UNIQUE (dia, numero)` · 🔗 D25 · ✔ teste que viola cada uma recebe o erro do banco — *9 testes: cada restrição recusa e vira o conflito certo*
- [x] **24.2.5** Usuário do banco da aplicação sem `UPDATE`/`DELETE` em movimentações (R-F9) — *papel `medicore_app` sem UPDATE, DELETE nem TRUNCATE*
- [x] **24.2.6** Migração inicial gerada e revisada; `db:migrar` idempotente — *`0000_inicial` (Drizzle) + `0001_restricoes` (à mão)*
- [x] **24.2.7** Semeadura: os geradores de `data/seeds/` rodam no servidor (A16) · ✔ mesmos números dos dados de exemplo (72% de ocupação, 3 com estoque baixo) — *120 pacientes, 130 leitos, 366 movimentações…; 72% e 3; ida e volta igual; invariantes verdes*
- [x] **24.2.8** Testes da API com PostgreSQL em contêiner (Testcontainers) na CI — *16/11: rodou na CI do GitHub com Testcontainers, verde (job "API e banco", 53 s)*

### 24.3 Contrato e erros · BL-01.3
- [x] **24.3.1** Gerar o OpenAPI a partir dos esquemas zod; `/api/v1/docs` · 🔗 D24 — *`/api/v1/openapi.json`, `/api/v1/docs` e `docs/backend/openapi.json`*
- [x] **24.3.2** ⭐ Tradutor de erros (classes → 422/409/412/404/500) e o inverso no navegador · 🔗 [Contrato](PLANO_MELHORIAS_MEDICORE.md#-contrato-da-api-e-erros) — *`@medicore/dominio/contrato/erros`; erro do Drizzle sem SQL nem valores (R-API4)*
- [x] **24.3.3** `ETag` nas leituras e `If-Match` obrigatório nas gravações (R-API1, 412, 428)
- [x] **24.3.4** Padrão de listas: paginação, busca, filtros e ordenação como hoje (R-API2) — *padrão 10, máximo 100; ordenação com a colação `pt_br_base`; validado com rotas de exemplo (só nos testes)*
- [x] **24.3.5** Testes de contrato: cada rota confere o formato da resposta e dos erros — *17 testes de contrato*
- [x] **24.3.6** Captura de erros da API no Sentry (vinda da 23.2.1): módulo com `limpeza.ts` (movida para `packages/dominio`) e o `id` do evento na resposta 500 — *`limpeza.ts` já estava no domínio; Sentry só com `SENTRY_DSN`*

### 24.F Fechamento
- [x] **24.F.1** CI verde com os três workspaces; `docs/PR_FASE_24.md` com o diagrama e o inventário — *16/11: CI verde no PR #9 e na `main` (3 min 30 s)*
- [x] **24.F.2** Painel; 👤 PR mesclado — *16/11: PR #9 mesclado; de novo antes de o `verificacoes` terminar (ver Diário)*

## Fase 25 — BL-01 Backend (2/4): cadastros e agenda no servidor

**Objetivo:** P1–P13 no servidor, com as mesmas regras. **Duração:** 7 dias. **Branch:** `feat/fase-25-backend-cadastros`. **Especificação:** BL-01.4.

### 25.0 Abertura
- [x] **25.0.1** 👤 Criar a branch; separar a lista de rotas a partir do inventário (24.0.2) — *16/11: branch sobre a `main` com a Fase 24; 33 rotas a partir do inventário*

### 25.1 Cadastros e agenda no servidor · BL-01.4
- [x] **25.1.1** Pacientes: listar, obter, criar, editar, inativar, reativar, excluir (P1–P5, R-P1–R-P6, R-X2, R-X3) com as transações no banco — *busca sem acentos com `unaccent` (migração 0002); paridade com `filtrarPorTermo` e `ordenar` testada em 34 casos*
- [x] **25.1.2** Médicos: listar, obter, criar, editar, inativar, reativar (P6–P8, R-M1–R-M4, R-X4)
- [x] **25.1.3** ⭐ Agenda: horários livres (A1/A2) no servidor, agendar, reagendar, cancelar, concluir, falta, baixa em lote (P9–P13); o `EXCLUDE` como última garantia (E-04)
- [x] **25.1.4** Atividades: gravadas na mesma transação de cada operação (R-X6)
- [x] **25.1.5** Pendências entre módulos (R-X2–R-X4) lendo as tabelas dos módulos (ainda vazias até a Fase 26)
- [x] **25.1.6** Painel: indicadores dos cadastros (`useIndicadoresPainel`) como rota de indicadores
- [x] **25.1.7** Rota de CEP continua no navegador (só o CEP sai do navegador; sem mudança) — *sem mudança*

### 25.T Testes
- [x] **25.T.1** ⭐ Os testes de serviço de pacientes, médicos e consultas rodam contra a API e o banco · ✔ mesmas asserções, todas verdes — *40 de 40, mesmas asserções, pelo cliente HTTP com as assinaturas do navegador*
- [x] **25.T.2** Concorrência real: duas transações agendando o mesmo horário (uma recebe E-04); duas edições do mesmo paciente (uma recebe 412) — *7 testes, 3 rodadas verdes*
- [x] **25.T.3** Testes de contrato das rotas novas — *34 casos*

### 25.F Fechamento
- [ ] **25.F.1** CI verde; `docs/PR_FASE_25.md`; painel; 👤 PR mesclado — *`docs/PR_FASE_25.md`; 👤 falta a CI no GitHub e o PR*

## Fase 26 — BL-01 Backend (3/4): leitos, emergência, farmácia e rotinas

**Objetivo:** L1–L9, E1–E10, F1–F9, R-X e indicadores no servidor; rotinas sem depender de alguém abrir o sistema. **Duração:** 9 dias. **Branch:** `feat/fase-26-backend-modulos`. **Especificação:** BL-01.5, BL-01.6, R-API3.

### 26.0 Abertura
- [x] **26.0.1** 👤 Criar a branch; listar as transações multi-coleção do inventário e o nível de isolamento de cada uma — *16/11: `docs/backend/TRANSACOES.md` (35 gravações + retenção; leituras `REPEATABLE READ`, gravações `SERIALIZABLE` com trava por área). Antes, correção da CI da `main` (papel `medicore_app` criado ao mesmo tempo por dois arquivos de teste)*

### 26.1 Módulos operacionais no servidor · BL-01.5
- [x] **26.1.1** ⭐ Leitos: L1–L9, mapa, compatíveis (A11), pedidos de leito; transações `SERIALIZABLE` com nova tentativa (R-API3) — *as regras do navegador rodam sobre uma unidade de trabalho no banco (`servicos/operacoes/unidade.ts`); 24 rotas*
- [x] **26.1.2** ⭐ Emergência: E1–E10, fila (A7), número do atendimento (A8) com `UNIQUE (dia, numero)` e nova tentativa — *15 rotas; número repetido faz a chegada rodar de novo*
- [x] **26.1.3** ⭐ Farmácia: F1–F9, FEFO (A9) com `SELECT … FOR UPDATE` nos lotes, livro de controlados — *23 rotas; movimentações lidas só por medicamento ou filtro*
- [x] **26.1.4** Regras entre módulos: óbito (R-X7), situação hospitalar (R-X8), pendências (R-X2–R-X4) — *10 testes portados; inativar × internar ao mesmo tempo testado*
- [x] **26.1.5** Indicadores (A12–A14) e resumo de estoque como rotas de leitura, com o mesmo resultado de hoje — *6 rotas; 10 testes portados (72% de ocupação, alertas)*
- [x] **26.1.6** Janelas de correção (D19) com a hora do servidor — *desfazer alta, reabrir e estornar usam o relógio da API; testes de janela portados*

### 26.2 Rotinas do servidor · BL-01.6
- [x] **26.2.1** Agendador com trava no banco (uma execução por dia, mesmo com mais de uma instância da API) — *tabela `rotinas` (migração 0003); a cada 15 min; testado com duas instâncias. Na Fase 27: 1 instância mínima no Cloud Run ou Cloud Scheduler*
- [x] **26.2.2** Retenção e resumos mensais (A15); os tetos por coleção da D15 deixam de existir · ✔ teste da retenção contra o banco — *movimentações nunca saem (R-F9), então os lotes também ficam*
- [x] **26.2.3** Rotina do dia: `lote_vencido` e `estoque_baixo`
- [x] **26.2.4** ⭐ Verificação das invariantes (A17) toda madrugada; violação vira evento no Sentry com os ids · 🔗 BL-05.4 — *marcador e contexto `invariante` liberados na limpeza*

### 26.T Testes
- [x] **26.T.1** ⭐ Os testes de serviço de leitos, emergência e farmácia rodam contra o banco · ✔ todas as asserções verdes — *87 de 87; 6 asserções ajustadas na forma (campo apagado não vem no JSON; 100 por página)*
- [x] **26.T.2** ⭐ Teste de 500 operações aleatórias contra a API, com `verificarConsistencia()` depois de cada uma · ✔ 3 sementes sem violação — *50 s*
- [x] **26.T.3** Concorrência real: duas transações no mesmo leito (E-11) e no último estoque (E-12) — *6 cenários × 3 rodadas (+ A8, E-14, R-X2, E-16) e 3 da nova tentativa. Achado: a trava consultiva tirava o retrato antes de esperar; trocada por `LOCK TABLE`*

### 26.F Fechamento
- [ ] **26.F.1** CI verde; `docs/PR_FASE_26.md`; painel; 👤 PR mesclado — *`docs/PR_FASE_26.md`; 👤 falta a CI no GitHub e o PR*

## Fase 27 — BL-01 Backend (4/4): o navegador usa a API e ambientes

**Objetivo:** as telas funcionam igual, com os dados no servidor; demonstração 2.0-beta publicada. **Duração:** 5 dias. **Branch:** `feat/fase-27-backend-corte`. **Especificação:** BL-01.7, BL-01.8, D26–D28.

### 27.0 Abertura
- [ ] **27.0.1** 👤 Criar a branch; 👤 criar os bancos de demonstração e homologação no provedor (D23, D28) — *16/11: branch criada (1º commit corrige a cobertura do domínio, CI do PR #11); 👤 os bancos: passo a passo em `docs/backend/PUBLICACAO.md`*

### 27.1 O navegador usa a API · BL-01.7
- [x] **27.1.1** ⭐ Adaptador HTTP: cada função de `src/services/` passa a chamar a API, com as mesmas assinaturas e as mesmas classes de erro — *com `VITE_API_URL`, o build troca os 15 serviços por `services/api/`; sem ela, segue o modo navegador (decisão do usuário)*
- [x] **27.1.2** `useColecao` recarrega depois de gravações próprias e a cada 30 s nas telas operacionais (fila, mapa, estoque, Painel) · 🔗 D26
- [x] **27.1.3** Erro de rede (E-22) com "Tentar de novo"; nada gravado pela metade — *o botão reenvia a gravação; a versão impede gravar duas vezes*
- [x] **27.1.4** O `localStorage` só guarda tema e preferências; o código do repositório local sai do app (fica só nos testes que ainda o usam) — *no modo API, o repositório local não entra no pacote (144,4 kB); o modo navegador sai numa limpeza depois da 2.0-beta*

### 27.2 Ambientes e corte · BL-01.8
- [ ] **27.2.1** Prévia por PR com banco de homologação; demonstração com a semeadura dos dados de exemplo — *pronto: workflow `publicar-api.yml`, `SEMEAR=se-vazio`, CORS das prévias; 👤 ligar no Google Cloud, GitHub e Vercel*
- [x] **27.2.2** "Restaurar dados de exemplo" vira rotina da demonstração (só lá)
- [x] **27.2.3** Aviso único no primeiro acesso depois da troca: "Os dados de exemplo agora ficam no servidor" · 🔗 D27
- [ ] **27.2.4** Rotinas do dia na nuvem (vinda da 26.2.1): o Cloud Run para o relógio quando escala para zero; deixar 1 instância mínima ou chamar as rotinas pelo Cloud Scheduler · ✔ a tabela `rotinas` mostra a execução de cada dia em homologação — *rota `POST /rotinas/executar` com `ROTINAS_CHAVE` e o Scheduler no guia; 👤 criar no Google Cloud*

### 27.T Testes
- [x] **27.T.1** ⭐ Cenários e2e 1 a 10 contra a API local (a CI sobe API, banco e app) · ✔ 3 vezes seguidas verdes — *11 + 1 pulado (aviso entre abas, só do modo navegador), 3 rodadas; job novo na CI*
- [x] **27.T.2** Carga: 50 usuários simultâneos com k6 nas telas operacionais · ✔ p95 < 300 ms por chamada · 🔗 RS-22 — *medir também a unidade de trabalho da Fase 26 (lê as tabelas pequenas inteiras a cada gravação; a lista de movimentações sem filtro lê todas); 16/11: k6 em `apps/api/carga/`. Uso real p95 34–35 ms; ritmo intenso (87 chamadas/s numa instância, 2 vCPU com banco e k6) p95 663 ms — no Cloud Run, até 3 instâncias*
- [x] **27.T.3** Lighthouse ≥ 90 no Painel, mapa, fila, estoque e dispensar — *desktop, modo API: 99, 96, 96–97, 97, 96*

### 27.V Verificação
- [ ] **27.V.1** Sessão de uso de 10 min na demonstração publicada, com duas pessoas ao mesmo tempo · ✔ sem erros e sem violação na rotina A17 do dia seguinte

### 27.F Fechamento
- [ ] **27.F.1** `docs/PR_FASE_27.md`; painel; backlog (BL-01 ✅ — ainda sem dados reais); 👤 PR mesclado; demonstração 2.0-beta publicada — *`docs/PR_FASE_27.md`; 👤 falta publicar a API e ligar `VITE_API_URL`*
- [ ] **27.F.2** Depois da demonstração 2.0-beta no ar com `VITE_API_URL`: tirar o modo navegador (repositório local, `services/*.ts` locais, a troca do `vite.config.ts`) e passar os testes de tela para a API ou para um transporte falso · ✔ pacote sem o repositório local nos dois builds

## Fase 28 — BL-02 Autenticação e perfis de acesso

**Objetivo:** cada pessoa com a própria conta e só o que o perfil permite. **Duração:** 8 dias. **Branch:** `feat/fase-28-autenticacao`. **Especificação:** BL-02, D29–D31, R-AU1–R-AU5, E-19–E-21.

### 28.0 Abertura
- [ ] **28.0.1** 👤 Criar a branch; conferir D29–D31; serviço de e-mail transacional para convites e redefinição (👤 conta) — *branch criada; e-mail pelo Resend, opcional (`EMAIL_PROVEDOR`); sem ele, o link aparece para o administrador; 👤 criar a conta e o domínio*
- [x] **28.0.2** Tabelas `usuarios`, `perfis_usuario`, `sessoes`, `convites`, `codigos_recuperacao`; permissões por ação em `packages/dominio` (a [matriz](PLANO_MELHORIAS_MEDICORE.md#-perfis-de-acesso))

### 28.1 Entrar · BL-02.1
- [x] **28.1.1** Rota de login: Argon2id (R-AU1), mensagem única para e-mail ou senha errados, bloqueio progressivo (R-AU3, E-21)
- [x] **28.1.2** Sessão em cookie `HttpOnly`, `Secure`, `SameSite=Lax`; proteção CSRF nas gravações (R-AU4) — *código de segurança por sessão no cabeçalho `X-CSRF-Token`; o app chama `/api` no próprio endereço (`middleware.ts` na Vercel, proxy do Vite), para o cookie ser de primeira parte*
- [x] **28.1.3** Tela de login (fora do layout, sem menu), acessível, com o retorno para a rota pedida

### 28.2 Primeiro acesso e MFA · BL-02.2
- [x] **28.2.1** Convite (48 h, uso único) e definição de senha com verificação de senhas vazadas (lista local)
- [x] **28.2.2** MFA por TOTP com QR code e códigos de recuperação; obrigatório para Administrador e Gestão (R-AU2)

### 28.3 Esqueci a senha · BL-02.3
- [x] **28.3.1** Link de redefinição (30 min, uso único), mesma resposta exista ou não a conta; encerra as sessões

### 28.4 Sair e expirar · BL-02.4
- [x] **28.4.1** "Sair" no menu do usuário; expiração por inatividade (30 min) e absoluta (12 h)
- [x] **28.4.2** ⭐ Diálogo E-19 que reabre o login **sem perder o formulário em edição**

### 28.5 Administrar usuários · BL-02.5
- [x] **28.5.1** Tela de usuários (em Configurações): convidar, editar perfis, vincular médico, desativar, desbloquear, redefinir MFA
- [x] **28.5.2** O último Administrador ativo não pode ser desativado (E-17)

### 28.6 Conferir a permissão · BL-02.6
- [x] **28.6.1** ⭐ Verificação de permissão em toda rota da API, negada por padrão (E-20) · 🔗 RS-25
- [x] **28.6.2** O navegador esconde botões, itens de menu e ações rápidas sem permissão (`usePermissao`)
- [x] **28.6.3** O usuário logado substitui o "Dr. Ricardo Almeida" fixo do cabeçalho e do Painel

### 28.7 Autor real · BL-02.7
- [x] **28.7.1** `autor` = `{ usuarioId, nome }` em eventos, movimentações e atividades; os antigos ficam como estão (D31)

### 28.T Testes
- [x] **28.T.1** ⭐ Matriz ação × perfil 100% testada (permitido e E-20)
- [x] **28.T.2** e2e: login com MFA; sessão expirada no meio de um formulário; Recepção não vê "Dar alta"; Farmácia não vê triagem
- [ ] **28.T.3** Varredura de segurança (OWASP ZAP básico) · ✔ sem achado alto — *👤 o ZAP não roda neste ambiente; rodar contra a homologação publicada (`zap-baseline.py -t <app>`)*
- [x] **28.T.4** Nenhuma senha, token ou código em logs, auditoria ou Sentry (R-AU5) · ✔ teste automatizado

### 28.F Fechamento
- [ ] **28.F.1** axe nas telas novas; `docs/PR_FASE_28.md`; painel; backlog (BL-02 ✅); 👤 PR mesclado — *axe no `e2e/acesso.spec.ts`; `docs/PR_FASE_28.md`; 👤 falta o merge*

## Fase 29 — BL-03 Auditoria de acesso (LGPD)

**Objetivo:** responder "quem viu ou mudou, quando e de onde". **Duração:** 4 dias. **Branch:** `feat/fase-29-auditoria`. **Especificação:** BL-03, D32.

### 29.0 Abertura
- [ ] **29.0.1** 👤 Criar a branch; 👤 confirmar com o jurídico o prazo de guarda (D32) — *branch criada; a trilha ainda não apaga nada (nem o usuário da aplicação consegue): a guarda entra quando o prazo for confirmado*
- [x] **29.0.2** Tabela `auditoria` só de inclusão para o usuário da aplicação; índices por paciente, usuário e data

### 29.1 Registrar gravações · BL-03.1
- [x] **29.1.1** ⭐ Gancho único nas gravações: ação, entidade, id, campos alterados (antes → depois, com documentos mascarados), usuário, IP, agente — na mesma transação

### 29.2 Registrar leituras sensíveis · BL-03.2
- [x] **29.2.1** Leituras de cadastro de paciente, CPF completo, alergias, atendimento, internação, dispensação e exportações

### 29.3 Consultar a auditoria · BL-03.3
- [x] **29.3.1** Tela em Configurações → Auditoria, com filtros e exportação (registrada)
- [x] **29.3.2** "Histórico de acesso" no detalhe do paciente (Administrador e Gestão)

### 29.4 Atender pedido do titular · BL-03.4
- [x] **29.4.1** Relatório "acessos ao cadastro" e "cópia dos dados" do paciente, em PDF — *página pronta para imprimir ou "Salvar como PDF" no navegador (sem biblioteca de PDF no servidor)*

### 29.5 Proteger a trilha · BL-03.5
- [x] **29.5.1** Cadeia de hash por dia e conferência mensal de integridade · ✔ alterar um registro direto no banco é detectado

### 29.T Testes
- [x] **29.T.1** Cada gravação e leitura sensível tem teste que confere o registro
- [x] **29.T.2** Consulta por paciente em < 1 s com 1 milhão de registros

### 29.F Fechamento
- [ ] **29.F.1** `docs/PR_FASE_29.md`; painel; backlog (BL-03 ✅); 👤 PR mesclado — *`docs/PR_FASE_29.md`; 👤 falta o merge*

## Fase 30 — BL-04 Criptografia, backup e guarda dos dados

**Objetivo:** dados protegidos em trânsito, em repouso e contra perda; liberar a produção com dados reais. **Duração:** 4 dias. **Branch:** `feat/fase-30-criptografia-backup`. **Especificação:** BL-04, D33.

### 30.0 Abertura
- [ ] **30.0.1** 👤 Criar a branch; 👤 criar a chave no Cloud KMS (D23) — *branch criada; comandos do KMS em `docs/backend/PUBLICACAO.md` (seção 3b); 👤 rodar no Google Cloud*

### 30.1 Criptografar em trânsito · BL-04.1
- [x] **30.1.1** HTTPS obrigatório com HSTS e cabeçalhos de segurança (CSP, `X-Content-Type-Options`, `Referrer-Policy`); TLS com o banco

### 30.2 Criptografar campos sensíveis · BL-04.2
- [x] **30.2.1** ⭐ Criptografia de campo para CPF, CNS, documentos, telefone e e-mail; hash com sal para busca e unicidade
- [x] **30.2.2** Migração dos dados de homologação e demonstração; busca por CPF continua funcionando

### 30.3 Fazer backup · BL-04.3
- [ ] **30.3.1** 👤 PITR de 7 dias no Cloud SQL e cópia diária em bucket de outro projeto (São Paulo, bloqueio de retenção) por 35 dias; alerta de falha (D33) — *código pronto: rotina `copia` da API (exporta com a data no nome e alerta se a de ontem falhou); 👤 criar o bucket, o projeto e as permissões (`docs/OPERACAO.md`, seção 1)*

### 30.4 Testar a restauração · BL-04.4
- [x] **30.4.1** ⭐ Roteiro de restauração em `docs/OPERACAO.md`; restaurar em ambiente isolado; conferir contagens e invariantes; cronometrar · ✔ < 4 h

### 30.5 Guardar e descartar · BL-04.5
- [ ] **30.5.1** 👤 Política de guarda aprovada pelo jurídico, em `docs/POLITICA_DADOS.md` — *minuta pronta; a retenção A15 deixou de rodar na produção (apagaria o prontuário)*

### 30.6 Plano de incidente · BL-04.6
- [ ] **30.6.1** 👤 Plano de resposta a incidente aprovado (conter, avaliar, comunicar à ANPD e aos titulares, registrar) — *minuta pronta em `docs/PLANO_INCIDENTE.md` (prazos da Resolução CD/ANPD nº 15/2024)*

### 30.F Fechamento
- [ ] **30.F.1** Varredura de TLS e cabeçalhos sem achado; `docs/PR_FASE_30.md`; painel; backlog (BL-04 ✅); 👤 PR mesclado — *cabeçalhos conferidos nos testes (API e app com o CSP da Vercel); 👤 varredura `testssl.sh` nos endereços publicados (`docs/OPERACAO.md`, seção 4) e merge*

## Encerramento 1 — Versão 2.0.0

- [ ] **E1.1** Checklist de aceite da Onda 1 marcado · 🔗 [Checklist](PLANO_MELHORIAS_MEDICORE.md#-checklist-final-de-aceite-por-onda) — *04/12: marcado com a situação real: 4 de 9 itens ✅; os outros 5 dependem de você (Deployment Checks, Sentry, restauração no Cloud SQL, jurídico, liberação)*
- [ ] **E1.2** 👤 Criar o banco de produção (vazio) e o primeiro Administrador; **produção com dados reais liberada** — *04/12: caminho pronto: o workflow publica a produção só de uma tag `v*`, com aprovação e sem semear; passo a passo e **lista de liberação** em `docs/backend/PUBLICACAO.md`, seção 9*
- [x] **E1.3** Versão `2.0.0`; README (ambiente real × demonstração, login, LGPD); notas da versão — *04/12: `release/2.0.0`; README com "Ambientes, login e LGPD"; `docs/RELEASE_2.0.0.md`*
- [ ] **E1.4** 👤 Tag `v2.0.0`; teste da URL de produção e da demonstração — *comandos em `docs/RELEASE_2.0.0.md`; a tag vai no merge do `release/2.0.0`; 12/12: tag movida para `4882936` ✅; falta o teste das URLs*
- [x] **E1.5** Diário: números finais da onda contra a linha de base; lições — *04/12: coluna 2.0.0 da linha de base e "Lições da Onda 1"*
- [ ] **E1.6** 👤 Aprovar as decisões da Onda 2 (D36–D44) — *04/12: D36 e D37 seguidas como recomendadas na abertura das Fases 31 e 32; D38–D44 pendentes*

---
## Onda 2 — Próximo (Fases 31–40, versões 2.1–2.3)

> **Versões:** 2.1.0 depois da Fase 33 (agenda, documentos, alergias) · 2.2.0 depois da Fase 36 (estrutura, CID-10, relatórios) · 2.3.0 no Encerramento 2 (notificações, configurações, perfil, data).
> **Em todas as fases:** permissões conferidas pelo perfil (Fase 28) e gravações auditadas (Fase 29). Cada fase inclui as tarefas de teste de permissão e de auditoria na etapa `.T`.

## Fase 31 — BL-10 Agenda por dia da semana e bloqueios

**Objetivo:** horários diferentes por dia e bloqueios (férias, congresso, feriado) sem cancelar nada sozinho. **Duração:** 6 dias. **Branch:** `feat/fase-31-agenda-bloqueios`. **Especificação:** BL-10, D36, A19, R-AG1, R-AG2.

### 31.0 Abertura
- [x] **31.0.1** 👤 Criar a branch; conferir a D36 aprovada — *04/12: branch criada; D36 seguida como recomendada (o pedido de executar a fase); o 1º commit corrige a CI da `main` (ensaio de restauração sem o `pg_dump` 16 no runner)*
- [x] **31.0.2** Migração: `horarios_medico` (dia da semana, início, fim, intervalo) e `bloqueios_agenda` (médico ou todos, início, fim, motivo, autor); converter a agenda única de hoje em 7 dias iguais · ✔ horários livres iguais antes e depois da migração — *desvio: os horários ficam no próprio cadastro do médico (`disponibilidade.semana`, 7 dias × até 3 janelas), não numa tabela; migração `0007` (banco) e v3 (navegador), conferidas contra a função do domínio nos 8 médicos de exemplo; tabela `bloqueios_agenda` com auditoria*

### 31.1 Definir os horários por dia · BL-10.1
- [x] **31.1.1** Domínio: horários livres (A1/A2) passam a ler o dia da semana; **A19** une horário do dia − bloqueios − consultas · 🔗 A19
- [x] **31.1.2** Rota e esquema dos horários; alterar um horário não mexe em consultas existentes (R-AG1); avisa quantas ficaram fora do novo horário — *a mesma rota do médico (P7) e o mesmo aviso (A3)*
- [x] **31.1.3** Tela: grade de 7 dias no formulário do médico, com "copiar para os dias úteis"

### 31.2 Registrar um bloqueio · BL-10.2
- [x] **31.2.1** ⭐ Rota de bloqueio com validação (fim depois do início, E-01); lista as consultas atingidas **sem cancelar** (R-AG2)
- [x] **31.2.2** Diálogo "Bloquear agenda" com médico (ou todos), período e motivo; resumo "12 consultas atingidas" — *no detalhe do médico e em Consultas → Bloqueios (o "hospital todo" é o feriado; Configurações → Feriados fica para a 38.4.1)*

### 31.3 Reagendar as consultas atingidas · BL-10.3
- [x] **31.3.1** Lista "Consultas a reagendar" com filtro por bloqueio; ação de reagendar (P10) ou cancelar com motivo (P11) uma a uma — *aviso "N consultas em período bloqueado" na agenda; o aviso no Painel fica para as notificações (BL-44.1)*
- [x] **31.3.2** Selo "Em bloqueio" nas consultas atingidas até serem resolvidas

### 31.4 Desfazer um bloqueio · BL-10.4
- [x] **31.4.1** Excluir ou encurtar o bloqueio; as consultas atingidas que ainda não foram mexidas voltam ao normal — *"atingida" é calculado, não gravado: voltam sem nenhum passo a mais*

### 31.T Testes
- [x] **31.T.1** A19 com 100% de ramos (dia sem expediente, bloqueio parcial, bloqueio de todos, virada de dia)
- [x] **31.T.2** e2e: bloquear férias → ver as atingidas → reagendar uma → desfazer o bloqueio — *`e2e/cenario11-bloqueios.spec.ts`, nos dois modos*
- [x] **31.T.3** Permissões (Recepção, Gestão) e auditoria das rotas novas — *`medicos.editar` (Administrador, Recepção, Gestão); a matriz e o gatilho da auditoria cobrem as rotas e a tabela novas sozinhos; teste da trilha do bloqueio*

### 31.F Fechamento
- [ ] **31.F.1** Telas em 375/768/1280, teclado e axe; sessão de uso; `docs/PR_FASE_31.md`; painel; backlog (BL-10 ✅); 👤 PR mesclado — *capturas nas 3 larguras e 2 temas conferidas; axe em `/consultas/bloqueios`; `docs/PR_FASE_31.md`; 👤 sessão de uso e merge*

## Fase 32 — BL-13 Pacientes sem CPF

**Objetivo:** atender quem não tem CPF (estrangeiro, recém-nascido, não identificado) sem duplicar cadastros. **Duração:** 5 dias. **Branch:** `feat/fase-32-documentos`. **Especificação:** BL-13, D37, A20, R-ID1, R-ID2.

### 32.0 Abertura
- [x] **32.0.1** 👤 Criar a branch; conferir a D37 — *04/12: branch criada; D37 seguida como recomendada (o pedido de executar a fase); o 1º commit corrige a CI da `main` de novo (runner 26.04 sem o `postgresql-client-16`: job da API em `ubuntu-24.04`) e o cenário 11 no modo API*
- [x] **32.0.2** Migração: `documentos_paciente` (tipo: CPF, CNS, passaporte, RNE, certidão; número cifrado + hash); CPF deixa de ser obrigatório; restrição única por (tipo, hash) — *desvio: um documento principal (D37), sem a tabela `documentos_paciente`: `cpf` fica opcional na própria coluna e os outros tipos vão em `documento` (número cifrado, índice cego "tipo:número" único), com `sem_documento`, `mae_id`, `unido_a` e a restrição de uma identificação só (migração `0008`); sem a certidão como tipo (o RN entra "sem documento")*

### 32.1 Cadastrar com outro documento · BL-13.1
- [x] **32.1.1** Esquema: pelo menos um documento, ou o motivo "sem documento"; validação do CNS (dígito) e formato do passaporte (E-01)
- [x] **32.1.2** Formulário P2: seção "Documentos" com tipo e número, vários por paciente; busca da lista acha por qualquer documento — *desvio: um documento principal, como a especificação (BL-13.1), e não vários; a busca acha pelo CNS, passaporte ou RNE inteiros; o esquema dá o mesmo resultado ao validar de novo (achado)*

### 32.2 Cadastrar recém-nascido · BL-13.2
- [x] **32.2.1** "Recém-nascido de {mãe}" com vínculo à mãe e data de nascimento; nome definitivo editável depois — *no menu do detalhe de qualquer paciente ativa (não só internada); responsável, telefone, convênio e endereço vêm da mãe; gêmeos ganham número*

### 32.3 Identificar depois · BL-13.3
- [x] **32.3.1** Cadastro "Não identificado" (sexo aparente, idade estimada, sinais); selo na lista; ação "Identificar" que completa os dados (R-ID1) — *"Cadastrar como não identificado" no diálogo de identificação da emergência (cria e liga numa transação); sem consentimento até ser identificado; documento já usado oferece "Unir com o cadastro existente"*

### 32.4 Unir cadastros duplicados · BL-13.4
- [x] **32.4.1** ⭐ **A20** sugere duplicados (documento igual, ou nome + nascimento parecidos) · 🔗 A20
- [x] **32.4.2** ⭐ União numa transação: move consultas, internações, atendimentos e dispensações para o cadastro que fica; o outro vira "unido a" (R-ID2); conflito com internação ativa nos dois (E-14) — *regra única no domínio (`executarUniao`); também move pedidos de leito e recém-nascidos; conflitos: internação, atendimento e pedido de leito abertos nos dois e consultas no mesmo horário; permissão `pacientes.unir` (Administrador, Recepção)*
- [x] **32.4.3** Tela de comparação lado a lado, escolha campo a campo, confirmação com o resumo do que será movido

### 32.T Testes
- [x] **32.T.1** A20 com casos de nomes com e sem acento, gêmeos, mesma mãe
- [x] **32.T.2** União: invariantes verdes depois de unir; contagens somadas
- [x] **32.T.3** e2e: não identificado na emergência → identificar → unir com o cadastro antigo; permissões e auditoria — *`e2e/cenario12-nao-identificado.spec.ts`, nos dois modos; matriz de permissões e ocultação do documento para a Enfermagem*

### 32.F Fechamento
- [ ] **32.F.1** Telas, teclado, axe; sessão de uso; `docs/PR_FASE_32.md`; painel; backlog (BL-13 ✅); 👤 PR mesclado — *capturas em 375 e 1280, claro e escuro, conferidas; axe em `/pacientes/:id/unir`; `docs/PR_FASE_32.md`; 👤 sessão de uso e merge*

## Fase 33 — BL-18 Alergias estruturadas

**Objetivo:** alergias como lista codificada, com o alerta da dispensação por código e não por texto. **Duração:** 6 dias. **Branch:** `feat/fase-33-alergias`. **Especificação:** BL-18, D38, A18, R-AL1–R-AL3.

### 33.0 Abertura
- [x] **33.0.1** 👤 Criar a branch; conferir a D38 (lista de substâncias e classes); 👤 farmácia valida a lista inicial — *branch criada; D38 aprovada como recomendada; catálogo estático em `config/substancias.ts`; 👤 a farmácia ainda valida a lista*
- [x] **33.0.2** Migração: `substancias` (com classe), `alergias_paciente` (substância, reação, gravidade, situação, autor, data); o campo de texto atual fica como "texto antigo" — *desvio: migração `0009` com três colunas JSONB no paciente (lista, "sem alergias", revisão), sem tabelas; o texto antigo fica em `alergias`*

### 33.1 Registrar alergia · BL-18.1
- [x] **33.1.1** Rota e esquema (R-AL1: sem repetir a mesma substância ativa); busca de substância com autocompletar — *`POST /pacientes/:id/alergias`; erro `alergia_repetida` no campo; busca por nome e sinônimo, com a opção "não codificada"*
- [x] **33.1.2** Seção "Alergias" no cadastro e no detalhe do paciente, na triagem e na internação — *cartão "Alergias do paciente" no detalhe; "Registrar alergia" na triagem e na internação; o formulário do paciente não edita mais as alergias (nota para o cartão)*

### 33.2 Registrar "sem alergias conhecidas" · BL-18.2
- [x] **33.2.1** Marcação explícita, com data e autor; some quando uma alergia é registrada (R-AL2); "não informado" ≠ "sem alergias" — *`situacaoAlergias` em todas as telas (triagem, atendimento, consulta, escolha do paciente, dispensação)*

### 33.3 Inativar alergia · BL-18.3
- [x] **33.3.1** Inativar com motivo ("descartada após teste"); a alergia fica no histórico, nunca é apagada — *permissão nova `alergias.inativar` (Enfermagem, Médico)*

### 33.4 Revisar o texto antigo · BL-18.4
- [x] **33.4.1** Lista "Alergias a revisar" com sugestões tiradas do texto (A10 adaptado); quem revisa confirma cada sugestão (R-AL3) — *`/pacientes/alergias-a-revisar` (leitura sensível); diálogo com uma linha por parte do texto; permissão `alergias.revisar`*
- [x] **33.4.2** Selo "Alergia não revisada" no paciente até a revisão

### 33.5 Alerta na dispensação · BL-18.5
- [x] **33.5.1** ⭐ **A18**: confere princípio ativo e classe do medicamento contra as alergias ativas; R-F15 passa a usar o código; texto antigo não revisado mantém o alerta atual · 🔗 A18 — *`alertaAlergia` no domínio, a mais grave vence*
- [x] **33.5.2** Diálogo do alerta mostra substância, reação e gravidade; justificativa obrigatória como hoje — *anafilaxia pede também o segundo profissional (nome), gravado no alerta confirmado*

### 33.T Testes
- [x] **33.T.1** ⭐ A18 com 100% de ramos (mesma substância, mesma classe, inativa, texto não revisado)
- [x] **33.T.2** e2e: registrar alergia → dispensar medicamento da mesma classe → alerta → justificar — *`e2e/cenario13-alergias.spec.ts`, nos dois modos (revisar o texto antigo → amoxicilina × Penicilinas com anafilaxia → segundo profissional)*
- [x] **33.T.3** Permissões e auditoria (leitura de alergias é sensível, Fase 29) — *matriz automática; a lista a revisar em `LEITURAS_SENSIVEIS`*

### 33.F Fechamento
- [ ] **33.F.1** Telas, teclado, axe; `docs/PR_FASE_33.md`; painel; backlog (BL-18 ✅); 👤 PR mesclado; **versão 2.1.0** (👤 tag) — *capturas em 375 e 1280, claro e escuro, conferidas; axe em `/pacientes/alergias-a-revisar`; `docs/PR_FASE_33.md`; 👤 farmácia valida o catálogo, merge e tag v2.1.0; 11/12: mesclada com a Fase 34 (PR #19); a tag vai no último commit da Fase 33 (`7b93b7f`), comandos em `docs/RELEASE_2.3.0.md`*

## Fase 34 — BL-30 Estrutura hospitalar editável

**Objetivo:** setores, quartos e leitos cadastrados pela gestão, sem código. **Duração:** 5 dias. **Branch:** `feat/fase-34-estrutura`. **Especificação:** BL-30, D39, R-ES1, R-ES2.

### 34.0 Abertura
- [x] **34.0.1** 👤 Criar a branch; conferir a D39 — *05/12: branch sobre a `feat/fase-33-alergias` (sem PR mesclado ainda); D39 seguida como recomendada (o pedido de executar a fase)*
- [x] **34.0.2** Migração: a estrutura fixa de hoje vira dados (`setores`, `quartos`, `leitos`) com os mesmos ids · ✔ mapa e Painel iguais antes e depois — *migração `0010`: tabela `setores` com os 4 de antes (mesmos ids), chave estrangeira dos leitos, `desativacao` e a trilha; desvio: sem a tabela `quartos` (o quarto continua campo do leito); semeadura com os mesmos 72%*

### 34.1 Criar ou editar setor · BL-30.1
- [x] **34.1.1** Rota e tela (nome, tipo, sexo do setor, ordem no mapa); nome único (E-02) — *`/leitos/estrutura`; nome único sem maiúsculas e acentos, tipo, ordem e departamento; o tipo só muda sem leitos; desvio: sem o "sexo do setor" (a BL-30.1 não pede)*

### 34.2 Criar quarto e leitos · BL-30.2
- [x] **34.2.1** Quarto com N leitos de uma vez (numeração automática, editável); tipo de leito e isolamento — *até 20, códigos pelo prefixo e pelo quarto (`UCO-501A`…), editáveis; R-ES1: o código não muda depois do uso*

### 34.3 Desativar leito ou setor · BL-30.3
- [x] **34.3.1** ⭐ Só desativa o que está livre (R-ES1, E-16); desativado some do mapa e dos compatíveis, mas fica no histórico — *status `desativado`; só livre ou bloqueado (R-ES2 da especificação); setor só sem leito ativo; INV-11*
- [x] **34.3.2** Indicadores (A13) contam só leitos ativos no período (R-ES2) · ✔ ocupação do Painel bate com o relatório — *A13 e os alertas leem os setores cadastrados e só os leitos ativos; o relatório é da Fase 36*

### 34.4 Reativar · BL-30.4
- [x] **34.4.1** Reativar leito ou setor; volta ao mapa como "livre, a higienizar" — *desvio: volta como livre (BL-30.4); o leito só reativa com o setor ativo; o setor reativado não reativa os leitos*

### 34.T Testes
- [x] **34.T.1** Desativar leito ocupado é recusado; ocupação recalculada; e2e da estrutura — *`e2e/cenario14-estrutura.spec.ts`, nos dois modos (setor com 4 leitos → internar → 25% → E-16 → desativar → 33%)*
- [x] **34.T.2** Permissões (NIR, Gestão, Administrador) e auditoria — *`estrutura.editar`; matriz automática; teste da trilha de setor e leito*

### 34.F Fechamento
- [ ] **34.F.1** Telas, teclado, axe; `docs/PR_FASE_34.md`; painel; backlog (BL-30 ✅); 👤 PR mesclado — *capturas em 375 e 1280, claro e escuro, conferidas; axe em `/leitos/estrutura`; `docs/PR_FASE_34.md`; 👤 sessão de uso e merge (depois do PR da Fase 33)*

## Fase 35 — BL-23 CID-10

**Objetivo:** diagnóstico codificado na alta e no desfecho da emergência. **Duração:** 4 dias. **Branch:** `feat/fase-35-cid10`. **Especificação:** BL-23, D40, R-CID1.

### 35.0 Abertura
- [x] **35.0.1** 👤 Criar a branch; conferir a D40 (fonte oficial da tabela do DATASUS) — *07/12: branch sobre a `main` (PR #19 mesclado); D40 seguida como recomendada (o pedido de executar a fase); fonte: os CSV do DATASUS, versão 2008 (👤 confirmar ou importar a mais nova com `cid10:importar`)*

### 35.1 Carregar a tabela · BL-23.1
- [x] **35.1.1** Importador da tabela CID-10 (capítulos, grupos, categorias, subcategorias) com versão; busca por código e por texto sem acento — *22 capítulos, 275 grupos, 14.233 códigos (12.451 escolhíveis); migração `0011` (tabelas `cid10*` só leitura para o papel da aplicação), `garantirCid10` no `migrar`, CLI `cid10:importar` (o que sai da versão nova fica `vigente=false`); no navegador, tabela embutida carregada sob demanda (166 kB gzip, fora do pacote inicial); `GET /cid10?busca=` e `/cid10/versao`*

### 35.2 Informar o CID · BL-23.2
- [x] **35.2.1** Campo de CID com autocompletar na alta (L6), no óbito e no desfecho da emergência (E7/E8); obrigatório onde a D40 define (R-CID1, E-01) — *obrigatório em toda alta (L3, óbito incluído), na transferência (E5) e no pedido de leito (E6, o desfecho "internação"); opcional ao internar (vem da solicitação), ao editar, na eletiva e na alta/óbito da emergência; evasão sem CID; regras: escolhível, asterisco não é principal, sexo do DATASUS*
- [x] **35.2.2** CID principal e secundários; texto livre continua como observação — *principal + até 5 secundários, sem repetição; motivo e observação seguem como texto*

### 35.3 Mostrar o CID · BL-23.3
- [x] **35.3.1** Código e descrição no detalhe da internação, do atendimento e na linha do tempo — *"CID principal" e "CIDs secundários" nos detalhes; evento `diagnostico_alterado` (de → para) na internação; "CID …" nos eventos de pedido de leito e desfecho*

### 35.T Testes
- [x] **35.T.1** Importação idempotente; busca em < 200 ms; e2e de alta com CID; permissões e auditoria — *`e2e/cenario15-cid10.spec.ts` nos dois modos; axe com a busca aberta; papel da aplicação recusado (42501) ao gravar na tabela; a tabela não é auditada (referência); o diagnóstico entra na trilha das internações e atendimentos*

### 35.F Fechamento
- [ ] **35.F.1** `docs/PR_FASE_35.md`; painel; backlog (BL-23 ✅); 👤 PR mesclado — *capturas em 375 e 1280, claro e escuro, conferidas; `docs/PR_FASE_35.md`; 👤 merge*

## Fase 36 — BL-40 Relatórios gerenciais com exportação

**Objetivo:** relatórios por período, com os mesmos números do Painel, exportáveis. **Duração:** 7 dias. **Branch:** `feat/fase-36-relatorios`. **Especificação:** BL-40, D41, R-RL1–R-RL3.

### 36.0 Abertura
- [x] **36.0.1** 👤 Criar a branch; conferir a D41; 👤 Gestão confirma as colunas de cada relatório — *07/12: branch sobre a `feat/fase-35-cid10` (sem PR mesclado ainda; o diagnóstico depende dela); D41 seguida como recomendada (o pedido de executar a fase); 👤 a Gestão ainda confere as colunas*
- [x] **36.0.2** Estrutura comum: rota `/relatorios/:tipo` com filtros (período, setor, médico), paginação no servidor, tela `/relatorios` com o catálogo (R-RL1: mesmas funções de indicador do Painel) — *`gerarRelatorio` no domínio (a mesma no navegador e na API), forma única (resumo + tabelas); as funções de ocupação, permanência, giro e espera por cor saíram das duas cópias (web e API) para `utils/indicadores-operacionais`; desvio: sem paginação (as tabelas são agregadas, centenas de linhas no máximo)*

### 36.1 Leitos · BL-40.1
- [x] **36.1.1** Ocupação por setor e dia, permanência média, giro, altas por tipo, tempo de higienização (A13, A15) · ✔ ocupação de hoje = Painel — *censo da meia-noite por setor, com as transferências; ocupação agora = Painel (teste no domínio, no navegador, na API e no e2e); desvio: a higienização mostra as em andamento, porque o histórico não é guardado (BL-37 novo)*

### 36.2 Emergência · BL-40.2
- [x] **36.2.1** Atendimentos por cor e desfecho, tempo até o chamado por cor, acima do prazo, evasões — *por cor (com "sem classificação"), por desfecho (com "em aberto") e por dia; acima do prazo pelo chamado, pelo desfecho ou agora*

### 36.3 Farmácia · BL-40.3
- [x] **36.3.1** Consumo por medicamento, dispensações por setor, perdas e descartes, livro de controlados — *consumo = dispensado − devolvido; setor onde o paciente estava na hora; controlados com a conta do livro (M28), conferida contra o livro no teste*

### 36.4 Agenda · BL-40.4
- [x] **36.4.1** Consultas por médico e departamento, faltas, cancelamentos por motivo — *números de `calcularIndicadores` (o do detalhe do médico); motivos juntados sem acento e maiúsculas, até 15 + "outros"*

### 36.5 Diagnósticos · BL-40.5
- [x] **36.5.1** Internações e atendimentos por capítulo e categoria do CID-10 (depende da Fase 35) — *só o CID principal; os dados de exemplo encerrados ganharam CID (sem mudar o sorteio)*

### 36.6 Exportar · BL-40.6
- [x] **36.6.1** ⭐ CSV (`;`, UTF-8 com BOM), XLSX e PDF gerados no servidor, com filtros e data de geração no cabeçalho (R-RL2) — *escritos sem dependência no domínio (ZIP sem compressão para o XLSX; PDF com Helvetica WinAnsi); no modo API vêm da API, no navegador são gerados ali; proteção contra fórmula no CSV*
- [x] **36.6.2** Relatórios com dados de pacientes só para perfis com permissão; exportação entra na auditoria (R-RL3) — *nenhum relatório traz dado de paciente; `relatorios.ver` (Administrador, Gestão) e `relatorios.farmacia` (+ Farmácia); toda exportação vira `exportacao` na auditoria com o tipo, o formato e os filtros*
- [x] **36.6.3** Exportações grandes (> 10 mil linhas) geradas em segundo plano, com aviso quando estiver pronta — *desvio: não feito; as tabelas são agregadas e o período vai até 12 meses (R-RL3, E-01 acima disso); a fila com aviso depende do sino (BL-44, Fase 37)*

### 36.T Testes
- [x] **36.T.1** ⭐ Cada relatório confere com o indicador do Painel no mesmo período (teste automatizado) — *ocupação agora (total e por setor), espera por cor, taxa de faltas e o livro de controlados, pelas mesmas funções; dados feitos à mão com cada número conferido*
- [x] **36.T.2** Arquivos exportados abrem no Excel e no LibreOffice com acentos corretos; PDF legível — *XLSX lido pelo openpyxl e PDF pelo qpdf/pdftotext (acentos certos); CRC do ZIP e xref do PDF conferidos nos testes; 👤 abrir no Excel e no LibreOffice*
- [x] **36.T.3** Relatório de 1 ano em < 3 s; permissões e auditoria — *15 mil internações, 60 mil atendimentos, 80 mil consultas e 150 mil movimentações: cada um abaixo de 3 s; na API, um ano de dados de exemplo; matriz e auditoria testadas*

### 36.F Fechamento
- [ ] **36.F.1** Telas, teclado, axe; `docs/PR_FASE_36.md`; painel; backlog (BL-40 ✅); 👤 PR mesclado; **versão 2.2.0** (👤 tag) — *capturas em 375 e 1280, claro e escuro, conferidas; axe em `/relatorios`, `/relatorios/leitos` e `/relatorios/farmacia`; `docs/PR_FASE_36.md`; 👤 merge (depois do PR da Fase 35) e tags v2.1.0 e v2.2.0; 11/12: mesclada (PR #21, `e8dbc6e`); comandos das tags em `docs/RELEASE_2.3.0.md`*

## Fase 37 — BL-44 Notificações no sino

**Objetivo:** o sino do cabeçalho passa a funcionar, com avisos por perfil. **Duração:** 4 dias. **Branch:** `feat/fase-37-notificacoes`. **Especificação:** BL-44, D42.

### 37.0 Abertura
- [x] **37.0.1** 👤 Criar a branch; conferir a D42 (tipos de aviso e quem recebe) — *07/12: branch sobre a `feat/fase-36-relatorios` (PR #20 da Fase 35 mesclado; o da 36 ainda não); D42 seguida como recomendada (o pedido de executar a fase); quem recebe: emergência → Enfermagem e Médico; leitos → NIR e Gestão; pedidos de leito → NIR; estoque → Farmácia; agenda → Recepção*
- [x] **37.0.2** Migração: `notificacoes` (tipo, destinatário ou perfil, link, lida em, criada em) com guarda de 90 dias — *desvio (a D42 prevalece: notificações derivadas): sem a tabela `notificacoes`; a migração `0012` cria só `notificacoes_lidas` (usuário, chave, lida em; guarda de 90 dias pela rotina `notificacoes`) e `notificacoes_preferencias`*

### 37.1 Gerar notificações · BL-44.1
- [x] **37.1.1** Geração no servidor pelos mesmos eventos dos alertas do Painel (A12): estoque baixo, lote vencido, espera acima do prazo, pedido de leito, consulta atingida por bloqueio — *`gerarNotificacoes` no domínio, nos dois modos; os alertas A12 saíram das cópias da web e da API para `utils/alertas-operacionais` (a mesma função do Painel); a API lê só as coleções dos grupos do perfil*
- [x] **37.1.2** Sem duplicar o mesmo aviso aberto; sem dados clínicos no texto (só o link) — *chave estável por situação (`alerta-…`, `pedido-…`, `estoque-…-baixo`, `vencido-…`, `bloqueio-…`); sem nome de paciente, queixa ou sinal ("Sinais vitais de atenção" sem dizer quais), conferido nos testes do domínio e da API*

### 37.2 Ver e abrir · BL-44.2
- [x] **37.2.1** Painel do sino (menu acessível), contador de não lidas, clique leva ao registro; atualização a cada 30 s (tempo real na Fase 42) — *botão "Notificações, N não lidas" com o número à vista, painel com as 10 mais recentes (não lidas primeiro; Esc e clique fora fecham, o foco volta), "Ver todas" → `/notificacoes`; novas de alta prioridade anunciadas uma vez (aria-live); o sino agora aparece também no celular; carregado depois da primeira pintura*

### 37.3 Marcar como lida · BL-44.3
- [x] **37.3.1** Lida ao abrir; "Marcar todas como lidas" — *a leitura de uma situação que já se resolveu sai (se ela voltar, volta não lida)*

### 37.4 Preferências · BL-44.4
- [x] **37.4.1** Tipos de aviso ligados e desligados por usuário (alguns obrigatórios pela D42) — *por grupo, na página `/notificacoes` (o "Meu perfil" é da Fase 39); as de alta prioridade (vermelho, sinais, prazo de laranja, sem triagem, estoque zerado, pedido vermelho) chegam sempre*

### 37.T Testes
- [x] **37.T.1** Cada evento gera o aviso só para os perfis certos; e2e do sino; axe do menu — *domínio (cada fonte, perfis, chaves, sem dado clínico), API (cada perfil vê só os seus grupos, por usuário, preferências, guarda), navegador (sino e página) e `e2e/cenario17-notificacoes.spec.ts` nos dois modos; axe com o painel aberto e em `/notificacoes`*

### 37.F Fechamento
- [ ] **37.F.1** `docs/PR_FASE_37.md`; painel; backlog (BL-44 ✅); 👤 PR mesclado — *capturas em 375 e 1280, claro e escuro, conferidas; `docs/PR_FASE_37.md`; 👤 merge (depois do PR da Fase 36)*

## Fase 38 — BL-50 Tela de Configurações

**Objetivo:** parâmetros do sistema editáveis, com histórico; `/configuracoes` deixa de estar "em construção". **Duração:** 6 dias. **Branch:** `feat/fase-38-configuracoes`. **Especificação:** BL-50, R-CF1, R-CF2.

### 38.0 Abertura
- [x] **38.0.1** 👤 Criar a branch; inventário dos parâmetros fixos no código (prazos da classificação, janelas de correção, estoque mínimo padrão, retenção, duração de consulta…) — *08/12: branch sobre a `main` (PR #22 da Fase 37 mesclado); D43 seguida como recomendada (o pedido de executar a fase); 18 parâmetros em 4 grupos (agenda 2, emergência 8, leitos 5, farmácia 3), padrões de `limites.ts`; desvios: retenção fora (a rotina A15 está desligada em produção), sem grupo "Segurança" (as regras de senha e sessão são do BL-51/Fase 39) e sem "duração" (é de cada médico, no cadastro) → BL-38*
- [x] **38.0.2** Migração: `parametros` (chave, valor, tipo, faixa válida) e `parametros_historico` — *migração `0013`: `parametros` só com os mudados (coluna `id` = chave, para a trilha da auditoria; tipo e faixa ficam no domínio, `config/parametros.ts`) e `parametros_historico` (de, para, quando, quem)*

### 38.1 Ver parâmetros · BL-50.1
- [x] **38.1.1** Tela por grupos (Agenda, Leitos, Emergência, Farmácia, Segurança); Gestão só lê — *aba Parâmetros com um cartão por grupo, faixa e padrão em cada campo, marca "Alterado"; Gestão vê só leitura (campos `readonly`, sem botões)*

### 38.2 Alterar parâmetro · BL-50.2
- [x] **38.2.1** ⭐ Validação da faixa (R-CF1); o código lê os parâmetros do banco com cache curto; a mudança vale a partir de agora, sem recalcular o passado (R-CF2) — *inteiro, faixa e ordem dos tempos-alvo (vermelho ≤ laranja ≤ … ≤ azul), na tela e no servidor (422); confirmação com o efeito de cada mudança; 412 se outra pessoa mudou antes; cache de 30 s na API (quem grava recarrega na hora; sem banco, ficam os últimos valores); as regras leem `parametro()` na hora: o prazo de uma triagem fica gravado e não é recalculado*

### 38.3 Ver o histórico · BL-50.3
- [x] **38.3.1** Quem mudou, de quê para quê e quando, por parâmetro — *aba Histórico com filtro por parâmetro (Administrador e Gestão); a gravação também entra na auditoria (gatilho na tabela `parametros`)*

### 38.4 Usuários, estrutura e feriados · BL-50.4
- [x] **38.4.1** Reunir em Configurações as telas de usuários (28.5), auditoria (29.3) e estrutura (Fase 34); cadastro de feriados (usado pelos bloqueios da Fase 31) — *abas Parâmetros, Histórico, Feriados (bloqueios do hospital todo, com o diálogo da Fase 31 e motivo "Feriado"), Usuários e Auditoria, mais o atalho para `/leitos/estrutura`; cada aba só para quem pode; sem nenhuma, aviso no lugar do "em construção"*

### 38.T Testes
- [x] **38.T.1** Mudar um prazo da classificação muda o "acima do prazo" na fila; valor fora da faixa recusado; permissões e auditoria — *domínio (registro, faixa, ordem, mensagens), API (permissões, 422, 412, auditoria, triagem seguinte com 15 min e a anterior com 10, cache), navegador (tela, conflito, feriados, serviços dos dois modos) e `e2e/cenario18-configuracoes.spec.ts` nos dois modos (Gestão só lê, no modo API); axe nas três abas novas*

### 38.F Fechamento
- [ ] **38.F.1** Telas, teclado, axe; `docs/PR_FASE_38.md`; painel; backlog (BL-50 ✅); 👤 PR mesclado — *capturas em 375 e 1280, claro e escuro, conferidas (os campos numéricos ganharam largura fixa); `docs/PR_FASE_38.md`; 👤 merge*

## Fase 39 — BL-51 Meu perfil

**Objetivo:** `/perfil` funcionando para cada usuário. **Duração:** 2 dias. **Branch:** `feat/fase-39-perfil`. **Especificação:** BL-51, R-AU1.

### 39.0 Abertura
- [x] **39.0.1** 👤 Criar a branch — *11/12: branch sobre a `main` (PR #23 da Fase 38 mesclado); a fase não tem decisão própria (D29 e D30 já valem); migração `0014`: nome de exibição, telefone (cifrado), versão da foto e preferências no usuário, dispositivo na sessão, `usuarios_fotos` (fora da trilha) e `mfa_pendentes`*

### 39.1 Ver e editar dados · BL-51.1
- [x] **39.1.1** Nome de exibição, telefone, foto (opcional); e-mail só pelo Administrador — *nome do cadastro e e-mail só leitura; o nome de exibição vai para o cabeçalho e o Painel; foto de até 1 MB recortada em 256 px no navegador, tipo conferido pelos bytes na API, servida por `GET /perfil/foto?v=`; a trilha registra a troca (`foto_em`) sem a imagem*

### 39.2 Trocar a senha · BL-51.2
- [x] **39.2.1** Senha atual + nova, com as regras de 28.2.1 (R-AU1); encerra as outras sessões — *a senha atual errada conta no bloqueio do e-mail (R-AU3); a nova não pode ser igual; esta sessão continua*

### 39.3 MFA e sessões · BL-51.3
- [x] **39.3.1** Ativar ou trocar o MFA, gerar novos códigos de recuperação; lista de sessões ativas com "encerrar" — *cada ação pede a senha; o segredo novo fica pendente (10 min) e só vale com o primeiro código, o antigo continua até lá; desligar só se o perfil não exigir (R-AU2); quem ligou o MFA por conta própria passa pelo código ao entrar; sessões com o dispositivo ("Chrome no Windows"), entrada e último uso; encerrar uma ou "as outras" (a atual sai por "Sair")*

### 39.4 Preferências · BL-51.4
- [x] **39.4.1** Tema, página inicial, densidade das tabelas, avisos (37.4) e idioma (preparado para a Fase 64) — *com login, na conta (valem em outro navegador; o botão de tema do cabeçalho continua valendo até a conta mudar); sem login, neste navegador; página inicial na primeira abertura do Painel em cada aba; densidade compacta nas tabelas; idioma só português; os avisos (componente da Fase 37) também em "Meu perfil"*

### 39.F Fechamento
- [x] **39.F.1** Testes e axe; `docs/PR_FASE_39.md`; painel; backlog (BL-51 ✅); 👤 PR mesclado — *domínio, API, telas e `e2e/cenario19-perfil.spec.ts` nos dois modos; axe em `/perfil`; capturas em 375 e 1280, claro e escuro, conferidas; `docs/PR_FASE_39.md`; PR #24 mesclado em 11/12, com o `verificacoes` vermelho (o axe do cenário 19 na CI; corrigido no Encerramento 2)*

## Fase 40 — BL-17 Campo de data próprio

**Objetivo:** nenhum campo de data nativo; o mesmo comportamento em todos os navegadores. **Duração:** 2 dias. **Branch:** `feat/fase-40-campo-data`. **Especificação:** BL-17.

### 40.0 Abertura
- [x] **40.0.1** 👤 Criar a branch; listar todos os `type="date"` e `datetime-local` do app — *11/12: branch sobre a `feat/fase-39-perfil` (o PR da Fase 39 ainda não foi mesclado); D44 seguida como recomendada (o pedido de executar a fase); 19 arquivos: 19 campos de data, 4 de data e hora e 5 de hora (os `type="time"` entraram também: mostram AM/PM em navegador em inglês)*

### 40.1 Componente `CampoData` · BL-17.1
- [x] **40.1.1** Máscara `dd/mm/aaaa`, validação (data existe, faixa mínima e máxima), botão que abre o calendário em diálogo com teclado (setas, PageUp/PageDown, Home/End, Esc) — *`EntradaData`: só números (as barras entram sozinhas), o formato interno colado também vale, o valor continua `AAAA-MM-DD`; calendário no padrão WAI-ARIA (domingo primeiro, Shift+PageUp/Down muda o ano, "Hoje", dias fora da faixa riscados e sem foco); em posição fixa junto do campo, com Esc e Tab só dele (dentro de um diálogo, não fecha o diálogo)*
- [x] **40.1.2** Carregado sob demanda; testes do componente e axe — *o calendário é um pedaço à parte, carregado ao abrir; os campos ficam nos pacotes dos formulários; axe com o calendário aberto no `cenario20`*

### 40.2 `CampoDataHora` · BL-17.2
- [x] **40.2.1** Mesmo componente com hora `HH:mm` (24 h) — *`EntradaDataHora` (`dd/mm/aaaa hh:mm`, valor `AAAA-MM-DDTHH:mm` como o `datetime-local`; o calendário troca o dia e mantém a hora) e `EntradaHora` (`hh:mm`)*

### 40.3 Trocar nos formulários · BL-17.3
- [x] **40.3.1** Substituir em todos os formulários da lista de 40.0.1 · ✔ busca no código por `type="date"` sem resultados — *nos formulários com react-hook-form, `ControleData`/`ControleHora`/`ControleDataHora` (o texto incompleto vai para a validação); nos filtros, o valor só muda com a data completa; a busca por `type="date"`, `"datetime-local"` e `"time"` não acha nenhum campo*

### 40.F Fechamento
- [ ] **40.F.1** e2e nos formulários com data verdes; teste no Safari e Firefox (👤 ou BrowserStack); `docs/PR_FASE_40.md`; painel; backlog (BL-17 ✅); 👤 PR mesclado — *e2e completos nos dois modos; `cenario20` com o navegador em inglês; capturas em 375 e 1280, claro e escuro (formulário e diálogo), conferidas; `docs/PR_FASE_40.md`; PR #25 mesclado em 11/12, com o `verificacoes` vermelho (corrigido no Encerramento 2); 👤 Safari e Firefox*

## Encerramento 2 — Versão 2.3.0

- [x] **E2.1** Checklist de aceite da Onda 2 marcado · 🔗 [Checklist](PLANO_MELHORIAS_MEDICORE.md#-checklist-final-de-aceite-por-onda) — *11/12: 7 de 8 ✅; o das alergias depende da farmácia (catálogo) e da revisão do texto antigo com os dados reais*
- [x] **E2.2** Versão `2.3.0`; README; notas da versão (2.1, 2.2 e 2.3) — *11/12: `release/2.3.0`; versão nos 4 pacotes e no OpenAPI; README (funções, rotas "Gestão e conta", números, andamento); `docs/RELEASE_2.3.0.md`. 1º commit: a `main` vermelha desde a Fase 38 (axe no meio da transição de cor; Estrutura lenta com a cobertura)*
- [ ] **E2.3** 👤 Tag `v2.3.0`; teste da URL — *comandos das tags `v2.1.0`, `v2.2.0` e `v2.3.0` (e da `v2.0.0` a mover) em `docs/RELEASE_2.3.0.md`; 12/12: `v2.1.0` e `v2.2.0` certas; a `v2.3.0` foi criada em `7f950d0` (o merge da Fase 40, com a versão 2.0.0 e a `main` vermelha) porque a `release/2.3.0` não foi enviada — mover para o merge dela (`docs/REVISAO_PR.md`)*
- [x] **E2.4** Diário: números da onda; lições — *11/12: coluna 2.3.0 da linha de base e "Lições da Onda 2"; p95 não medido de novo (o script do k6 é anterior ao login: BL-62)*
- [ ] **E2.5** 👤 Aprovar as decisões da Onda 3 (D45–D57) e indicar os validadores clínicos da Fase 48 — *D45–D57 seguem propostas; a Fase 48 (prescrição) não começa como "aprovada como recomendada": precisa dos validadores indicados. 15/12: validadores indicados (os papéis do plantão) e D51 decidida por você; falta a sessão de validação (48.V.1)*

---
## Onda 3 — Depois (Fases 41–56, versões 2.4–2.9)

> **Versões sugeridas:** 2.4.0 (Fases 41–44) · 2.5.0 (45–46) · 2.6.0 (47–48) · 2.7.0 (49–51) · 2.8.0 (52–54) · 2.9.0 (55–56).
> **A Fase 41 pode ser antecipada** para logo depois da Fase 22 (só configuração no GitHub).

## Fase 41 — BL-61 Revisão por pull request

**Objetivo:** a `main` protegida. **Duração:** 0,5 dia. **Branch:** `feat/fase-41-revisao-pr`. **Especificação:** BL-61.

### 41.1 Proteger a `main` · BL-61.1
- [ ] **41.1.1** 👤 Regra da `main`: PR obrigatório, 1 aprovação, check "verificacoes" verde, branch atualizada; sem push direto e sem force-push · ✔ push direto recusado — *12/12: branch sobre a `release/2.3.0` (ainda não enviada; ela conserta a `main` vermelha); a fase não tem decisão própria. Regra pronta em `.github/rulesets/main.json` (ruleset da branch padrão: PR, `verificacoes` do GitHub Actions com a branch atualizada, conversas resolvidas, sem force-push, sem exclusão, só merge commit, **sem exceções**); teste `scripts/revisao-pr.test.ts` liga a regra ao job agregado do workflow. Desvio: **0 aprovações** enquanto houver uma pessoa (o GitHub não deixa o autor aprovar o próprio PR; 1 aprovação exigiria exceção, que também deixaria passar o vermelho). A `main` não tinha nenhuma regra (`rulesets` vazio); daqui o GitHub recusa mudar a configuração (403). 👤 aplicar (tela ou `gh api`) e conferir o push recusado: `docs/REVISAO_PR.md`*

### 41.2 Modelo de PR · BL-61.2
- [x] **41.2.1** `.github/pull_request_template.md` com a checklist da Definição de pronto e o link do `docs/PR_FASE_N.md` — *resumo, fase e item, dependência, Definição de pronto em três grupos (sempre, com tela, com API ou banco), desvios e 👤*

### 41.3 Prévia por PR · BL-61.3
- [ ] **41.3.1** Conferir que a prévia de cada PR usa o banco de homologação (27.2.1) e aparece no PR — *12/12, pela Vercel: aparece ✅ (prévias prontas das branches das Fases 36 a 40); usa a homologação ❌: o projeto `medicore` não tem nenhuma variável de ambiente, então as prévias rodam no modo navegador. 👤 depois de publicar a API (27.2.1): `VITE_API_URL=/` e `API_ORIGEM` da homologação no ambiente Preview*

### 41.F Fechamento
- [ ] **41.F.1** Painel; backlog (BL-61 ✅) — *`docs/PR_FASE_41.md`; painel e backlog atualizados; BL-61 fica 🟨 até a regra ser aplicada (👤)*

## Fase 42 — BL-06 Tempo real entre usuários

**Objetivo:** o que um usuário grava aparece para os outros em menos de 3 s. **Duração:** 5 dias. **Branch:** `feat/fase-42-tempo-real`. **Especificação:** BL-06, D45, R-TR1.

### 42.0 Abertura
- [x] **42.0.1** 👤 Criar a branch; conferir a D45 (SSE); conferir que o provedor permite conexões longas — *12/12: branch sobre a `main` (PR #26 da Fase 41, com a 2.3.0, mesclado); D45 seguida como recomendada (o pedido de executar a fase). Cloud Run aceita SSE, mas corta em 300 s e conta cada conexão na concorrência (padrão 80): workflow com `--timeout 300` e `--concurrency 400`; a Vercel repassa em fluxo e também tem 300 s → a API renova cada conexão aos 240 s (`PUBLICACAO.md`, 7b)*

### 42.1 Canal de eventos · BL-06.1
- [x] **42.1.1** ⭐ Rota SSE `/api/v1/eventos` autenticada; evento depois do commit de cada gravação (`colecao`, `id`, `versao`), **sem dados clínicos** (R-TR1) — *gatilho `medicore_avisar` nas 15 tabelas (migração `0015`, `pg_notify` só sai no commit; `TRUNCATE` avisa a tabela); janela de 100 ms que junta avisos (acima de 20 linhas, um evento da coleção); ping a cada 20 s; sessão conferida a cada 60 s sem renovar (`sessao` ao terminar); `renovar` aos 240 s; 503 acima de 1.000 conexões*
- [x] **42.1.2** Entrega entre instâncias da API via `LISTEN/NOTIFY` do PostgreSQL; cada usuário só recebe eventos de coleções que pode ler — *uma conexão `LISTEN` por instância, com reconexão crescente e `recarregar` a todos; teste com duas instâncias no mesmo banco; filtro pela ação de leitura de cada coleção (`contrato/eventos.ts`; hoje todas `ver`)*

### 42.2 Recarregar as telas · BL-06.2
- [x] **42.2.1** `useColecao` recarrega ao receber o evento da sua coleção; a consulta a cada 30 s (D26) fica só como reserva — *o repositório do modo API liga o canal (`services/api/tempo-real.ts`) com a primeira tela e repassa a coleção do evento; a consulta de 30 s só sem o canal conectado; no modo navegador nada muda (as abas já se avisam)*

### 42.3 Alertas imediatos · BL-06.3
- [x] **42.3.1** Sino (Fase 37) e alertas do Painel atualizados pelo canal; aviso sonoro opcional para "vermelho na fila" — *os dois já assinam as coleções; o sino ganhou o relógio de 30 s também no modo API (os prazos mudam sem gravação); som (Web Audio, dois bipes) com o vermelho novo e o pedido de leito novo, pela preferência `somAlertas` em "Meu perfil", desligada por padrão*

### 42.4 Reconectar · BL-06.4
- [x] **42.4.1** Reconexão com espera crescente; ao voltar, recarrega tudo; faixa "Reconectando…" depois de 10 s — *1 s, 2 s, 4 s… até 30 s; desvio (a BL-06.4 prevalece): ao voltar, **relê o que perdeu** (`?desde=` e o histórico da instância) e só recarrega tudo sem histórico; faixa `role=status` depois de 10 s fora*

### 42.T Testes
- [x] **42.T.1** ⭐ e2e com dois navegadores: gravar em um e ver no outro em < 3 s (mapa, fila, estoque) — *`e2e/cenario21-tempo-real.spec.ts` (modo API; dois contextos com sessões diferentes); conferido ao contrário: com o canal desligado, falha*
- [x] **42.T.2** Carga: 200 conexões abertas sem passar do orçamento de memória da API — *no teste da API: evento em 56 ms para as 200, ~52 kB por conexão (servidor e clientes no mesmo processo), ~10 MB no total contra os 512 MiB do Cloud Run*

### 42.F Fechamento
- [ ] **42.F.1** `docs/PR_FASE_42.md`; painel; backlog (BL-06 ✅); 👤 PR mesclado — *`docs/PR_FASE_42.md`; painel e backlog atualizados (BL-06 🟨 até o merge e a conferência com a API publicada); novo BL-63; 👤 merge*

## Fase 43 — BL-11 Calendário semanal e mensal

**Objetivo:** ver e mover consultas num calendário. **Duração:** 5 dias. **Branch:** `feat/fase-43-calendario`. **Especificação:** BL-11, D46.

### 43.0 Abertura
- [x] **43.0.1** 👤 Criar a branch; conferir a D46 — *14/12: branch sobre a `main` com a Fase 42 (PR #27); D46 seguida como recomendada (o pedido de executar a fase)*

### 43.1 Visão semana · BL-11.1
- [x] **43.1.1** `/consultas?visao=semana`: colunas por dia, linhas por horário; filtro por médico ou departamento; blocos com paciente e situação; carregada sob demanda — *linhas de 30 min das 07:00 às 19:00, estendidas pelas consultas fora disso; bloco com horário, paciente, médico (sem filtro por médico) e situação; período, situação, resumo e lote só no dia; `React.lazy`*
- [x] **43.1.2** Grade como tabela acessível; no celular, vira lista do dia — *legenda, cabeçalhos de coluna e de linha; nome do bloco pelo conteúdo (axe `label-content-name-mismatch`); abaixo de 768 px, sete botões de dia (`aria-pressed`) e a lista da visão do dia*

### 43.2 Visão mês · BL-11.2
- [x] **43.2.1** Contagem por dia, com os dias bloqueados (Fase 31) e feriados destacados; clique abre o dia — *rota nova `GET /consultas/contagem` (a agenda para em 1.000; até 42 dias, senão 422), mesma `contarPorDia` nos dois modos; feriado = bloqueio do hospital (sempre), o do médico só com o filtro dele; link para o dia com o filtro; `aria-current="date"`*

### 43.3 Reagendar arrastando · BL-11.3
- [x] **43.3.1** Arrastar o bloco para um horário livre chama o P10 (E-04 se ocupado) — *só agendadas e com `agenda.editar`; ao começar, busca os horários livres do médico nos 7 dias e marca as linhas; ao soltar, o primeiro horário livre da linha; dias passados não recebem*
- [x] **43.3.2** ⭐ Alternativa por teclado: "Mover para…" no menu do bloco (D46) — *diálogo com novo dia e o `SeletorHorario`; no conflito, mostra o erro, limpa a escolha e recarrega*

### 43.T Testes
- [ ] **43.T.1** e2e: arrastar e mover por teclado; axe; leitor de tela (👤 NVDA) — *`e2e/cenario22-calendario.spec.ts` nos dois modos (arrastar com o mouse, só teclado, mês e link, axe na semana e no mês, 375 px); axe achou nome acessível diferente do texto visível e o contraste do bloco cancelado esmaecido: corrigidos; 👤 falta o NVDA*

### 43.F Fechamento
- [ ] **43.F.1** `docs/PR_FASE_43.md`; painel; backlog (BL-11 ✅); 👤 PR mesclado — *`docs/PR_FASE_43.md`; painel e backlog atualizados (BL-11 🟨 até o merge e o NVDA); 👤 merge*

## Fase 44 — BL-12 Encaixes e lista de espera

**Objetivo:** atender fora do horário com controle e aproveitar horários liberados. **Duração:** 4 dias. **Branch:** `feat/fase-44-encaixes`. **Especificação:** BL-12, D47, R-EN1.

### 44.0 Abertura
- [x] **44.0.1** 👤 Criar a branch; conferir a D47 (limite de encaixes por dia) — *14/12: branch sobre a `feat/fase-43-calendario` (o PR da 43 ainda não foi mesclado; a BL-12 depende dela); D47 seguida como recomendada (o pedido de executar a fase); limite como parâmetro `agenda.encaixesPorDia` (2; 0 desliga)*

### 44.1 Encaixe · BL-12.1
- [x] **44.1.1** Consulta marcada como encaixe, fora da grade, com limite por médico e dia (R-EN1, E-16 ao passar); selo na agenda — *campo `encaixe { justificativa }` (migração `0016`; o `EXCLUDE` vale só para as da grade); pode sobrepor e ficar fora do expediente, nunca num bloqueio (R-EN1, conferido à parte); R-EN2 `limite_encaixes`; aviso de sobreposição e contagem do dia no formulário; selo no dia, na semana e no detalhe*

### 44.2 Entrar na lista de espera · BL-12.2
- [x] **44.2.1** Paciente, médico ou especialidade, períodos aceitos e prioridade — *tabela `lista_espera` (auditada e no canal de tempo real); "qualquer médico" = departamento; manhã/tarde; urgente/alta/normal; R-LE1 sem pedido repetido; `/consultas/espera` com filtros; `agenda.editar` para gravar*

### 44.3 Avisar quando liberar · BL-12.3
- [x] **44.3.1** Ao cancelar uma consulta, o sistema sugere os primeiros da lista compatíveis (notificação para a Recepção, Fase 37) — *horários liberados por cancelamento ou reagendamento, ainda livres (fora de bloqueio, dentro da disponibilidade, médico ativo); A25 por prioridade e espera; aviso ao cancelar com "Ver a lista de espera"; sugestão com "Agendar" (dia e hora preenchidos); notificação derivada no grupo agenda*

### 44.4 Sair da lista · BL-12.4
- [x] **44.4.1** Sair ao agendar ou por pedido, com motivo — *automática ao agendar (motivo "agendado", com a consulta, na mesma transação); por pedido "desistiu" ou "outro" (com detalhe); vence pelo parâmetro `agenda.esperaValidadeDias` (90), calculado*

### 44.T Testes
- [x] **44.T.1** Limite de encaixes; ordem da sugestão; e2e cancelar → sugestão → agendar; permissões e auditoria — *domínio 11, serviços 11 nos dois modos (mesmas asserções), telas 7; `e2e/cenario23-encaixes.spec.ts` nos dois modos; 403 para a Enfermagem incluir; matriz, contrato e auditoria automáticos; `EXCLUDE` com o encaixe sobreposto*

### 44.F Fechamento
- [ ] **44.F.1** `docs/PR_FASE_44.md`; painel; backlog (BL-12 ✅); 👤 PR mesclado; **versão 2.4.0** (👤 tag) — *`docs/PR_FASE_44.md` (com os comandos da tag); painel e backlog atualizados (BL-12 🟨 até o merge); novo BL-64; a 2.4.0 fica só na tag (como a 2.1 e a 2.2); 👤 merge da 43 e da 44 e tag*

## Fase 45 — BL-14 Convênios e procedimentos

**Objetivo:** convênio estruturado no paciente e na consulta. **Duração:** 5 dias. **Branch:** `feat/fase-45-convenios`. **Especificação:** BL-14, D48.

### 45.0 Abertura
- [ ] **45.0.1** 👤 Criar a branch; conferir a D48; 👤 faturamento indica as operadoras e a tabela de procedimentos usada — *14/12: branch `feat/fase-45-convenios` sobre a `main`; D48 seguida como recomendada (o pedido de executar a fase); operadoras de demonstração fictícias (registro `9999xx`) e amostra TUSS só com consultas até o faturamento enviar as reais (👤)*

### 45.1 Cadastrar operadora e planos · BL-14.1
- [x] **45.1.1** Operadora (registro ANS), planos e situação; o texto livre de convênio de hoje vira sugestão de vínculo — *tabela `operadoras` (planos em `jsonb`, migração `0017`, auditada e no tempo real); R-CV1 registro de 6 dígitos único, R-CV2 plano sem nome repetido; desativar/reativar; Configurações → Convênios (`convenios.editar`: Administrador e Gestão); o texto livre fica "a revisar" com "Usar {operadora}" quando o nome bate*

### 45.2 Vincular ao paciente · BL-14.2
- [x] **45.2.1** Carteirinha (número, plano, validade) no cadastro; aviso de carteirinha vencida ao agendar — *operadora e plano no formulário ("Outra (não cadastrada)" mantém o texto livre); R-CV3 ativa, ou a que o paciente já tinha; operadora e plano no detalhe; aviso no agendamento quando a validade é antes do dia da consulta (só tela)*

### 45.3 Procedimentos · BL-14.3
- [x] **45.3.1** Importar a tabela de procedimentos (TUSS) com versão; procedimento na consulta — *tabelas `tuss` e `tuss_versoes` (só leitura para a aplicação), `tuss:importar` com o CSV da ANS, idempotente; amostra de 4 códigos de consulta; Configurações → Procedimentos (versão, busca, padrão por tipo em `procedimentos_padrao`); `consulta.procedimento` (escolhido, o de antes ou o padrão)*

### 45.4 Regras de autorização · BL-14.4
- [x] **45.4.1** Por plano e procedimento: precisa de autorização? Campo do número da autorização na consulta; selo "aguardando autorização" — *`exigemAutorizacao` em cada plano; "Requer autorização do convênio" e o número no formulário; `consulta.autorizacao` só quando exigida; selo no dia, na semana e no detalhe; "Informar autorização" (`agenda.editar`, atividade); o número vale no reagendamento com o mesmo procedimento*

### 45.T Testes
- [x] **45.T.1** Importação idempotente; aviso de validade; permissões e auditoria — *domínio 8, serviços 12 nos dois modos (mesmas asserções), telas 8, `tuss.test.ts` 4 (idempotente, versão nova, só leitura, rotas); `e2e/cenario24-convenios.spec.ts` nos dois modos; matriz, contrato e auditoria automáticos*

### 45.F Fechamento
- [ ] **45.F.1** `docs/PR_FASE_45.md`; painel; backlog (BL-14 ✅); 👤 PR mesclado — *`docs/PR_FASE_45.md`; painel e backlog atualizados (BL-14 🟨 até o merge e as operadoras e a TUSS reais); novo BL-65; 👤 merge*

## Fase 46 — BL-15 Lembretes por WhatsApp, SMS ou e-mail

**Objetivo:** reduzir faltas com lembretes, só com consentimento. **Duração:** 9 dias. **Branch:** `feat/fase-46-lembretes`. **Especificação:** BL-15, D49, R-LB1, R-LB2.

### 46.0 Contratar o provedor · BL-15.0
- [ ] **46.0.1** 👤 Escolher o provedor (WhatsApp Business API, SMS, e-mail) e assinar o contrato de operador de dados (D49) — *14/12: D49 seguida como recomendada (o pedido de executar a fase); o código fala com o provedor por um contrato neutro (`LEMBRETES_PROVEDOR=http`, `PUBLICACAO.md` 7c) e usa o provedor simulado nos testes; 👤 escolher e contratar*
- [ ] **46.0.2** 👤 Aprovar os modelos de mensagem com o provedor (WhatsApp exige modelos aprovados); texto sem dado clínico
- [x] **46.0.3** 👤 Criar a branch — *14/12: sobre a `feat/fase-45-convenios` (o PR da 45 ainda não foi mesclado)*

### 46.1 Consentimento de contato · BL-15.1
- [x] **46.1.1** Consentimento por canal no cadastro, com data e quem registrou; revogável (R-LB1) — *`consentimentoContato` no paciente (migração `0018`), caixas por canal na seção Contato com o destino exigido; mesmos canais mantêm o registro; desmarcar tudo ou "SAIR" revoga; texto no detalhe; nos dois modos*

### 46.2 Enviar lembrete · BL-15.2
- [x] **46.2.1** ⭐ Rotina que envia 48 h e 24 h antes, só com consentimento e fora do horário de silêncio (R-LB2); fila com novas tentativas — *A26 no domínio; tabela `lembretes` (auditada, tempo real) com índice único e `FOR UPDATE SKIP LOCKED`; a cada volta do relógio e do Scheduler; 8h–20h; tentativas em 5, 30 e 120 min; consulta mudou → cancelado; provedores `http`, `simulado` (fora da produção) e e-mail pelo Resend*
- [x] **46.2.2** Texto com data, hora, médico e endereço; nunca o motivo da consulta — *`textoLembrete`; endereço por `LEMBRETES_ENDERECO`; sem motivo nem nome do paciente; link `/lembrete/:token`*

### 46.3 Confirmar ou cancelar pelo paciente · BL-15.3
- [x] **46.3.1** Resposta "1 confirmar / 2 cancelar" (webhook assinado) muda a consulta; cancelamento alimenta a lista de espera (Fase 44) — *`POST /lembretes/retorno` com HMAC-SHA256 (403 sem assinatura certa); página pública do link com confirmar, cancelar e sair; `consulta.confirmacao` e selo "Confirmada pelo paciente"; cancelamento "pelo paciente" libera o horário para a lista de espera*

### 46.4 Acompanhar entregas · BL-15.4
- [x] **46.4.1** Situação de cada lembrete (enviado, entregue, lido, falhou) na consulta; relatório de faltas antes × depois — *card "Lembretes" no detalhe da consulta (modo API); "Não entregue" vira "ligar para o paciente" no sino da Recepção; relatório da agenda com "Faltas com e sem lembrete" (desvio: com × sem no mesmo período)*

### 46.T Testes
- [x] **46.T.1** Provedor simulado nos testes; webhook com assinatura inválida recusado; sem consentimento não envia; auditoria — *domínio 13, API 13 (`lembretes`, `lembretes-provedor`), serviços 2 nos dois modos, telas 7; `e2e/cenario25-lembretes.spec.ts` nos dois modos*

### 46.F Fechamento
- [ ] **46.F.1** `docs/PR_FASE_46.md`; painel; backlog (BL-15 ✅); 👤 PR mesclado; **versão 2.5.0** (👤 tag) — *`docs/PR_FASE_46.md`; painel e backlog atualizados (BL-15 🟨 até o merge e o provedor); novo BL-66; 👤 merges da 45 e da 46, provedor, tag `v2.5.0`*

## Fase 47 — BL-16 Importação e exportação CSV

**Objetivo:** trazer cadastros de outro sistema e levar listas para fora. **Duração:** 4 dias. **Branch:** `feat/fase-47-csv`. **Especificação:** BL-16, D50, A20.

### 47.0 Abertura
- [x] **47.0.1** 👤 Criar a branch; conferir a D50 — *15/12: sobre a `feat/fase-46-lembretes` (a 45 já está na `main`; o PR da 46 ainda não foi mesclado); D50 seguida como recomendada (o pedido de executar a fase)*

### 47.1 Baixar o modelo · BL-16.1
- [x] **47.1.1** Modelos CSV de pacientes, médicos e medicamentos, com cabeçalho e uma linha de exemplo — *pacientes e médicos (a especificação, BL-16.1); o de medicamentos virou o BL-67. Cabeçalho comparado sem acento nem maiúscula; exemplo fictício (CPF de teste); os dias do médico como `08:00-12:00 14:00-18:00`*

### 47.2 Importar · BL-16.2
- [x] **47.2.1** ⭐ Pré-visualização com a validação de cada linha (mesmos esquemas zod) e possíveis duplicados (A20); só importa o que estiver válido, numa transação — *`previaImportacao` no domínio (os dois modos): `;` ou `,`, aspas, BOM, UTF-8 ou Windows-1252; um erro por coluna; documento já cadastrado ou repetido no arquivo = erro; nome parecido com a mesma data = aviso; convênio pela operadora e o plano cadastrados. A gravação refaz a conferência dentro da transação, um ponto de salvamento por linha; uma atividade por arquivo; cada cadastro na auditoria pelo gatilho. Configurações › Importação (`cadastros.importar`, só o Administrador)*
- [x] **47.2.2** Relatório do resultado (importadas, recusadas com o motivo) para baixar — *CSV com a linha, o nome, a situação (válida/com erro antes; importada/não importada depois), os erros e os avisos*

### 47.3 Exportar listas · BL-16.3
- [x] **47.3.1** "Exportar" nas listas, com os filtros atuais; registrado na auditoria — *pacientes, médicos (colunas do modelo) e agenda (o dia, a semana, o mês ou o período da tela); `listas.exportar` (Administrador, Recepção, Gestão); documento oculto sem `pacientes.verCpf`; `GET /exportacao/*` com `exportacao_lista (…)` na auditoria*

### 47.T Testes
- [x] **47.T.1** Arquivo com 5 mil linhas, acentos, `;` e `,`, BOM; linhas inválidas recusadas; permissões — *domínio 23, API 10 (5.000 linhas com BOM e vírgula: conferir e gravar), app 7; `e2e/cenario26-importacao.spec.ts` nos dois modos (permissões no modo API); matriz e contrato automáticos*

### 47.F Fechamento
- [ ] **47.F.1** `docs/PR_FASE_47.md`; painel; backlog (BL-16 ✅); 👤 PR mesclado — *`docs/PR_FASE_47.md`; painel e backlog atualizados (BL-16 🟨 até o merge); novo BL-67; 👤 merges da 46 e da 47*

## Fase 48 — BL-21 Prescrição eletrônica e aprazamento

**Objetivo:** prescrever, aprazar, checar e dispensar pela prescrição. **Duração:** 12 dias. **Branch:** `feat/fase-48-prescricao`. **Especificação:** BL-21, D51, A21, R-RX1.

### 48.0 Abertura
- [x] **48.0.1** 👤 Criar a branch; conferir a D51; 👤 médico, enfermeiro e farmacêutico validadores indicados (E2.5) — *15/12: ficou 🟥 de manhã; à tarde você desbloqueou: D51 = login com senha e MFA, 24 h com renovação, dose acima da máxima com alerta e justificativa; validadores = os papéis do plantão (o médico que atende no plantão, a enfermagem e a farmácia do plantão; na troca, o médico que entrou assume). Branch `feat/fase-48-prescricao` sobre a da Fase 50*
- [x] **48.0.2** Migração: `prescricoes`, `itens_prescricao` (medicamento, dose, via, frequência, duração, se necessário), `aprazamentos`, `administracoes` — *desvio: uma tabela `prescricoes` com itens, aprazamento, checagens e eventos em JSONB (a prescrição assinada não muda; a versão protege cada gravação); migração `0020` com auditoria e tempo real, mais `dispensacoes.prescricao_id` e `medicamentos.dose_maxima`*

### 48.1 Prescrever · BL-21.1
- [x] **48.1.1** Prescrição por internação ou atendimento; item com medicamento do estoque; validação de dose e via (E-01); alerta de alergia (A18) — *só pela internação (atendimento → BL-70); alertas de alergia, dose acima da máxima (campo novo no catálogo, sem valores de partida) e controlado; justificativa gravada no item*
- [x] **48.1.2** Assinatura do médico (senha + MFA); prescrição assinada não se edita (R-RX1) — *senha e código conferidos antes da transação, erros no bloqueio do R-AU3; conta de demonstração e modo navegador confirmam na tela; prescrever é assinar (sem rascunho)*

### 48.2 Aprazar · BL-21.2
- [x] **48.2.1** ⭐ **A21**: horários sugeridos pela frequência a partir da hora padrão do setor; enfermagem ajusta · 🔗 A21 — *sem hora padrão por setor (não existe): sugere a próxima hora cheia; até o fim da validade ou da duração; ajuste de um horário pendente com motivo*

### 48.3 Checar a administração · BL-21.3
- [x] **48.3.1** Lista do turno por leito; checar como "administrado", "não administrado" (motivo) ou "adiado"; atrasos viram alerta (A12) — *aba "Plano de cuidados" (`/leitos/aprazamento`), plantões 7h–19h e 19h–7h; dose atrasada > 1 h no sino da Enfermagem (grupo novo)*

### 48.4 Dispensar pela prescrição · BL-21.4
- [x] **48.4.1** A farmácia dispensa a partir dos itens prescritos (F3 com FEFO); quantidade pelas próximas 24 h; controlados seguem R-F7 — *uma unidade por dose das próximas 24 h (editável); fora da prescrição pede justificativa (`fora_da_prescricao`)*

### 48.5 Suspender ou renovar · BL-21.5
- [x] **48.5.1** Suspender item com motivo; renovar a prescrição do dia copiando a anterior para revisão e nova assinatura — *o item igual continua o aprazamento; "Assumir" na troca de plantão; a alta encerra e desfazer a alta reabre*

### 48.T Testes
- [x] **48.T.1** ⭐ A21 com 100% de ramos (virada de dia, "se necessário", intervalo irregular) — *100% dos ramos de `utils/prescricao*.ts`*
- [x] **48.T.2** e2e do ciclo: prescrever → aprazar → dispensar → checar → suspender — *`cenario28-prescricao`, nos dois modos, com axe*
- [x] **48.T.3** Permissões (só Médico prescreve) e auditoria — *e a assinatura (senha, MFA, bloqueio) e a concorrência de duas checagens*

### 48.V Verificação
- [ ] **48.V.1** 👤 Sessão de validação com o médico, o enfermeiro e o farmacêutico em homologação · ✔ ata no Diário; ajustes viram tarefas — *com uma equipe de plantão real, antes de usar com pacientes*

### 48.F Fechamento
- [ ] **48.F.1** `docs/PR_FASE_48.md`; painel; backlog (BL-21 ✅); 👤 PR mesclado; **versão 2.6.0** (👤 tag) — *`docs/PR_FASE_48.md`, painel e backlog (BL-21 🟨 até a validação e o merge; novo BL-70); 👤 merges e tag*

## Fase 49 — BL-24 Protocolo de classificação com fluxogramas

**Objetivo:** triagem guiada por protocolo licenciado. **Duração:** 6 dias. **Branch:** `feat/fase-49-protocolo`. **Especificação:** BL-24, D52, R-MT1.

### 49.0 Seguir ou não · BL-24.0
- [ ] **49.0.1** 👤 Licença do protocolo (D52), treinamento das equipes e versão · ✔ decisão no Diário; se "não", fase ⏸️
- [ ] **49.0.2** 👤 Criar a branch

### 49.1 Carregar os fluxogramas · BL-24.1
- [ ] **49.1.1** Importar fluxogramas e discriminadores da versão licenciada, com a cor de cada discriminador e a versão

### 49.2 Triagem guiada · BL-24.2
- [ ] **49.2.1** Na triagem (E2): escolher o fluxograma pela queixa; discriminadores em ordem; o primeiro "sim" sugere a cor; o profissional confirma ou muda com justificativa (R-MT1)

### 49.3 Auditoria da triagem · BL-24.3
- [ ] **49.3.1** Relatório de discordância entre a cor sugerida e a escolhida, por profissional e fluxograma

### 49.F Fechamento
- [ ] **49.F.1** Testes e e2e; 👤 validação com a enfermagem; `docs/PR_FASE_49.md`; painel; backlog (BL-24 ✅); 👤 PR mesclado

## Fase 50 — BL-31 Painel de chamada da emergência

**Objetivo:** TV da sala de espera com as chamadas, sem nomes. **Duração:** 3 dias. **Branch:** `feat/fase-50-painel-chamada`. **Especificação:** BL-31, D53.

### 50.1 Tela da TV · BL-31.1
- [x] **50.1.1** 👤 Criar a branch; `/painel-chamada` em tela cheia, com token de dispositivo (sem login de pessoa); **número e sala, nunca o nome** (D53); espera média — *15/12: branch sobre a `docs/fase-48-bloqueada` (os PRs da 46 e da 47 ainda não foram mesclados); D53 seguida como recomendada. Tabela `paineis_chamada` (migração `0019`, auditada), Configurações › Painéis de chamada (criar com o link uma vez, revogar); a TV troca o token do link por um cookie só das rotas do painel; chamada atual em destaque, 4 anteriores, espera média e aguardando por cor (a conta do Painel); botão de tela cheia*

### 50.2 Chamar na TV · BL-31.2
- [x] **50.2.1** Ao chamar (E3), escolher a sala; destaque e aviso sonoro; últimas 5 chamadas — *"Sala ou consultório" no diálogo (lista fixa, lembrada na aba → BL-68); a sala vai no evento `chamado`; borda em destaque por 8 s, anúncio para leitor de tela e dois bipes depois de "Ativar o som"*

### 50.3 Atualização · BL-31.3
- [x] **50.3.1** Pelo canal do BL-06 (ou consulta a cada 10 s se o canal cair) — *`GET /painel-chamada/eventos` com o fluxo da Fase 42 (extraído para `eventos/fluxo.ts`), só a coleção dos atendimentos; sem o canal, a cada 10 s; revogar fecha a TV na hora; no navegador, pelo repositório (outra aba)*

### 50.F Fechamento
- [ ] **50.F.1** Teste de que nenhum nome aparece; legibilidade a 5 m (👤); `docs/PR_FASE_50.md`; painel; backlog (BL-31 ✅); 👤 PR mesclado — *nenhum nome, queixa nem id do atendimento no domínio, na API, na tela e no e2e; `docs/PR_FASE_50.md`; painel e backlog atualizados (BL-31 🟨); novos BL-68 e BL-69; 👤 leitura a 5 m e merge*

## Fase 51 — BL-32 Dispensação ambulatorial

**Objetivo:** dispensar para quem não está internado. **Duração:** 3 dias. **Branch:** `feat/fase-51-ambulatorial`. **Especificação:** BL-32, D54, R-F12, R-F17.

### 51.1 Dispensar sem internação · BL-32.1
- [ ] **51.1.1** 👤 Criar a branch; dispensação para paciente com consulta ou atendimento, com dados da receita (médico, data); FEFO e baixa como no F3 (R-F12)

### 51.2 Controlados · BL-32.2
- [ ] **51.2.1** Receita de controle especial: número, validade e retenção (R-F17); entra no livro de controlados

### 51.F Fechamento
- [ ] **51.F.1** Testes, e2e, permissões e auditoria; `docs/PR_FASE_51.md`; painel; backlog (BL-32 ✅); 👤 PR mesclado; **versão 2.7.0** (👤 tag)

## Fase 52 — BL-34 Inventário com código de barras

**Objetivo:** contar o estoque com leitor e ajustar as diferenças. **Duração:** 4 dias. **Branch:** `feat/fase-52-inventario`. **Especificação:** BL-34, D55, A22.

### 52.1 Abrir inventário · BL-34.1
- [ ] **52.1.1** 👤 Criar a branch; inventário total ou por medicamento; congela o saldo do sistema no início

### 52.2 Contar · BL-34.2
- [ ] **52.2.1** Leitura do código de barras (leitor USB como teclado e câmera no celular, D55); GTIN + lote + validade (GS1 DataMatrix quando houver); contagem manual como alternativa

### 52.3 Comparar e ajustar · BL-34.3
- [ ] **52.3.1** ⭐ **A22**: diferença por lote (sistema × contado, descontando as movimentações durante a contagem); ajuste vira movimentação com motivo, aprovada pelo farmacêutico

### 52.4 Entrada pelo código · BL-34.4
- [ ] **52.4.1** Entrada de lote (F2) preenchida pela leitura

### 52.F Fechamento
- [ ] **52.F.1** A22 com 100% de ramos; e2e com leitura simulada; 👤 teste com leitor real; `docs/PR_FASE_52.md`; painel; backlog (BL-34 ✅); 👤 PR mesclado

## Fase 53 — BL-35 Gráfico dos sinais vitais

**Duração:** 1 dia. **Branch:** `feat/fase-53-grafico-sinais`. **Especificação:** BL-35, D18.

### 53.1 Gráfico · BL-35.1
- [ ] **53.1.1** 👤 Criar a branch; no detalhe do atendimento (desktop): FC, SpO₂, PAS e temperatura das triagens e reavaliações, com as faixas de alerta da idade (D18) sombreadas; carregado sob demanda

### 53.2 Acessibilidade · BL-35.2
- [ ] **53.2.1** A tabela continua; descrição em texto da tendência ("SpO₂ caiu de 96% para 89% em 40 min")

### 53.F Fechamento
- [ ] **53.F.1** Teste e axe; `docs/PR_FASE_53.md`; painel; backlog (BL-35 ✅); 👤 PR mesclado

## Fase 54 — BL-36 Ícones na linha do tempo do Painel

**Duração:** 1 dia. **Branch:** `feat/fase-54-icones-atividades`. **Especificação:** BL-36, D66.

### 54.1 Ícones · BL-36.1
- [ ] **54.1.1** 👤 Criar a branch; ícone por grupo de atividade (D66), com a cor de hoje, decorativo (`aria-hidden`)

### 54.2 Comparar com a referência · BL-36.2
- [ ] **54.2.1** Painel em 1600 px comparado com `docs/capturas/referencia-fase14.png`; a altura dos itens não muda

### 54.F Fechamento
- [ ] **54.F.1** `docs/PR_FASE_54.md`; painel; backlog (BL-36 ✅); 👤 PR mesclado; **versão 2.8.0** (👤 tag)

## Fase 55 — BL-41 Desempenho por departamento com dados reais

**Duração:** 3 dias. **Branch:** `feat/fase-55-desempenho`. **Especificação:** BL-41, D56.

### 55.0 Definir o indicador · BL-41.0
- [ ] **55.0.1** 👤 Reunião com a Gestão: o que é "desempenho" (proposta da D56: realizadas ÷ agendadas no mês) e metas · ✔ definição no Diário
- [ ] **55.0.2** 👤 Criar a branch

### 55.1 Calcular · BL-41.1
- [ ] **55.1.1** Função de indicador no servidor, mesmo período do Painel, com testes

### 55.2 Ligar o card · BL-41.2
- [ ] **55.2.1** O card lê o indicador; texto de ajuda explica a conta; `data/mock.ts` (`departamentos`) é removido · ✔ busca por `departamentos` do mock sem resultados

### 55.F Fechamento
- [ ] **55.F.1** `docs/PR_FASE_55.md`; painel; backlog (BL-41 ✅); 👤 PR mesclado

## Fase 56 — BL-45 Busca global no cabeçalho

**Duração:** 4 dias. **Branch:** `feat/fase-56-busca-global`. **Especificação:** BL-45, D57.

### 56.1 Buscar · BL-45.1
- [ ] **56.1.1** 👤 Criar a branch; campo do cabeçalho (`Ctrl+K`); rota de busca em pacientes, médicos, leitos, atendimentos e medicamentos, **só no que o perfil pode ver** (D57); 5 resultados por grupo; < 300 ms

### 56.2 Navegar · BL-45.2
- [ ] **56.2.1** Combobox acessível (setas, Enter, Esc); "Ver todos" abre a lista do módulo com a busca na URL

### 56.3 Registrar · BL-45.3
- [ ] **56.3.1** Buscas por CPF entram na auditoria

### 56.F Fechamento
- [ ] **56.F.1** Testes de permissão (Farmácia não acha atendimento); axe; `docs/PR_FASE_56.md`; painel; backlog (BL-45 ✅); 👤 PR mesclado

## Encerramento 3 — Versão 2.9.0

- [ ] **E3.1** Checklist de aceite da Onda 3 marcado
- [ ] **E3.2** Versão `2.9.0`; README; notas das versões 2.4 a 2.9
- [ ] **E3.3** 👤 Tag `v2.9.0`; teste da URL
- [ ] **E3.4** Diário: números da onda; lições
- [ ] **E3.5** 👤 Agendar as decisões "Seguir ou não" da Onda 4, com dono e data para cada item

---
## Onda 4 — Ideias (Fases 57–64, versão 3.x)

> **Regra da onda:** toda fase começa pela etapa `N.0` **Seguir ou não**. Sem aprovação registrada, a fase fica ⏸️, as demais etapas não começam e o item volta ao backlog com o motivo. A ordem entre as fases aprovadas é livre.

## Fase 57 — BL-07 PWA com uso offline básico

**Duração:** 6 dias. **Branch:** `feat/fase-57-pwa`. **Especificação:** BL-07, D58.

### 57.0 Seguir ou não · BL-07.0
- [ ] **57.0.1** 👤 Há uso em locais sem rede estável? O ganho compensa? (D58) · ✔ decisão no Diário

### 57.1 Instalar como aplicativo · BL-07.1
- [ ] **57.1.1** Manifesto, ícones e *service worker* com cache dos pacotes · ✔ Lighthouse "instalável"

### 57.2 Ler sem rede · BL-07.2
- [ ] **57.2.1** Últimas listas e detalhes abertos guardados só para o usuário logado, apagados ao sair; faixa "Sem conexão — dados de {hora}"

### 57.3 Bloquear gravação offline · BL-07.3
- [ ] **57.3.1** Botões de gravar desabilitados sem rede, com o motivo (D58)

### 57.F Fechamento
- [ ] **57.F.1** Teste com a rede desligada; sair apaga o cache; `docs/PR_FASE_57.md`; painel; backlog; 👤 PR mesclado

## Fase 58 — BL-20 Prontuário eletrônico

**Duração:** 15 dias. **Branch:** `feat/fase-58-prontuario`. **Especificação:** BL-20, D59, R-PR1.

### 58.0 Seguir ou não · BL-20.0
- [ ] **58.0.1** 👤 Validação com a direção clínica; parecer jurídico (resoluções do CFM, guarda por 20 anos); assinatura digital ICP-Brasil e certificação desejada (D59) · ✔ decisão e escopo no Diário
- [ ] **58.0.2** 👤 Contratar a assinatura digital, se aprovada

### 58.1 Evolução · BL-20.1
- [ ] **58.1.1** ⭐ Evolução médica e de enfermagem por internação e atendimento, com data, autor e assinatura; nunca editada, só complementada (R-PR1)

### 58.2 Anamnese e exame físico · BL-20.2
- [ ] **58.2.1** Modelos por especialidade, editáveis pelo Administrador

### 58.3 Anexos · BL-20.3
- [ ] **58.3.1** Upload de PDF e JPG para armazenamento de arquivos cifrado; antivírus; leitura auditada

### 58.4 Linha do tempo do paciente · BL-20.4
- [ ] **58.4.1** Consultas, internações, atendimentos, dispensações e evoluções num só lugar, com filtros

### 58.F Fechamento
- [ ] **58.F.1** Testes, e2e, permissões e auditoria; 👤 validação clínica; `docs/PR_FASE_58.md`; painel; backlog; 👤 PR mesclado

## Fase 59 — BL-22 Interações medicamentosas

**Duração:** 6 dias. **Branch:** `feat/fase-59-interacoes`. **Especificação:** BL-22, D60, A23.

### 59.0 Seguir ou não · BL-22.0
- [ ] **59.0.1** 👤 Contratar base farmacológica licenciada e mantida (D60); nunca uma base feita à mão · ✔ decisão no Diário

### 59.1 Carregar a base · BL-22.1
- [ ] **59.1.1** Importação e atualização periódica, com versão; mapeamento dos medicamentos do estoque

### 59.2 Alertar na prescrição · BL-22.2
- [ ] **59.2.1** ⭐ **A23**: pares do item novo com os itens ativos; gravidade; justificativa obrigatória para "grave" (depende da Fase 48)

### 59.3 Alertar na dispensação · BL-22.3
- [ ] **59.3.1** Mesmo alerta no F3 para itens não prescritos

### 59.F Fechamento
- [ ] **59.F.1** A23 com 100% de ramos; 👤 validação da farmácia; `docs/PR_FASE_59.md`; painel; backlog; 👤 PR mesclado

## Fase 60 — BL-33 Compras e fornecedores

**Duração:** 9 dias. **Branch:** `feat/fase-60-compras`. **Especificação:** BL-33, D61, A24.

### 60.0 Seguir ou não · BL-33.0
- [ ] **60.0.1** 👤 Já existe ERP de compras no hospital? Integrar ou construir? · ✔ decisão no Diário (se integrar, reescrever as etapas abaixo como integração)

### 60.1 Fornecedores · BL-33.1
- [ ] **60.1.1** Cadastro com CNPJ (validação), contato e medicamentos fornecidos com prazo de entrega

### 60.2 Pedido sugerido · BL-33.2
- [ ] **60.2.1** ⭐ **A24** (D61): consumo médio de 90 dias, estoque, mínimo e prazo → quantidade sugerida; pedido editável e aprovado

### 60.3 Receber · BL-33.3
- [ ] **60.3.1** Entrada de lote (F2) a partir do pedido; diferenças registradas

### 60.F Fechamento
- [ ] **60.F.1** A24 com 100% de ramos; e2e pedido → recebimento; `docs/PR_FASE_60.md`; painel; backlog; 👤 PR mesclado

## Fase 61 — BL-42 Tela de Análises

**Duração:** 8 dias. **Branch:** `feat/fase-61-analises`. **Especificação:** BL-42, D62.

### 61.0 Seguir ou não · BL-42.0
- [ ] **61.0.1** 👤 Gestão lista de 5 a 10 perguntas que a tela deve responder · ✔ escopo no Diário

### 61.1 Séries históricas · BL-42.1
- [ ] **61.1.1** `/analises` no lugar do "em construção": ocupação, permanência, espera por cor, consumo e faltas a partir dos resumos mensais e relatórios (D62); gráficos sob demanda com tabela alternativa

### 61.2 Comparar períodos · BL-42.2
- [ ] **61.2.1** Mês contra mês e ano contra ano, com variação

### 61.3 Filtros · BL-42.3
- [ ] **61.3.1** Setor, médico, departamento e convênio

### 61.F Fechamento
- [ ] **61.F.1** Números conferidos com os relatórios (Fase 36); axe; `docs/PR_FASE_61.md`; painel; backlog; 👤 PR mesclado

## Fase 62 — BL-43 Assistente com IA sobre dados reais

**Duração:** 8 dias. **Branch:** `feat/fase-62-assistente-ia`. **Especificação:** BL-43, D63.

### 62.0 Seguir ou não · BL-43.0
- [ ] **62.0.1** 👤 Parecer jurídico; provedor e região; contrato de operador de dados; política de uso (D63) · ✔ decisão no Diário

### 62.1 Perguntas sobre indicadores · BL-43.1
- [ ] **62.1.1** ⭐ O card do Painel responde usando **só dados agregados e anonimizados** (indicadores e relatórios), nunca registros de pacientes; cada resposta mostra a fonte dos números

### 62.2 Limites · BL-43.2
- [ ] **62.2.1** Recusa perguntas clínicas (diagnóstico, dose, conduta); cada pergunta registrada na auditoria
- [ ] **62.2.2** Teste com perguntas adversariais (pedir nome de paciente, dose) · ✔ todas recusadas

### 62.F Fechamento
- [ ] **62.F.1** `docs/PR_FASE_62.md`; painel; backlog; 👤 PR mesclado

## Fase 63 — BL-46 Central de mensagens

**Duração:** 8 dias. **Branch:** `feat/fase-63-mensagens`. **Especificação:** BL-46, D64.

### 63.0 Seguir ou não · BL-46.0
- [ ] **63.0.1** 👤 O hospital já usa outro canal oficial? (D64) · ✔ decisão no Diário

### 63.1 Conversas · BL-46.1
- [ ] **63.1.1** Conversas por setor (Farmácia, NIR, Recepção…) e diretas, em tempo real (BL-06); ícone de mensagens com função

### 63.2 Ligação com registros · BL-46.2
- [ ] **63.2.1** Citar leito, atendimento ou dispensação por link, sem copiar dados clínicos; aviso na tela (D64)

### 63.3 Guarda · BL-46.3
- [ ] **63.3.1** Mensagens guardadas e auditadas; sem exclusão pelo usuário

### 63.F Fechamento
- [ ] **63.F.1** e2e com dois usuários; axe; `docs/PR_FASE_63.md`; painel; backlog; 👤 PR mesclado

## Fase 64 — BL-52 Outros idiomas

**Duração:** 5 dias. **Branch:** `feat/fase-64-idiomas`. **Especificação:** BL-52, D65.

### 64.0 Seguir ou não · BL-52.0
- [ ] **64.0.1** 👤 Há usuários que não leem português? Quais idiomas? · ✔ decisão no Diário

### 64.1 Estrutura · BL-52.1
- [ ] **64.1.1** `src/i18n/es` e `src/i18n/en` com as mesmas chaves; `i18n:verificar` acusa chave faltando; troca no perfil (39.4.1)

### 64.2 Formatos · BL-52.2
- [ ] **64.2.1** Datas, horas e números pelo idioma escolhido; o padrão continua `pt-BR`

### 64.3 Tradução e revisão · BL-52.3
- [ ] **64.3.1** 👤 Tradução revisada por falante nativo da área da saúde

### 64.F Fechamento
- [ ] **64.F.1** e2e em cada idioma (navegação principal); `docs/PR_FASE_64.md`; painel; backlog; 👤 PR mesclado

## Encerramento 4 — Versão 3.x

- [ ] **E4.1** Checklist de aceite da Onda 4: cada item com a decisão registrada; os aprovados entregues
- [ ] **E4.2** Versão `3.0.0` (ou a próxima 3.x); README; notas
- [ ] **E4.3** 👤 Tag; teste da URL
- [ ] **E4.4** Diário: números finais contra a linha de base; arquivar este plano e a especificação em `docs/planos/`

---

## 📓 Diário de execução

**Linha de base (Etapa 0)**

| Medida | 1.2.0 | 2.0.0 | 2.3.0 | 2.9.0 | 3.x |
|---|:---:|:---:|:---:|:---:|:---:|
| Testes unitários e de integração | 672 | 1.248 (app 594, domínio 244, API 410) | 1.661 (app 710, domínio 458, API 493) + 61 de contrato | | |
| Testes ponta a ponta | 139 | 140 (navegador) + 24 (API) | 176 (navegador) + 36 (API) | | |
| Cobertura (linhas) | 92,31% | app 91,6% · domínio 96,5% · API 97,7% | app 92,1% · domínio 97,6% · API 98,2% | | |
| Pacote inicial (kB, gzip) | 153,6 | 156,4 (+2,8; teto +5) · 147,7 no modo API | 161,4 (+5,0; teto +5) · 152,8 no modo API | | |
| Lighthouse do Painel | 99 (medido na Fase 21) | 99 (modo API, Fase 27) | não medido de novo | | |
| p95 da API (ms) | — | 35 (uso real, 50 usuários, Fase 27) | não medido de novo (BL-62) | | |

**Lições da Onda 1**

| Lição | O que fazer nas próximas ondas |
|---|---|
| PRs mesclados antes de o `verificacoes` terminar (#8, #9) e a `main` vermelha duas vezes (#10: corrida nos testes; #11: cobertura do domínio) | Antecipar a Fase 41 (proteger a `main`, 1 h de configuração) antes da Fase 31; rodar a cobertura dos **três** pacotes antes de abrir o PR (já é rotina desde a Fase 27) |
| O envio ao GitHub deu 403 em todas as fases: cada entrega passou por um bundle e por você | Instalar o app do Claude no repositório (0.2.1): elimina um passo manual por fase e deixa a CI rodar logo |
| Testes de concorrência contra o banco real acharam o que os de unidade não achariam (trava consultiva no `SERIALIZABLE`, consultas juntas na mesma conexão) | Manter as transações concorrentes contra o PostgreSQL em toda fase que grava (Fases 31, 32, 48) |
| Regras da era do navegador entram em conflito com a lei quando os dados ficam reais: a retenção A15 (limite de 5 MB) apagaria o prontuário | Na abertura de cada fase da Onda 2, revisar os limites da D15 e de `config/limites.ts` que a fase toca, à luz da `POLITICA_DADOS.md` |
| Uma camada nova muda o comportamento de outra: cifra × auditoria (diferenças falsas), CSP × zod (`eval`) | Testar as fases de segurança com os cabeçalhos e a chave de produção ligados (o e2e de cabeçalhos e o modo API já fazem isso) |
| O código andou mais rápido que a infraestrutura e o jurídico (RS-21): a 2.0.0 fecha sem a API publicada e sem as minutas aprovadas | Antes da Fase 31, uma sessão para publicar a API (homologação e demonstração) e uma reunião com o jurídico; a Onda 2 só com dados reais depois da lista de liberação |

**Lições da Onda 2**

| Lição | O que fazer nas próximas ondas |
|---|---|
| A `main` ficou vermelha da Fase 38 até a 2.3.0: três PRs (#23, #24, #25) mesclados com o `verificacoes` vermelho, como na Onda 1 (#8, #9). A Fase 41 foi recomendada no Encerramento 1 e não aconteceu | **Fase 41 antes de qualquer fase da Onda 3** (proteger a `main`, 1 h no GitHub): é a única forma de a regra "só com verde" valer sem depender de lembrar |
| O axe falhou na CI e passava aqui: media o contraste no meio da transição de cor (150–200 ms) ao trocar o tema. Só a máquina mais lenta pegava; reproduzido congelando as transições | Nos e2e, `semTransicoes` antes de todo axe; falha que só a CI vê se reproduz forçando o pior caso (CPU lenta, animação parada), não repetindo |
| O pacote inicial fechou a onda exatamente no teto (+5,0 kB). Quase toda fase com tela puxou na 1ª medição módulos do domínio para a primeira tela (+1 a +4 kB) e precisou separar o leve do pesado | Teto próprio da Onda 3, a partir de 161,4 kB; medir o pacote no 1º commit de cada fase, não no fechamento; o que a primeira tela usa vai para módulos pequenos (`dominio-base`) |
| As decisões D36–D44 foram "aprovadas como recomendadas" pelo pedido de executar a fase, e os desvios ficaram no Registro. Funcionou para itens administrativos | Não vale para os itens clínicos da Onda 3 (BL-21, BL-24) e da 4: começar só com os validadores indicados (E2.5) e a decisão registrada por eles |
| Validações de negócio (catálogo de substâncias, versão do CID-10, Safari e Firefox) se acumularam fase a fase com 👤 e chegaram juntas ao fechamento | Na abertura de cada fase da Onda 3, listar o que precisa de alguém de fora e pedir já; o que ficar aberto entra na lista de liberação |
| Fases montadas sobre a branch da anterior ainda não mesclada (33 sobre 32, 34 sobre 33, 40 sobre 39) fizeram duas fases entrarem num PR só: a 2.1.0 ficou sem um merge próprio para a tag | Um PR por fase, mesclado antes da próxima (com a Fase 41 isso fica natural); a tag de uma versão intermediária vai no último commit da fase |
| O envio ao GitHub continuou com 403 em todas as fases (bundle e push por você) | Segue a recomendação da Onda 1: instalar o app do Claude no repositório (0.2.1) |

**Registro**

| Data | Fase / tarefa | O que aconteceu (desvio, decisão, pendência nova com código do backlog) |
|---|---|---|
| 12/11/2026 | — | Plano criado (Revisão 1) junto com a especificação `PLANO_MELHORIAS_MEDICORE.md`, a partir do `BACKLOG_MEDICORE.md`. Etapa 0 a fazer |
| 13/11/2026 | 0.1.1, 0.1.3 | 1.2.0 em produção: PRs #5, #6 e #7 mesclados; `main` = `c487e33`; URL testada por você |
| 13/11/2026 | 0.1.2 | A tag `v1.2.0` aponta para `4478845` (antes do merge do `release/1.2.0`): falta a versão 1.2.0 no `package.json` e a correção da AppointmentsTable. Decisão: mover para `c487e33` (👤 comandos no PR) |
| 13/11/2026 | 0.3.1, 0.3.2 | D21–D35 aprovadas. D23: Google Cloud em São Paulo (Cloud Run, Cloud SQL, Cloud KMS). D33 ajustada: a cópia diária vai para outro projeto na mesma região, porque só há uma região do Google Cloud no Brasil |
| 13/11/2026 | 0.4.1 | Linha de base medida de novo na `main`: lint e i18n ok; 61 arquivos e 672 testes; cobertura 92,31% de linhas (90,95% instruções, 83,98% ramos, 89,56% funções); pacote 153,6 kB (JS 143,3 + CSS 10,3) com 0 marcadores; 139 e2e verdes em 10,5 min |
| 13/11/2026 | 0.2.1 | O envio ao GitHub pelo Claude continua com 403 (app não instalado); os pushes seguem com você, por bundle. Na Fase 22, o e2e precisa do Chromium do Playwright em cache na CI (aqui, sem `PW_CHROMIUM_PATH`, os 139 falharam por falta do navegador da versão 1.64.1) |
| 13/11/2026 | Fase 22 | Workflow `verificacoes.yml` com 5 jobs (estática, testes, pacote, e2e em 2 partes, agregado), comparação do pacote no PR (`scripts/comparar-pacote.ts`, +9 testes → 681) e Prettier nos 10 PRs antigos. Validado localmente e com `actionlint`. Pendente: 1ª execução no GitHub (push com 403 daqui), PR de teste vermelho, Deployment Checks na Vercel |
| 13/11/2026 | Fase 22 | 1ª execução no GitHub (PR #8): "Testes e cobertura" falhou num teste instável (`leitos.paginas.test.tsx`, busca no mapa, 6,9 s contra a espera de 5 s) e o `verificacoes` ficou vermelho; a 2ª tentativa passou. O PR foi mesclado antes do fim da 1ª execução. Regra do plano: teste instável se corrige, não se repete até passar → 22.F.4 (colar em vez de digitar e espera de 10 s). Execução na `main`: verde em 3 min 00 s; comentário do pacote funcionando. Decisão sugerida: antecipar a Fase 41 (proteger a `main`) |
| 13/11/2026 | 0.1.2 | Tag `v1.2.0` movida para `c487e33` |
| 13/11/2026 | Fase 23 | Monitoramento com `@sentry/browser` 11.10 sob demanda (+0,4 kB no inicial), limpeza de dados pessoais em `src/monitoramento/limpeza.ts`, código do erro na tela E-09, mapas de código só com `SENTRY_AUTH_TOKEN`. 717 Vitest (+36), 139 e2e. Conferido com o SDK real contra um Sentry falso local: nada pessoal saiu. Desvio: `beforeSendTransaction` → `beforeSendSpan` (SDK 11). 23.2.1 passa para a 24.3.6. Pendente (👤): projeto no Sentry, variáveis na Vercel, alertas, teste em homologação |
| 16/11/2026 | Fase 24 | Monorepo (`apps/web`, `apps/api`, `packages/dominio`), API Fastify com PostgreSQL 16 e Drizzle (13 tabelas, restrições da D25, papel sem UPDATE/DELETE em movimentações), contrato de erros nos dois sentidos, ETag/If-Match, listas e OpenAPI. 787 Vitest (domínio 199, app 536, API 52) e 139 e2e. Desvios: os textos (`i18n`) foram para o domínio junto com os esquemas; o Docker Hub está bloqueado nesta sessão, então os testes da API usaram um PostgreSQL 16 local (`TEST_DATABASE_URL`) e o Compose/Dockerfile ficam para conferir numa máquina com Docker. Achados: (1) o Drizzle põe SQL e valores na mensagem de erro → trocada antes do log e do Sentry; (2) a ordem de texto do banco precisa da colação `pt_br_base` para ficar igual à das telas; (3) a busca das rotas da Fase 25 precisa ignorar acentos (anotado na 25.1.1); (4) o Tailwind lia os `.md` da raiz e gerava 10 classes que nenhuma tela usa (CSS −0,3 kB) |
| 16/11/2026 | Fase 24 | CI do PR #9 e da `main` verde, inclusive o job "API e banco" com Testcontainers. O PR foi mesclado às 09:47, antes do fim da execução (como o #8): reforça a antecipação da Fase 41 |
| 16/11/2026 | Fase 25 | Cadastros e agenda no servidor: 33 rotas, serviços com as regras do navegador numa transação, cliente HTTP com as mesmas assinaturas. Os 40 testes de serviço do navegador rodam contra a API com as mesmas asserções. API com 173 testes (100% de linhas), domínio 217, app 528, e2e 139. Ajustes de regra: R-API1 (`If-Match` só obrigatório nas edições) e R-API2 (agenda como janela de datas). Achados: o Drizzle tira o nome da tabela das colunas no SELECT de uma tabela só (a subconsulta da próxima consulta voltava vazia); travas da agenda e `FOR SHARE` para não sobrar consulta de médico inativado ao mesmo tempo |
| 16/11/2026 | Fase 25 | CI vermelha na `main` depois do merge do PR #10: dois arquivos de teste da API criavam o papel `medicore_app` ao mesmo tempo (23505). Corrigido no 1º commit da Fase 26 (papel criado antes dos testes; a migração ignora o erro se outra criar junto) |
| 16/11/2026 | Fase 26 | Leitos, emergência, farmácia, R-X, indicadores e rotinas no servidor: 67 caminhos novos (95 no total), as regras do navegador rodando sobre uma unidade de trabalho no banco (`SERIALIZABLE`, nova tentativa até 3 vezes, trava por área), agendador com a tabela `rotinas` (uma vez por dia, várias instâncias), invariantes no monitoramento. Os 87 testes de serviço dos módulos rodam contra a API (6 asserções ajustadas só na forma); 500 operações aleatórias × 3 sementes pela API sem violação. API 320 testes (97,6% de linhas), domínio 222, app 528. Achados: (1) `pg_advisory_xact_lock` no `SERIALIZABLE` tira o retrato antes de esperar — trocado por `LOCK TABLE` (os testes de chegadas simultâneas pegaram); (2) a R-F9 impede a retenção de apagar movimentações no servidor, então os lotes também ficam; (3) a R-X3 da Fase 25 fazia consultas juntas na mesma conexão (aviso do `pg` 9). Pendente para a Fase 27: rotinas com o Cloud Run escalando para zero (1 instância mínima ou Cloud Scheduler) |
| 16/11/2026 | Fase 26 | PR #11 mesclado; a CI do PR falhou em "Testes e cobertura": a cobertura do domínio caiu para 83,3% (o contrato e o cliente dos módulos não eram exercitados). Corrigido no 1º commit da Fase 27 (96,2%). Antes de abrir PR, rodar a cobertura dos três pacotes, não só os testes |
| 16/11/2026 | Fase 27 | Decisões do usuário: (1) chave `VITE_API_URL` — com ela o app usa a API, sem ela continua no navegador (o merge não quebra a demonstração da Vercel); (2) preparar a publicação (workflow do Cloud Run + guia `gcloud`). Feito: troca dos 15 serviços no build, recarga D26, E-22 com reenvio, aviso único, CORS, rotas de teste, rotina das rotinas para o Cloud Scheduler, restauração diária da demonstração. Cenários 1–10 contra a API, 3 rodadas verdes; 139 e2e no modo navegador; API 329, domínio 233, app 552; Lighthouse ≥ 96; carga real p95 35 ms. Achados: 304 em detalhes com prazo calculado (o botão "Desfazer alta" ficava depois do prazo); a linha de comando da semeadura rodava dentro do pacote da API; fila redesenhada a cada resposta. Pendente (👤): Google Cloud, variáveis no GitHub e na Vercel, sessão de uso 27.V.1 |
| 17/11/2026 | Fase 28 | Login no modo API: Argon2id, bloqueio por e-mail, sessão em cookie com código de segurança, MFA por TOTP (Administrador e Gestão), convite, senha nova, administração de usuários, 7 perfis conferidos em todas as rotas (negado por padrão), CPF oculto sem `pacientes.verCpf`, autor com `autorId`. O app chama `/api` no próprio endereço (`middleware.ts` na Vercel, proxy do Vite). API 372 testes (97,6%), domínio 241 (96,4%), app 582 (91,4%); e2e modo API 20 + 1 pulado, modo navegador 139; pacote 156,0 kB (navegador) e 147,5 kB (API). Achado: o cliente HTTP tratava falha de rede (status 0) como sucesso; corrigido. Pendente: 👤 ZAP na homologação, conta de e-mail (opcional), `VITE_API_URL=/` e `API_ORIGEM` na Vercel |
| 17/11/2026 | Fase 29 | Auditoria: gatilho por tabela no banco (antes → depois na mesma transação, contexto por `SET LOCAL` no começo de toda transação, CPF mascarado, sem senha), leituras sensíveis gravadas antes da resposta, Configurações → Auditoria com filtros e CSV, histórico de acesso no paciente, relatório ao titular (imprimir/PDF), selo diário com cadeia de hash e conferência mensal. API 390 testes (97,8%), domínio 244 (96,5%), app 591 (91,6%); e2e modo API 23 + 1 pulado, navegador 139; 1 milhão de registros: consulta por paciente < 1 s; pacote 156,4 kB / 147,7 kB. Pendente: 👤 prazo de guarda com o jurídico |
| 03/12/2026 | Fase 30 | Criptografia de campo (AES-256-GCM determinístico, índice cego para busca e unicidade, chave aberta pelo Cloud KMS; CPF, telefone e e-mail de pacientes e médicos), migração que cifra o que existe, cabeçalhos de segurança na API e no app (CSP estrito no `vercel.json`, conferido no e2e), TLS obrigatório com o banco, rotina `copia` (exportação diária com alerta), conferência de restauração (ensaio local ~1 s), minutas da política de guarda e do plano de incidente. Achados: a retenção A15 apagaria o prontuário (desligada na produção, BL-04.5); o zod 4 usava `new Function` (modo `jitless`); o gatilho da auditoria comparava valores mascarados (corrigido na `0006`); a busca por parte do CPF/telefone deixa de existir no modo API. API 410 testes (97,7%), domínio 244 (96,5%), app 594 (91,6%); e2e modo API 24 + 1 pulado, navegador 140; pacote 156,4 kB / 147,7 kB (sem mudança). Pendente: 👤 KMS, bucket das cópias, restauração no Cloud SQL, jurídico, `testssl.sh` |
| 04/12/2026 | Encerramento 1 | Versão 2.0.0 (`release/2.0.0`, sobre a Fase 30): versão nos 4 pacotes, README ("Ambientes, login e LGPD"), `docs/RELEASE_2.0.0.md`, linha de base e lições. Achado: o workflow de publicação não tinha a produção, e com `SEMEAR=se-vazio` o contêiner de produção não subiria (a semeadura recusa `producao` e o `&&` para tudo). Corrigido: `producao` manual, só de tag `v*`, com aprovação do ambiente e `SEMEAR=nao`; seção 9 do `PUBLICACAO.md` com a **lista de liberação dos dados reais**. `actionlint` instalado e verde (inclusive a mudança da Fase 30). O painel da especificação estava todo ⬜ desde a Fase 22: atualizado. Checklist da Onda 1: 4 de 9 ✅, o resto depende de você |
| 04/12/2026 | Fase 31 | Agenda por dia da semana e bloqueios (BL-10): horários em 7 dias × até 3 janelas no cadastro do médico (migração `0007` e v3 do navegador, conferidas contra o domínio nos 8 médicos de exemplo), A19 (janelas − bloqueios − consultas), bloqueios de um médico ou do hospital todo nos dois modos (7 rotas, `medicos.editar`, auditoria), consultas a reagendar com o selo "Em bloqueio" e o aviso na agenda, encurtar e desfazer (as consultas voltam sozinhas: "atingida" é calculado). D36 seguida como recomendada. 1º commit: a CI da `main` estava vermelha desde a 2.0.0 (o ensaio de restauração chamava o `pg_dump` 16 por um caminho que o runner não tem). Achados: (1) a tag `v2.0.0` aponta para o merge da Fase 30 (👤 mover para `4882936`); (2) a trilha da auditoria não era limpa entre os e2e do modo API: um cenário novo mudou a ordem e empurrou a leitura esperada para fora da 1ª página (o `reiniciar` de teste passa a limpar a trilha); (3) o pacote inicial subiu 4,0 kB na 1ª medição: o Painel puxava o serviço e os textos dos bloqueios por `useDados` e por um utilitário com texto — hooks e textos separados, ficou em +1,2 kB (157,6 kB; 149,2 kB no modo API). Domínio 263 testes (96,3%), app 607 (91,6%), API 422 (97,8%), contrato 61; e2e navegador 143, API 25 + 1 pulado. Desvios: horários no cadastro do médico (não numa tabela); feriado como bloqueio do hospital todo (Configurações → Feriados na 38.4.1); aviso no Painel fica para a BL-44.1 |
| 04/12/2026 | Fase 32 | Pacientes sem CPF (BL-13): um documento principal por paciente (D37 seguida como recomendada) — CPF, CNS (dígito), passaporte (país), RNE/CRNM ou sem documento (recém-nascido, não identificado, outro); R-ID1 por tipo + número, com o número cifrado e o índice cego "tipo:número" (migração `0008`, restrição de uma identificação só); recém-nascido a partir da mãe; "Cadastrar como não identificado" na emergência; A20 (documento igual ou nome ≥ 85% com o mesmo nascimento, sem gêmeos); união nos dois modos com a regra no domínio (`executarUniao`), página de comparação e permissão `pacientes.unir`. 1º commit: a CI da `main` vermelha de novo (runner 26.04 sem o cliente do PostgreSQL 16: job da API em `ubuntu-24.04`) e o cenário 11 no modo API (menu pelo teclado). Achados: (1) o esquema validado duas vezes (tela → serviço → API) voltava ao CPF sem o campo `identificacao`: o tipo passou a ser deduzido dos dados; (2) o pacote inicial subiu 2,2 kB na 1ª medição (as listas puxavam as regras dos documentos): o mínimo foi para `utils/identificacao.ts`, ficou em +1,4 kB (159,4 kB; 150,1 kB no modo API; a Onda 2 já usou +3,0 dos +5 kB). Domínio 307 testes (96,9%), app 630 (91,6%), API 439 (98,0%), contrato 61; e2e navegador 148, API 26 + 1 pulado. Desvios: um documento, não vários; sem a tabela `documentos_paciente`; sem a certidão como tipo; RN para qualquer paciente ativa |
| 04/12/2026 | Fase 33 | Alergias estruturadas (BL-18): D38 seguida como recomendada — lista no paciente (JSONB, migração `0009`: lista, "sem alergias conhecidas" e revisão), sem as tabelas `substancias`/`alergias_paciente`; catálogo estático de princípios ativos, classes, contrastes, látex e alimentos (👤 farmácia valida); R-AL1 por código ou nome sem acento; "sem alergias" só com a lista vazia (R-AL2); inativar com motivo, no histórico; o texto antigo fica até a revisão pela tela, com sugestões por parte do texto (R-AL3), o selo "Alergia não revisada" e a lista `/pacientes/alergias-a-revisar`; A18 por código de substância e classe, a mais grave vence, não codificados e texto não revisado pela A10; anafilaxia pede o segundo profissional; permissões novas `alergias.inativar` e `alergias.revisar` (Enfermagem, Médico). Achados: (1) os códigos das falhas em snake_case (i18n); (2) o cartão virou "Alergias do paciente" (dois "Alergias" na página); (3) a situação das alergias num módulo leve, o catálogo e a A18 sob demanda: +1,0 kB (160,4 kB; 150,5 kB no modo API; a Onda 2 já usou +4,0 dos +5 kB). Domínio 322 testes (96,9%), app 642 (91,6%), API 446 (98,0%), contrato 61; e2e navegador 151, API 27 + 1 pulado. Desvios: JSONB no paciente; catálogo estático; sem migração por SQL; o formulário não edita alergias; sem registro pela farmácia; segundo profissional por nome |
| 05/12/2026 | Fase 34 | Estrutura hospitalar editável (BL-30): D39 seguida como recomendada — setores cadastrados (migração `0010`: tabela `setores` com os 4 de antes e os mesmos ids, chave estrangeira dos leitos, `desativacao`, trilha), sem a tabela `quartos` (o "Novo quarto" cria N leitos com o mesmo quarto, códigos sugeridos e editáveis); R-ES1 (código não muda depois do uso) e R-ES2 (só livre ou bloqueado; setor sem leito ativo) como na especificação; status `desativado` fora do mapa, dos compatíveis e da ocupação; INV-11; tela `/leitos/estrutura` (todos veem; `estrutura.editar` para NIR, Gestão e Administrador); mapa, seletor, internar, pedidos, emergência e indicadores lendo os setores cadastrados (a observação pelo tipo). Achados: (1) só no build do modo API, os diálogos e textos da estrutura num pacote que importava o do módulo de leitos (ciclo, textos vazios, "Algo deu errado"): a estrutura entrou no pacote do módulo e as listas foram para o esquema; (2) os compatíveis listavam o desativado; (3) a semeadura colidia com os setores da migração. Pacote 160,7 kB (+0,3; 150,7 kB no modo API; a Onda 2 já usou +4,3 dos +5 kB). Domínio 333 testes (97,5%), app 651 (91,7%), API 453 (98,1%), contrato 61; e2e navegador 154, API 28 + 1 pulado. Desvios: sem `quartos`; tela em Gestão de leitos; sem sexo do setor; reativa como livre; o leito não muda de setor; departamentos fixos |
| 07/12/2026 | Fase 35 | CID-10 (BL-23): D40 seguida como recomendada — tabela do DATASUS (CSV 2008, 22 capítulos, 275 grupos, 14.233 códigos, 12.451 escolhíveis) embutida no domínio e versionada no banco (migração `0011`: `cid10`, capítulos, grupos e versões, só leitura para o papel da aplicação; `garantirCid10` no `migrar`; CLI `cid10:importar`, o que sai fica `vigente=false`); busca por código ou descrição sem acento (< 200 ms, 20 resultados); diagnóstico `{principal, secundários}` com a descrição gravada, em internações, solicitações e atendimentos; R-CID1: obrigatório em toda alta, na transferência e no pedido de leito da emergência, opcional ao internar (vem da solicitação), editar, eletiva e alta/óbito da emergência; regras de escolhível, asterisco e sexo; evento `diagnostico_alterado` e "CID …" nos eventos da emergência. Achados: (1) sem CID informado o serviço pedia a tabela (carga à toa): só a pede com principal; (2) a carga da tabela na subida da API derrubava o servidor sem banco: carga com nova tentativa na requisição; (3) os códigos das falhas em `cid_*` (i18n). Pacote 160,7 kB (sem mudança; 150,8 kB no modo API, +0,1; a Onda 2 segue em +4,3 dos +5 kB); a tabela é um pedaço sob demanda. Domínio 346 testes (97,5%), app 659 (91,9%), API 462 (98,1%), contrato 61; e2e navegador 155, API 29 + 1 pulado. Desvios: fonte 2008 (👤 confirmar); CID no pedido de leito (E6) como desfecho "internação"; opcional em L1, L7, L9 e alta/óbito da emergência; regras de asterisco e sexo; tabela não auditada; versão lida na subida da API (reiniciar depois de importar); numeração L6/E7/E8 do plano = L3/E5/E6 do sistema |
| 07/12/2026 | Fase 36 | Relatórios gerenciais (BL-40): D41 seguida como recomendada — cinco relatórios (leitos, emergência, farmácia, agenda, diagnósticos) gerados por uma função só do domínio, no navegador e na API (`GET /relatorios/:tipo`), com resumo, tabelas e gráfico de barras simples; R-RL1: as funções de ocupação, permanência, giro e espera por cor saíram das cópias da web e da API para `utils/indicadores-operacionais` e são as mesmas do Painel; R-RL3: período de até 12 meses (E-01 acima disso, data futura ou invertida); exportação CSV (BOM, `;`), XLSX e PDF escritos sem dependência, registrada na auditoria no modo API; D41: `relatorios.ver` (Administrador, Gestão) e `relatorios.farmacia` (+ Farmácia); menu "Relatórios". Achados: (1) agrupamentos com cópia do array (O(n²)) na média de espera do Painel e nos relatórios: com um ano de dados passava de segundos; (2) os dados de exemplo não tinham CID: as internações e atendimentos encerrados ganharam o CID do motivo ou da queixa; (3) o histórico das higienizações não é guardado (BL-37 novo). Pacote 161,2 kB (+0,5; 151,2 kB no modo API, +0,4; **a Onda 2 já usou +4,8 dos +5 kB**). Domínio 393 testes (97,8%), app 670 (91,8%), API 471 (98,1%), contrato 61; e2e navegador 164, API 30 + 1 pulado. Desvios: sem paginação; sem geração em segundo plano; higienização só a em andamento; nenhum relatório com dado de paciente; o livro de controlados continua na Farmácia |
| 07/12/2026 | Fase 37 | Notificações no sino (BL-44): D42 seguida como recomendada — **derivadas** da situação de agora (nada gravado por notificação): os alertas A12 (agora no domínio, a mesma função do Painel), os pedidos de leito pendentes, o estoque baixo ou zerado, os lotes vencidos com saldo e as consultas em período bloqueado; chave estável por situação; sem dado clínico no texto; cada grupo vai para os perfis da D42 (o Administrador não recebe); migração `0012` só com as leituras (por usuário, 90 dias) e as preferências; `GET /notificacoes`, `POST /notificacoes/lidas`, `GET/PUT /notificacoes/preferencias`; sino com o número no nome, painel acessível, `/notificacoes` com filtro e preferências; atualização a cada 30 s. Achados: (1) o sino, carregado à parte, separava do pacote inicial os módulos que usava em comum (+1,1 kB): o sino passou a importar menos e, no modo navegador, as funções pequenas do domínio da primeira tela foram para um arquivo só (`dominio-base`) — o pacote **caiu 1,0 kB** (160,2 kB; 151,3 kB no modo API, +0,1); (2) o conteúdo do painel fechado aparecia nas buscas por texto dos testes de outras telas: o painel só tem conteúdo aberto; (3) axe: o número do sino em contraste baixo no tema escuro e "9+" fora do nome do botão. Domínio 404 testes (97,4%), app 676 (91,9%), API 478 (98,1%), contrato 61; e2e navegador 169, API 31 + 1 pulado. Desvios: sem a tabela `notificacoes`; sem "relatório pronto" (os relatórios saem na hora); preferências em `/notificacoes`; Administrador sem avisos; leitura sai quando a situação se resolve |
| 08/12/2026 | Fase 38 | Tela de Configurações (BL-50): D43 seguida como recomendada — 18 parâmetros (agenda, emergência, leitos, farmácia) com padrão em `limites.ts`, faixa e unidade em `config/parametros.ts`; as regras do domínio, do navegador e da API leem o valor em vigor na hora (R-CF2: o prazo de uma triagem fica gravado); migração `0013` (`parametros` com trilha da auditoria e `parametros_historico`); `GET /parametros` (qualquer sessão), `PUT /parametros` (Administrador; 422 fora da faixa ou da ordem dos tempos-alvo, 412 se outro mudou antes), `GET /parametros/historico` (Administrador e Gestão); cache de 30 s na API; Configurações com as abas Parâmetros, Histórico, Feriados, Usuários e Auditoria e o atalho para a Estrutura. Achados: (1) o registro inteiro entrava no pacote inicial pela agenda (+1,4 kB, acima do teto): separado em `registro-parametros.ts` (só padrões e leitura, junto do `dominio-base`) — pacote 160,8 kB (+0,6) e 152,1 kB no modo API (+0,8); (2) o reinício do e2e no modo API não apagava as notificações lidas e o cenário 17 falhava na segunda rodada: agora apaga; (3) os campos numéricos ocupavam a largura toda. Domínio 416 testes (97,5%), app 684 (92,0%), API 484 (98,2%), contrato 61; e2e navegador 174 + 1 pulado, API 33 + 1 pulado. Desvios: retenção, grupo Segurança e duração ficam para o BL-38; a tela do navegador no modo API recarrega os parâmetros ao abrir o app (o servidor é quem confere) |
| 11/12/2026 | Fase 39 | Meu perfil (BL-51): sem decisão própria (D29/D30) — dados (nome de exibição, telefone cifrado; nome e e-mail só pelo Administrador) e foto (até 1 MB, reduzida a 256 px no navegador, conferida pelos bytes, fora da trilha), senha (confere a atual, R-AU1, R-AU3; encerra as outras sessões), MFA (ativar, trocar com segredo pendente, códigos novos, desligar se o perfil não exigir), sessões abertas com o dispositivo, preferências (tema, página inicial, densidade, idioma) na conta e avisos; migração `0014`; 13 rotas `/perfil`. Achados: (1) o MFA ligado por conta própria não era pedido ao entrar (só o exigido pelo perfil): agora é; (2) as preferências no pacote inicial passavam do teto (+0,9 kB): aplicadas por um módulo sob demanda, a densidade inline e as máscaras no `dominio-base` — pacote 161,3 kB (+0,5; **a Onda 2 está em +4,9 dos +5 kB**), 152,7 kB no modo API (+0,6); (3) a conta sem tema escolhido apagava o tema do cabeçalho no primeiro acesso; (4) as sessões das contas de demonstração se acumulavam entre os e2e do modo API; (5) as iniciais do avatar pegavam "(" de "(demonstração)". Domínio 434 testes (97,5%), app 702 (91,9%), API 493 (98,2%), contrato 61; e2e navegador 175 + 2 pulados, API 35 + 1 pulado. Desvios: foto em tabela própria; segredo novo pendente em `mfa_pendentes`; sem grupo Segurança nem idiomas (BL-38, BL-52) |
| 11/12/2026 | Fase 40 | Campo de data próprio (BL-17): D44 seguida como recomendada — `EntradaData` (`dd/mm/aaaa`), `EntradaHora` (`hh:mm`, 24 h) e `EntradaDataHora` com o mesmo valor dos campos nativos; máscara só com números (o formato interno colado também vale, por isso os testes e o e2e com `fill('2026-11-16')` continuam); calendário em diálogo no padrão WAI-ARIA, carregado sob demanda, em posição fixa (não é cortado dentro de um diálogo) e com Esc e Tab só dele; wrappers do react-hook-form; 19 arquivos trocados, inclusive os `type="time"` (AM/PM em inglês). Achados: (1) o calendário dentro de um diálogo: o Esc fechava o diálogo e o Tab levava o foco para fora — o calendário trata as duas teclas antes; (2) clicar num dia fora da faixa deixava o foco nele; (3) o título do mês quebrava em duas linhas no celular. Pacote 161,4 kB (+0,1, só CSS; **a Onda 2 fecha em +5,0 dos +5 kB**), 152,8 kB no modo API (+0,1). Domínio 458 testes (97,6%), app 710 (92,1%), API 493 (98,2%), contrato 61; e2e navegador 176 + 2 pulados, API 36 + 1 pulado. Desvios: campos de hora também trocados; filtros só mudam com a data completa; 👤 Safari e Firefox |
| 11/12/2026 | Encerramento 2 | Versão 2.3.0 (`release/2.3.0`, sobre a `main` com as Fases 31–40 mescladas): versão nos 4 pacotes e no OpenAPI, README (funções da Onda 2, rotas "Gestão e conta", números, andamento), `docs/RELEASE_2.3.0.md` com as notas da 2.1, 2.2 e 2.3, linha de base e lições. **Achado:** a CI da `main` estava vermelha desde o merge da Fase 38 — (1) o axe do cenário 19 media o contraste no meio da transição de cor ao trocar o tema (falhou nos PRs e na `main` das Fases 39 e 40; aqui não aparecia nem com a CPU 10× mais lenta; reproduzido congelando as transições no meio): os e2e esperam as transições de CSS antes do axe (`semTransicoes`, nos 4 arquivos com axe); (2) a 1ª abertura da Estrutura passava dos 4 s com a cobertura (`main` das Fases 38 e 39): espera de 15 s; (3) a falha da `main` depois da Fase 40 foi o Docker Hub com 500. Tags: `v2.1.0` no último commit da Fase 33 (`7b93b7f`, que entrou na `main` com a Fase 34), `v2.2.0` no merge da Fase 36 (`e8dbc6e`). Checklist da Onda 2: 7 de 8 ✅. Números finais: domínio 458 testes (97,6%), app 710 (92,1%), API 493 (98,2%), contrato 61; e2e navegador 176 + 2 pulados, API 36 + 1 pulado (com a correção, cenário 19 verde nos dois); pacote 161,4 kB / 152,8 kB (sem mudança). Lighthouse e p95 não medidos de novo (o Lighthouse foi bloqueado nesta sessão; o script do k6 é anterior ao login). Novo item BL-62 (carga com login) |
| 12/12/2026 | Fase 41 | Proteger a `main` (BL-61): regra pronta como ruleset em `.github/rulesets/main.json` (PR, check `verificacoes` com a branch atualizada, conversas resolvidas, sem force-push nem exclusão, só merge commit, sem exceções), modelo de PR com a Definição de pronto, `docs/REVISAO_PR.md` (aplicar, conferir, ordem, prévia) e o teste que liga a regra ao job agregado (18 testes; conferido quebrando o workflow e a regra). Desvio: 0 aprovações enquanto houver uma pessoa. Achados: (1) a `release/2.3.0` não foi enviada e a tag `v2.3.0` foi criada em `7f950d0` (merge da Fase 40, versão 2.0.0, `main` vermelha): mover depois do merge; a `v2.0.0` já está em `4882936`; (2) a `main` não tinha regra nenhuma; daqui o GitHub recusa ler ou mudar a proteção (403), por isso a regra fica para você aplicar; (3) as prévias da Vercel aparecem em todo PR, mas sem variáveis rodam no modo navegador (41.3.1 depende de 27.2.1). (4) teste instável na cobertura do app (`auditoria.paginas`: a seção do histórico aparecia antes da chamada à trilha): espera a chamada. Domínio 458 testes (97,6%), app 728 (92,1%), API 493 (98,2%), contrato 61; e2e navegador 176 + 2 pulados, API 36 + 1 pulado; pacote 161,4 kB / 152,8 kB (sem mudança); sem tela nova (sem capturas nem axe) |
| 12/12/2026 | Fase 42 | Tempo real (BL-06): D45 seguida como recomendada — SSE em `GET /api/v1/eventos` alimentado por `LISTEN/NOTIFY` (gatilho `medicore_avisar` nas 15 tabelas das telas, migração `0015`); eventos só com coleção, id e versão (R-TR1), filtrados pela leitura de cada coleção; histórico por instância para `Last-Event-ID`/`?desde=`; ping, sessão conferida sem renovar, `renovar` aos 240 s; no app, reconexão crescente, consulta de 30 s só de reserva, faixa "Reconectando…" depois de 10 s, aviso sonoro opcional (`somAlertas`, desligado). Achados: (1) o Cloud Run conta cada conexão SSE na concorrência (padrão 80): workflow com `--concurrency 400` e `--timeout 300` explícito; (2) o Cloud Run e a Vercel cortam em 300 s: a API renova aos 240 s; (3) com o canal, o sino perderia as notificações por prazo no modo API: relógio de 30 s nos dois modos; (4) **a inatividade de 30 min nunca expira com o app aberto** (a recarga automática renova a sessão desde a Fase 28) → BL-63. (5) com o canal, as variantes "sem aviso" dos cenários 4 e 8 passaram a ser avisadas no modo API: bloqueiam também o canal, e o cenário 4 "com aviso" deixou de ser pulado. Domínio 462 testes (97,6%), app 741 (92,2%), API 508 (98,2%), contrato 61; e2e navegador 176 + 6 pulados, API 41; pacote 161,8 kB (+0,4; a Onda 3 começa em 161,4, teto +5) e 153,8 kB no modo API (+1,0); capturas da faixa e da preferência em 375 e 1280, claro e escuro, conferidas; axe com a faixa aberta |
| 14/12/2026 | Fase 43 | Calendário (BL-11): D46 seguida como recomendada — visões semana (grade de 30 min como tabela, blocos com paciente e situação, arrastar para um horário livre e "Mover para…" pelo teclado, ambos pelo P10) e mês (contagem por dia, bloqueios e feriados, link para o dia), carregadas sob demanda; no celular, a semana vira a lista do dia. Achados: (1) a agenda para em 1.000 consultas e o mês passaria disso → rota `GET /consultas/contagem` (até 42 dias), mesma contagem nos dois modos; (2) a grade do médico varia (15–30 min): ao soltar, vale o primeiro horário livre da linha; (3) axe: `aria-label` diferente do texto visível nos blocos, dias do mês e botões de dia → nome pelo conteúdo; bloco cancelado esmaecido sem contraste → sem opacidade. Domínio 470 testes (97,6%), app 751 (92,3%), API 512 (98,2%), contrato 61; e2e navegador 181 + 6 pulados, API 46; pacote 161,4 kB (−0,4: a contagem do mês ficou num módulo à parte, `contagem-agenda`, e as visões em pedaços próprios) e 154,1 kB no modo API (+0,3); capturas da semana e do mês em 375 e 1280, claro e escuro, conferidas; 👤 NVDA |
| 14/12/2026 | Fase 44 | Encaixes e lista de espera (BL-12): D47 seguida como recomendada — encaixe como campo da consulta (`encaixe { justificativa }`, migração `0016`, `EXCLUDE` só para as da grade), fora da grade e sobre outra consulta, nunca num bloqueio (R-EN1), até `agenda.encaixesPorDia` por médico e dia (R-EN2, novo parâmetro, 2); lista de espera por médico ou departamento, com períodos e prioridade, sem pedido repetido (R-LE1), saída automática ao agendar e por pedido, vencimento calculado (`agenda.esperaValidadeDias`, 90); horários liberados por cancelamento ou reagendamento com a sugestão A25, aviso ao cancelar e notificação para a Recepção; nada é agendado sozinho. Achados: (1) o pacote inicial saltou 8,2 kB (o serviço de consultas puxava a lista de espera e, pelo `utils/autor`, os textos dos módulos operacionais): saída num módulo mínimo, textos-base, `dominio-base` → +0,9 kB; (2) a lista não recarregava (o hook não assinava a própria coleção), pego pelo teste de tela; (3) o evento de reagendamento não guarda o médico de antes → BL-64. Branch sobre a da Fase 43 (não mesclada). Domínio 481 testes (97,5%), app 771 (92,3%), API 524 (98,2%), contrato 61; e2e navegador 185 + 6 pulados, API 50; pacote 162,3 kB (+0,9; a Onda 3 em +0,9 de 5) e 154,8 kB no modo API (+0,7); capturas da lista, do diálogo e do encaixe em 375 e 1280, claro e escuro, conferidas; 👤 NVDA, merges e tag `v2.4.0` |
| 14/12/2026 | Fase 45 | Convênios e procedimentos (BL-14): D48 seguida como recomendada — operadoras com o registro na ANS (R-CV1, único) e planos (R-CV2, sem nome repetido) em Configurações → Convênios, para Administrador e Gestão (`convenios.editar`, desvio: a especificação diz só Administrador na BL-14.3 e 14.4); convênio do paciente pela lista (R-CV3; "Outra (não cadastrada)" mantém o texto livre, que fica "a revisar" com a sugestão por nome); TUSS versionada como o CID-10 (`tuss`, `tuss_versoes`, `tuss:importar` idempotente) com amostra de 4 códigos de consulta; procedimento na consulta com o padrão por tipo (`procedimentos_padrao`, Configurações → Procedimentos); autorização prévia por plano, "Aguardando autorização" na agenda e "Informar autorização"; migração `0017`. Operadoras de demonstração fictícias (`9999xx`). Achados: (1) a semeadura da API contava as operadoras sem gravá-las (pego pelo teste de semeadura); (2) o verificador de textos marcava a amostra TUSS (a pasta `dominio/src/dados` saiu da varredura); (3) pacote +1,5 kB (coleções e operadoras de demonstração; as regras carregam sob demanda). Novo BL-65 (revisão em lote do texto livre). Domínio 489 testes (96,6%), app 792 (92,4%), API 540 (98,2%), contrato 61; e2e navegador 189 + 6 pulados, API 54; pacote 163,8 kB (+1,5; a Onda 3 em +2,4 de 5) e 155,2 kB no modo API (+0,4); capturas de convênios, plano, procedimentos, paciente, formulário, detalhe e agenda em 375 e 1280, claro e escuro, conferidas; 👤 merge, operadoras e TUSS oficial do faturamento, NVDA |
| 14/12/2026 | Fase 46 | Lembretes (BL-15): D49 seguida como recomendada — consentimento por canal no cadastro com quando e quem, revogável (R-LB1); A26 (48 h e 24 h, a menor alcançada, sem repetir, 12 h entre dois, nada com menos de 2 h) só das 8h às 20h (R-LB2); tabela `lembretes` (migração `0018`, auditada, tempo real) com fila `FOR UPDATE SKIP LOCKED` e tentativas em 5, 30 e 120 min, a cada volta do relógio e do Scheduler; provedor por contrato neutro (`http`), simulado fora da produção, e-mail pelo Resend; texto sem motivo nem nome; retorno assinado (HMAC) e link público com token (hash no banco) para confirmar, cancelar (libera o horário para a lista de espera) ou sair; selo "Confirmada pelo paciente"; card de lembretes na consulta; "ligar para o paciente" no sino; faltas com e sem lembrete no relatório. Achados: (1) pacote +2,1 kB na 1ª medição (o serviço de pacientes puxava os lembretes) → módulo mínimo `consentimento-contato` no `dominio-base`, +0,5 kB; (2) não há cor "success" no tema (selo branco no escuro) → cor primária; (3) cenário 22 instável no modo API (menu fechado pela recarga) → reabre até abrir; (4) a resposta do paciente sem sessão saía como "Usuário de demonstração" → `autor` no contexto. Novo BL-66. Branch sobre a da Fase 45 (não mesclada). Domínio 502 testes (96,6%), app 802 (92,3%), API 555 (98,0%), contrato 61; e2e navegador 192 + 7 pulados, API 57 + 1 pulado; pacote 164,3 kB (+0,5; a Onda 3 em +2,9 de 5) e 155,6 kB no modo API (+0,4); capturas do formulário, do paciente, do link e da consulta em 375 e 1280, claro e escuro, conferidas; 👤 provedor, modelos, merges, tags, NVDA |
| 15/12/2026 | Fase 47 | Importação e exportação CSV (BL-16): D50 seguida como recomendada — modelos de pacientes e de médicos (o de medicamentos do plano virou o BL-67: a especificação fala só dos dois); a pré-visualização é do domínio e roda igual nos dois modos (mesmos esquemas do formulário, A20 contra o banco e dentro do arquivo, operadora e plano pelo nome); a gravação refaz a conferência na transação, com um ponto de salvamento por linha, e grava uma atividade por arquivo (não 5.000); 5.000 linhas conferidas e gravadas no teste da API. Exportar nas três listas com a nova ação `listas.exportar` (Administrador, Recepção, Gestão; desvio: a especificação diz "usuário com permissão") e `cadastros.importar` (só Administrador). Achados: (1) A20 com todas as linhas do arquivo é quadrático — só compara nomes de tamanho parecido (a distância de edição nunca é menor que a diferença de tamanho); (2) o CSV do Excel em português sai em Windows-1252: o navegador tenta UTF-8 e cai para ele; (3) o teste de contrato varre as rotas GET esperando JSON — as exportações ficaram de fora como as outras. Pacote inicial 164,7 kB (+0,4; Onda 3 em +3,3 de 5) | |
| 15/12/2026 | Fase 48 | **Bloqueada (🟥), por decisão sua.** Prescrição é a primeira fase clínica: pelo E2.5 e pelas Lições da Onda 2, não começa "aprovada como recomendada". Para destravar: 👤 indicar o médico, o enfermeiro e o farmacêutico validadores; registrar com eles a D51 (assinatura por login + confirmação ou ICP-Brasil, validade de 24 h, dose máxima); a farmácia validar o catálogo de substâncias (BL-18). Nenhum código escrito |
| 15/12/2026 | Fase 50 | Painel de chamada (BL-31): D53 seguida como recomendada — `/painel-chamada` fora do layout, com token de dispositivo (tabela `paineis_chamada`, migração `0019`; o link `#token` vira um cookie só das rotas do painel); chamada atual em destaque (número e sala, nunca o nome nem a cor), 4 anteriores, espera média e aguardando por cor (a conta do Painel); sala no "Chamar" (lista fixa → BL-68), no evento `chamado`; canal da Fase 42 só com os atendimentos (fluxo SSE extraído para `eventos/fluxo.ts`) e reserva de 10 s; revogar fecha a TV na hora; som depois de "Ativar o som". Achados: (1) o 401 da TV abria o diálogo de sessão; (2) a chave da chamada levava o id do atendimento; (3) chamada de relógio adiantado sumia; (4) em 375 px o número, a sala e os quadros passavam da tela; (5) a TV não aplicava o tema; (6) pacote +0,6 kB na 1ª medição (classes de tamanho) → 4 tamanhos, +0,5. Novos BL-68 e BL-69. Domínio 530 testes (96,0%), app 818 (92,2%), API 572 (97,9%), contrato 61; e2e navegador 195 + 9 pulados, API 61 + 2 pulados; pacote 165,2 kB (+0,5; a Onda 3 em +3,8 de 5) e 156,3 kB no modo API (+0,4); capturas da TV (1920 e 375), de Configurações (1280 e 375) e do "Chamar", claro e escuro, conferidas; 👤 leitura a 5 m e merges |
| 15/12/2026 | Fase 48 | Prescrição eletrônica e aprazamento (BL-21): **desbloqueada por você** — D51 decidida (login com senha e MFA, 24 h com renovação, dose acima da máxima com alerta e justificativa) e validadores = os papéis do plantão (o médico do plantão prescreve e assina; enfermagem e farmácia do plantão aprazam, checam e dispensam; na troca, o médico que entrou assume). Card "Prescrição médica" na internação (prescrever e assinar, renovar, assumir, suspender, aprazar), aba "Plano de cuidados" (`/leitos/aprazamento`, plantões 7h–19h e 19h–7h; administrado, não administrado, adiado; "se necessário"), dose atrasada > 1 h no sino da Enfermagem, dispensação pela prescrição (uma unidade por dose das 24 h; fora dela pede justificativa), dose máxima no catálogo (sem valores de partida); tabela `prescricoes` com JSONB (migração `0020`), permissões `prescricoes.prescrever` e `prescricoes.administrar`. Achados: (1) a retenção quebraria a prescrição (a internação sai 30 dias após a alta) → internação arquivada; (2) a conta de demonstração não tem senha → confirma na tela; (3) renovação e anterior no mesmo instante → desempate pela renovação; (4) o sino puxaria o catálogo de alergias → `prescricao-doses.ts`; (5) a semeadura da API sem a lista vazia. Desvios: uma tabela; prescrever é assinar; só pela internação (atendimento → BL-70); sem hora padrão por setor. Domínio 556 testes (96,2%), app 834 (92,0%), API 584 (97,9%), contrato 61; e2e navegador 196 + 9 pulados, API 62 + 2 pulados; pacote 165,5 kB (+0,3; a Onda 3 em +4,1 de 5) e 156,6 kB no modo API (+0,3); capturas do diálogo, do card, do plano, da dispensação e do catálogo em 1280 e 375, claro e escuro, conferidas; axe no diálogo e no plano; 👤 sessão de validação (48.V.1), merges, tag `v2.6.0`, NVDA |
| | | |
