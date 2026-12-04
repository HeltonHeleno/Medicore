# MediCore 2.0.0 — Dados no servidor, login, auditoria e criptografia

- **Branch:** `release/2.0.0`, sobre a `feat/fase-30-criptografia-backup`
- **Ordem para mesclar na `main`:** primeiro o PR da Fase 30, depois este, cada um só com o `verificacoes` verde
- **Planos:** `PLANO_MELHORIAS_MEDICORE.md` (especificação, Onda 1) e `PLANO_EXECUCAO_MELHORIAS.md` (tarefas, diário e lições), na raiz

A 2.0.0 fecha a **Onda 1**: tudo o que faltava para o MediCore guardar dados reais com segurança. O código está pronto e testado. **Os dados reais só entram depois da lista de liberação** (`docs/backend/PUBLICACAO.md`, seção 9.7), que depende da publicação no Google Cloud e da aprovação do jurídico.

## O que há de novo desde a 1.2.0

- **Integração contínua (Fase 22):**
  - todo PR e todo push na `main` passam por lint, formato, textos, tipos, testes com cobertura, pacote inicial e ponta a ponta;
  - o PR recebe um comentário com a diferença do pacote.
- **Monitoramento de erros (Fase 23):**
  - os erros do app e da API vão para o Sentry, sem nenhum dado pessoal;
  - a tela de erro mostra um código para o suporte.
- **Backend (Fases 24 a 27):**
  - monorepo com `apps/web`, `apps/api` e `packages/dominio`;
  - API Fastify com PostgreSQL 16, com as mesmas regras do navegador, numa transação;
  - restrições no banco: CPF e CRM únicos, uma internação ativa por leito, consultas que não se sobrepõem, estoque nunca negativo;
  - OpenAPI em `/api/v1/docs`;
  - rotinas do dia no servidor (invariantes, lote vencido);
  - publicação no Cloud Run com o Cloud SQL, em São Paulo.
- **Login e perfis (Fase 28):**
  - e-mail e senha, com segundo fator obrigatório para Administrador e Gestão;
  - convites e senha nova por link;
  - 7 perfis conferidos em toda rota da API;
  - o autor real em cada registro;
  - as telas escondem o que o perfil não pode fazer.
- **Auditoria (Fase 29):**
  - quem viu ou mudou cada registro, quando e de onde, com o antes → depois;
  - leituras sensíveis registradas;
  - **Configurações → Auditoria** com filtros e CSV;
  - histórico de acesso no paciente;
  - relatório ao titular dos dados;
  - cadeia de hash por dia.
- **Criptografia, backup e guarda (Fase 30):**
  - CPF, telefone e e-mail cifrados no banco, com a chave no Cloud KMS;
  - HSTS e CSP estrito no app e na API, e TLS obrigatório com o banco;
  - cópia diária fora da instância, com alerta, e conferência da restauração;
  - minutas da política de guarda e do plano de incidente.
- **Produção (Encerramento 1):**
  - o workflow publica a produção só a partir de uma tag `v*`, com aprovação no GitHub, e nunca semeia o banco;
  - o guia da produção, com a lista de liberação dos dados reais, está em `docs/backend/PUBLICACAO.md`, seção 9.

## Números

| Indicador                         | 1.2.0    | 2.0.0                                                             |
| --------------------------------- | -------- | ----------------------------------------------------------------- |
| Testes Vitest                     | 672      | **1.248** (app 594, domínio 244, API 410)                         |
| Testes Playwright, modo navegador | 139      | **140**                                                           |
| Testes Playwright, modo API       | —        | **24** + 1 pulado (cenários 1–10, login, auditoria, CSP)          |
| Cobertura de linhas               | 92,3%    | app **91,6%**, domínio **96,5%**, API **97,7%**                   |
| Pacote inicial (gzip)             | 153,6 kB | **156,4 kB** (+2,8 kB; teto da onda: +5 kB); 147,7 kB no modo API |
| Lighthouse do Painel              | 99       | **99** (modo API, Fase 27)                                        |
| p95 da API, 50 usuários (k6)      | —        | **35 ms** (meta: < 300 ms)                                        |
| Restauração do backup (ensaio)    | —        | **~1 s** no ensaio local (meta: < 4 h)                            |

## Atenção ao atualizar

- **Modo navegador continua igual.** Sem `VITE_API_URL`, o app guarda os dados no navegador e não pede login. Por isso, mesclar a 2.0.0 não muda a demonstração da Vercel enquanto a API não for publicada e ligada.
- **Antes de publicar a API desta versão:** crie a chave do KMS e o segredo de cada ambiente (`PUBLICACAO.md`, seção 3b). Sem eles, a API **não sobe** em homologação e demonstração, de propósito. Na primeira subida, o `migrar.js` cifra os dados que já existem.
- **Busca por CPF ou telefone, no modo API:** acha só pelo número **inteiro**. Nome, CRM e especialidade continuam com busca por trecho.
- **Retenção:** na produção, a retenção automática dos módulos não roda, porque o prontuário é guardado por 20 anos. Nos ambientes de dados fictícios, ela continua.
- **Escopo administrativo, não clínico:** o sistema não sugere diagnóstico, cor de risco, dose nem conduta.

## Pendências (dependem de você)

- Mesclar o PR da Fase 30 e este; criar a tag `v2.0.0` no merge deste PR:

  ```sh
  git checkout main && git pull
  git tag -a v2.0.0 -m "MediCore 2.0.0" && git push origin v2.0.0
  ```

- Google Cloud:
  - publicar homologação e demonstração (`PUBLICACAO.md`, seções 1 a 8);
  - montar a produção (seção 9);
  - cumprir a **lista de liberação** (seção 9.7).
- Vercel:
  - ligar os Deployment Checks;
  - `VITE_API_URL` e `API_ORIGEM` na demonstração;
  - um projeto novo para a produção.
- Sentry: projeto e chaves (Fase 23).
- Jurídico: política de guarda, plano de incidente, encarregado (DPO) e contratos de operador de dados.
- Testes manuais:
  - NVDA, termos, mensagens e duas abas (`docs/VERIFICACAO_MANUAL.md`);
  - ZAP e `testssl.sh` nos endereços publicados;
  - a sessão de uso com duas pessoas na demonstração (27.V.1).
- Aprovar as decisões da Onda 2 (D36–D44).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
