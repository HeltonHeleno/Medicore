# Fase 30 — Criptografia, backup e guarda dos dados (BL-04)

- **Branch:** `feat/fase-30-criptografia-backup` (sobre a `main` com a Fase 29)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 30.0 a 30.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-04.1 a BL-04.6, D23, D33

## Resumo

Os dados ficam protegidos em trânsito, em repouso e contra perda. É a última fase antes de a produção receber dados reais (E1.2). O código está pronto. O que depende do Google Cloud e do jurídico está marcado com 👤.

### Em trânsito (BL-04.1)

- **API:** todas as respostas levam:
  - `Strict-Transport-Security` (2 anos);
  - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (a documentação `/docs` fica de fora);
  - `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` e `Cross-Origin-Resource-Policy: same-site`.
- **App (Vercel, `vercel.json`):**
  - HSTS com `preload`;
  - um **CSP estrito**: só scripts do próprio endereço e do script do tema, pelo hash dele; conexões só com o próprio endereço e o Sentry;
  - `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `Cross-Origin-Opener-Policy`.
- **Banco:**
  - a configuração **recusa subir** num ambiente publicado sem TLS com o banco (`host=/cloudsql/…` ou `sslmode=require`);
  - a instância nova nasce com `--ssl-mode=ENCRYPTED_ONLY`.

### Em repouso: campos cifrados (BL-04.2)

- **O que é cifrado:**
  - de pacientes: CPF, telefone, e-mail, CPF e telefone do responsável, telefone do contato de emergência;
  - de médicos: telefone e e-mail.
- **No banco:** o valor fica como `enc:v1:…`, com AES-256-GCM e o nome do campo como dado associado (um CPF copiado para o campo de telefone não abre).
- **Onde cifra:** na camada de conversão (`deLinha` e `paraGravar`), por onde todas as leituras e gravações já passavam. Os serviços não mudaram.
- **Cifra determinística:** o IV é um HMAC do campo e do valor. Assim:
  - o mesmo valor gera o mesmo texto cifrado;
  - a auditoria não registra "mudanças" falsas;
  - a unidade de trabalho da Fase 26 continua comparando antes → depois.
- **Busca e unicidade por índice cego:** colunas `cpf_hash`, `telefone_hash` e `email_hash` (HMAC do valor normalizado). Os índices únicos de CPF do paciente e de e-mail do médico passaram para elas.
- **Chaves:**
  - em homologação, demonstração e produção, uma chave de dados aberta na partida pelo **Cloud KMS** (envelope: `KMS_CHAVE` + `CHAVE_DADOS_CIFRADA`);
  - a produção **não aceita** chave em variável;
  - em desenvolvimento e testes, uma chave fixa e pública.
- **Dados que já existiam:** o `migrar.js` cifra e preenche os índices, em lotes, sem gerar trilha. Rodar de novo não muda nada.
- **Auditoria:**
  - o valor cifrado aparece como `(cifrado)`;
  - o gatilho compara o valor **antes** de mascarar (migração `0006`). Sem isso, trocar um telefone não aparecia na trilha.

### Backup (BL-04.3)

- **PITR de 7 dias** na criação da instância (`docs/backend/PUBLICACAO.md`).
- **Rotina `copia` na API:**
  - pede ao Cloud SQL, todo dia, a exportação para `gs://<bucket>/<ambiente>/<dia>.sql.gz`, num bucket de **outro projeto**;
  - confere se a de ontem terminou bem; falha ou ausência vira **alerta** no Sentry.
- Roteiro do bucket (bloqueio de retenção, 35 dias, ciclo de 36 dias), do papel mínimo e do alerta do Cloud Monitoring em `docs/OPERACAO.md`.

### Restauração (BL-04.4)

- **`npm run backup:conferir`** (`conferir-restauracao.ts`):
  - `--salvar` guarda as contagens da origem; `--esperado` confere a cópia restaurada;
  - ordem: contagens de todas as tabelas, chave (abre uma amostra cifrada), invariantes A17, cadeia de hash da auditoria;
  - sai com código 1 se algo não conferir.
- **Ensaio local feito:** `migrar` → `semear` → `pg_dump` → `pg_restore` → conferência. Tudo confere, em cerca de **1 s** (meta: < 4 h).
- O mesmo ensaio roda na CI e prova que a conferência acusa um registro a menos, a trilha adulterada e a chave errada.

### Guarda e incidente (BL-04.5, BL-04.6)

- **`docs/POLITICA_DADOS.md` (minuta):**
  - prontuário por no mínimo 20 anos do último registro (Lei 13.787/2018, art. 6º);
  - registro de incidentes por no mínimo 5 anos;
  - descarte registrado; direitos do titular.
- **A retenção A15 deixou de rodar na produção.** Ver "Achados".
- **`docs/PLANO_INCIDENTE.md` (minuta):**
  - quem chamar; conter (com os comandos); avaliar;
  - comunicar à ANPD e aos titulares em **3 dias úteis**, com complemento em 20 (Resolução CD/ANPD nº 15/2024);
  - registro por 5 anos; ensaio anual.

## Achados

1. **A retenção A15 apagaria o prontuário.** A rotina apaga internações e dispensações depois de 30 dias e atendimentos depois de 7. Esses prazos vieram do limite do armazenamento do navegador (D15). O prontuário tem guarda mínima de 20 anos. Na produção, a rotina fica desligada; nos ambientes de dados fictícios continua.
2. **O zod 4 testa `new Function` ao carregar**, e isso viola um CSP sem `unsafe-eval`. O e2e novo pegou o erro em `/leitos`. O `zod-sem-eval.ts` liga o modo `jitless` antes do primeiro import. Nada mudou no comportamento, e o CSP continua sem `eval`.
3. **O gatilho da auditoria comparava valores já mascarados**, então `(cifrado)` = `(cifrado)` e a troca de telefone sumia da trilha. Corrigido na migração `0006`: compara o valor cru e mascara só na saída.
4. **A busca por parte do CPF ou do telefone deixa de existir no modo API.** O índice cego só acha o valor inteiro. Nome, CRM e especialidade continuam com busca por trecho. O modo navegador não muda.

## Números

| Indicador                  | Fase 29                             | Fase 30                                                      |
| -------------------------- | ----------------------------------- | ------------------------------------------------------------ |
| Testes da API              | 390                                 | **410** (+ cifra, cópia, restauração)                        |
| Testes do domínio          | 244                                 | **244**                                                      |
| Testes do app              | 591                                 | **594** (+ CSP do `vercel.json`, zod sem `eval`)             |
| Cobertura (linhas)         | API 97,8%, domínio 96,5%, app 91,6% | API **97,7%**, domínio **96,5%**, app **91,6%**              |
| Playwright, modo API       | 23 + 1 pulado                       | **24 + 1 pulado** (+ cabeçalhos)                             |
| Playwright, modo navegador | 139                                 | **140 (+ cabeçalhos)**                                       |
| Pacote inicial (gzip)      | 156,4 kB navegador; 147,7 kB API    | **156,4 kB**; **147,7 kB**                                   |
| Restauração (ensaio local) | —                                   | **~1 s** (cópia 0,1 s, restauração 0,2 s, conferência 0,6 s) |

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck` (o YAML do workflow conferido com um parser; o `actionlint` não estava disponível)
- [x] Testes da API, do domínio e do app verdes, com as metas de cobertura
- [x] Um dump do banco não contém nenhum CPF, telefone ou e-mail em claro (teste)
- [x] Busca e unicidade por CPF, telefone e e-mail continuam funcionando (teste de paridade)
- [x] Restauração ensaiada e cronometrada; a conferência acusa as três falhas
- [x] e2e: o app abre 8 telas com o CSP do `vercel.json` sem nenhuma violação
- [ ] 👤 **30.0.1:** criar a chave no KMS, a chave de dados e o segredo (`PUBLICACAO.md`, seção 3b)
- [ ] 👤 **30.3.1:** projeto e bucket das cópias, bloqueio de retenção, papel `medicoreExportarCopia`, variável `COPIA_BUCKET`, alerta (`OPERACAO.md`, seção 1)
- [ ] 👤 **30.4.1:** primeiro teste de restauração no Cloud SQL, registrado em `OPERACAO.md`
- [ ] 👤 **30.5.1, 30.6.1:** aprovação do jurídico das duas minutas
- [ ] 👤 **30.F.1:** `testssl.sh` nos endereços publicados; CI verde e PR mesclado **depois** do `verificacoes` terminar

## Para o revisor

- **Ordem na publicação:** crie a chave do KMS e o segredo **antes** de publicar esta versão. Sem eles, a API não sobe em homologação e demonstração (de propósito). Na primeira execução, o `migrar.js` cifra os dados que já existem.
- **Por que não pgcrypto:** a chave ficaria no SQL e nos logs do banco. Na API, ela só existe na memória do processo.
- **E-mail dos usuários fora:** é o login, buscado a cada entrada. Cifrá-lo pediria um índice cego no caminho do login, sem ganho real, já que o disco do Cloud SQL já é cifrado.
- **Trocar a chave de dados** pede cifrar tudo de novo com `enc:v2:`. Isso não foi implementado. A rotação da chave do KMS funciona sem isso.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
