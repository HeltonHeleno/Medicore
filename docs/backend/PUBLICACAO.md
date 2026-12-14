# Publicação da API: homologação, demonstração e produção (Fase 27, BL-01.8; Encerramento 1)

> **Para quê:** é o passo a passo para colocar a API no ar no Google Cloud (D23: São Paulo) e ligar o app da Vercel nela. A configuração é feita **uma vez**, por quem tem acesso de dono ao projeto do Google Cloud e ao repositório. Depois disso, cada push na `main` publica a API sozinho (`.github/workflows/publicar-api.yml`).
>
> As seções 1 a 8 montam os ambientes com **dados fictícios** (D27, D28). A **produção** (dados reais, versão 2.0.0) tem projeto, instância, chave e app próprios: seção 9.

## Visão geral

| Ambiente     | Banco (Cloud SQL)       | API (Cloud Run)             | App (Vercel)                  | Dados                                                    |
| ------------ | ----------------------- | --------------------------- | ----------------------------- | -------------------------------------------------------- |
| Homologação  | `medicore_homologacao`  | `medicore-api-homologacao`  | Prévia de cada PR (Preview)   | dados de exemplo na primeira subida; ficam (para testar) |
| Demonstração | `medicore_demonstracao` | `medicore-api-demonstracao` | Endereço público (Production) | dados de exemplo, **restaurados todo dia de madrugada**  |
| Produção     | `medicore_producao`     | `medicore-api-producao`     | Projeto próprio na Vercel     | **reais**; o banco nasce vazio e nunca é semeado         |

- O contêiner migra o banco a cada subida (idempotente) e, num banco vazio, grava os dados de exemplo (`SEMEAR=se-vazio`; o script recusa produção).
- As rotinas do dia (retenção A15, lote vencido, invariantes A17 e, na demonstração, a restauração) são chamadas pelo **Cloud Scheduler**: o Cloud Run desliga as instâncias quando não há uso, e o relógio interno da API para junto (por isso `ROTINAS=nao` no Cloud Run). A tabela `rotinas` garante uma execução por dia.
- A API só aceita chamadas do navegador vindas dos endereços em `CORS_ORIGENS`.

## 1. Projeto, região e serviços (uma vez)

```sh
PROJETO=medicore-hml          # o nome que você escolher
REGIAO=southamerica-east1     # São Paulo (D23)
gcloud config set project "$PROJETO"
gcloud services enable run.googleapis.com sqladmin.googleapis.com secretmanager.googleapis.com \
  artifactregistry.googleapis.com cloudscheduler.googleapis.com iamcredentials.googleapis.com \
  cloudkms.googleapis.com
gcloud artifacts repositories create medicore --repository-format=docker --location="$REGIAO"
```

## 2. Banco: uma instância, dois bancos (27.0.1)

```sh
gcloud sql instances create medicore-hml --database-version=POSTGRES_16 --region="$REGIAO" \
  --edition=enterprise --tier=db-g1-small --storage-auto-increase \
  --ssl-mode=ENCRYPTED_ONLY \
  --backup-start-time=05:00 --enable-point-in-time-recovery --retained-transaction-log-days=7
gcloud sql users set-password postgres --instance=medicore-hml --prompt-for-password
for AMB in homologacao demonstracao; do
  gcloud sql databases create "medicore_$AMB" --instance=medicore-hml
done
```

Para cada banco, crie o dono das tabelas e o usuário da API (o papel `medicore_app` é criado pela migração 0001; crie-o antes para já dar o usuário a ele). Pelo Cloud SQL Studio ou `gcloud sql connect medicore-hml --user=postgres`:

```sql
-- em medicore_homologacao (repita em medicore_demonstracao com outros nomes e senhas)
CREATE ROLE medicore_app NOLOGIN;
CREATE ROLE medicore_hml_dono LOGIN PASSWORD '<senha forte>';
CREATE ROLE medicore_hml_api LOGIN PASSWORD '<outra senha forte>' IN ROLE medicore_app;
GRANT ALL ON SCHEMA public TO medicore_hml_dono;
ALTER DATABASE medicore_homologacao OWNER TO medicore_hml_dono;
```

## 3. Segredos (Secret Manager)

A conexão usa o soquete do Cloud SQL. O endereço precisa de um host qualquer (`localhost`) para ser uma URL válida; o `host=` da consulta é que vale:

```sh
INSTANCIA="$PROJETO:$REGIAO:medicore-hml"
for AMB in homologacao demonstracao; do
  printf 'postgres://<usuario_api>:<senha>@localhost/medicore_%s?host=/cloudsql/%s' "$AMB" "$INSTANCIA" \
    | gcloud secrets create "medicore-$AMB-database-url" --data-file=-
  printf 'postgres://<usuario_dono>:<senha>@localhost/medicore_%s?host=/cloudsql/%s' "$AMB" "$INSTANCIA" \
    | gcloud secrets create "medicore-$AMB-database-url-migracao" --data-file=-
  openssl rand -base64 48 | tr -d '\n' | gcloud secrets create "medicore-$AMB-rotinas-chave" --data-file=-
done
```

Fase 30: na instância, `--ssl-mode=ENCRYPTED_ONLY` recusa conexão sem TLS. O soquete do Cloud SQL já passa pelo túnel criptografado do conector. Fora dele, use `sslmode=verify-full`: a API não sobe num ambiente publicado sem uma das duas formas. Backup e restauração: `docs/OPERACAO.md`.

## 3b. Chave dos campos cifrados (Cloud KMS, Fase 30)

CPF, telefone e e-mail de pacientes e médicos ficam cifrados no banco (BL-04.2). A chave de dados (32 bytes) é gerada uma vez por ambiente e guardada **cifrada pela chave do Cloud KMS**; a API pede ao KMS para abri-la na subida. A chave do KMS nunca sai do KMS.

```sh
gcloud kms keyrings create medicore --location="$REGIAO"
for AMB in homologacao demonstracao; do
  gcloud kms keys create "dados-$AMB" --keyring=medicore --location="$REGIAO" --purpose=encryption
  # A chave de dados: gerada aqui, cifrada pelo KMS e guardada só cifrada (nunca em disco aberta).
  openssl rand 32 \
    | gcloud kms encrypt --key="dados-$AMB" --keyring=medicore --location="$REGIAO" \
        --plaintext-file=- --ciphertext-file=- \
    | base64 | tr -d '\n' \
    | gcloud secrets create "medicore-$AMB-chave-dados-cifrada" --data-file=-
done
```

Depois da seção 4 (que cria a conta de execução, `$EXEC`), dê a ela o papel de **abrir** (e só abrir) as chaves:

```sh
for AMB in homologacao demonstracao; do
  gcloud kms keys add-iam-policy-binding "dados-$AMB" --keyring=medicore --location="$REGIAO" \
    --member="serviceAccount:$EXEC" --role=roles/cloudkms.cryptoKeyDecrypter
done
```

O workflow passa `KMS_CHAVE` (montada a partir de `GCP_PROJETO` e `GCP_REGIAO`) e o segredo `CHAVE_DADOS_CIFRADA`. Na primeira subida com a Fase 30, o `migrar.js` cifra os dados que já existiam (idempotente).

> **Não apague a chave do KMS nem o segredo:** sem eles, os campos cifrados não abrem, inclusive nos backups. O KMS agenda a destruição com 30 dias de prazo; desfazer nesse prazo é possível (`gcloud kms keys versions restore`).

## 4. Contas de serviço e acesso do GitHub sem chave

```sh
# Quem roda a API: lê os segredos e conecta no Cloud SQL
gcloud iam service-accounts create medicore-api-execucao
EXEC="medicore-api-execucao@$PROJETO.iam.gserviceaccount.com"
gcloud projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$EXEC" --role=roles/cloudsql.client
gcloud projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$EXEC" --role=roles/secretmanager.secretAccessor

# Quem publica (o GitHub Actions)
gcloud iam service-accounts create medicore-publicacao
PUB="medicore-publicacao@$PROJETO.iam.gserviceaccount.com"
for PAPEL in roles/run.admin roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$PUB" --role="$PAPEL"
done
gcloud iam service-accounts add-iam-policy-binding "$EXEC" --member="serviceAccount:$PUB" --role=roles/iam.serviceAccountUser

# Workload Identity Federation: só o repositório HeltonHeleno/medicore entra
gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc github --location=global \
  --workload-identity-pool=github --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping='google.subject=assertion.sub,attribute.repository=assertion.repository' \
  --attribute-condition="assertion.repository == 'HeltonHeleno/medicore'"
NUMERO="$(gcloud projects describe "$PROJETO" --format='value(projectNumber)')"
gcloud iam service-accounts add-iam-policy-binding "$PUB" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMERO/locations/global/workloadIdentityPools/github/attribute.repository/HeltonHeleno/medicore"
```

## 5. Variáveis no GitHub (Settings → Environments)

Crie os ambientes `homologacao` e `demonstracao` (na demonstração, vale ligar "Required reviewers"). Em cada um, as **variáveis** (não são segredos):

| Variável             | Valor                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GCP_PROJETO`        | o `$PROJETO`                                                                                                    |
| `GCP_REGIAO`         | `southamerica-east1`                                                                                            |
| `GCP_WIF_PROVEDOR`   | `projects/<NUMERO>/locations/global/workloadIdentityPools/github/providers/github`                              |
| `GCP_CONTA_SERVICO`  | o `$PUB`                                                                                                        |
| `GCP_CONTA_EXECUCAO` | o `$EXEC`                                                                                                       |
| `CLOUDSQL_INSTANCIA` | o `$INSTANCIA`                                                                                                  |
| `CORS_ORIGENS`       | homologação: `https://medicore-*-heltonhelenos-projects.vercel.app`; demonstração: o endereço público da Vercel |
| `APP_URL`            | Fase 28: o endereço do app, para os links dos e-mails (demonstração: o endereço público da Vercel)              |
| `EMAIL_PROVEDOR`     | Fase 28, opcional: `resend` para enviar convites e senhas novas por e-mail (vazio: o link aparece na tela)      |
| `EMAIL_REMETENTE`    | Fase 28, com o Resend: `MediCore <nao-responda@seu-dominio>` (domínio verificado no Resend)                     |

Com `EMAIL_PROVEDOR=resend`, crie também o segredo da chave (uma vez por ambiente):

```sh
printf '%s' 're_SUA_CHAVE' | gcloud secrets create "medicore-$AMB-resend-api-key" --data-file=-
gcloud secrets add-iam-policy-binding "medicore-$AMB-resend-api-key" \
  --member="serviceAccount:$EXEC" --role=roles/secretmanager.secretAccessor
```

Depois, rode o workflow **Publicar a API** pela aba Actions (homologação primeiro). O resumo da execução mostra o endereço da API.

## 6. Rotinas do dia: Cloud Scheduler (27.2.4)

```sh
for AMB in homologacao demonstracao; do
  URL="$(gcloud run services describe "medicore-api-$AMB" --region="$REGIAO" --format='value(status.url)')"
  CHAVE="$(gcloud secrets versions access latest --secret="medicore-$AMB-rotinas-chave")"
  # De madrugada (00:05) e, por segurança, a cada 15 min: a tabela `rotinas` deixa rodar uma vez por dia.
  gcloud scheduler jobs create http "medicore-rotinas-$AMB" --location="$REGIAO" \
    --schedule='5,20,35,50 * * * *' --time-zone='America/Sao_Paulo' \
    --uri="$URL/api/v1/rotinas/executar" --http-method=POST \
    --headers="X-Rotinas-Chave=$CHAVE" --attempt-deadline=300s
done
```

✔ No dia seguinte, em homologação: `select nome, ultimo_dia, resultado from rotinas;` mostra as três rotinas com o dia de hoje (e a `demonstracao`, no banco da demonstração).

## 7. App na Vercel

Desde a Fase 28 (login), o app chama a API **pelo próprio endereço**: `/api/*` é repassado ao Cloud Run pelo `middleware.ts` da raiz (Routing Middleware da Vercel). Assim o cookie da sessão é do próprio app (`SameSite=Lax`, primeira parte) e o navegador nem precisa de CORS.

Em **Project → Settings → Environment Variables**:

| Variável       | Production (demonstração)               | Preview (prévia de cada PR, 27.2.1)    |
| -------------- | --------------------------------------- | -------------------------------------- |
| `VITE_API_URL` | `/`                                     | `/`                                    |
| `API_ORIGEM`   | endereço da `medicore-api-demonstracao` | endereço da `medicore-api-homologacao` |

Sem `VITE_API_URL`, o app continua com os dados no navegador e sem login (como até a 1.2.0). Com ela, no primeiro acesso aparece o aviso "Os dados de exemplo agora ficam no servidor" (D27), o navegador deixa de guardar dados (só tema e preferências) e o sistema pede login.

## 7b. Tempo real (Fase 42)

O app abre `GET /api/v1/eventos` (Server-Sent Events) pelo mesmo `/api` da Vercel. Nada a criar;
só conferir os limites:

| Onde                        | Limite                                         | Como o MediCore lida                                                    |
| --------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------- |
| Cloud Run, tempo da conexão | `--timeout 300` (explícito no workflow)        | A API fecha cada conexão aos 240 s com `renovar`; o navegador reconecta |
| Cloud Run, concorrência     | `--concurrency 400` por instância (padrão: 80) | Cada aba aberta é uma conexão; 3 instâncias × 400 com folga             |
| API, conexões por instância | 1.000 (`MAXIMO_CONEXOES`)                      | Acima disso, 503; o navegador tenta de novo com espera crescente        |
| Vercel, Routing Middleware  | Duração máxima da função (300 s por padrão)    | Os mesmos 240 s; o repasse (`proxy-api.ts`) entrega o corpo em fluxo    |
| Cloud SQL, conexões         | +1 por instância da API (o `LISTEN`)           | Sem mudança no tamanho da instância                                     |

**Conferir depois de publicar:** abra a fila da emergência em dois navegadores com contas diferentes
e registre uma chegada num deles: ela aparece no outro em segundos. Se só aparecer depois de ~30 s,
o canal não está passando (a consulta de reserva é que trouxe): veja o log da API
(`Canal de eventos sem o banco`) e se a resposta de `/api/v1/eventos` chega como
`text/event-stream`.

## 7c. Lembretes de consulta (Fase 46)

Os lembretes (BL-15, D49) só saem com o **provedor contratado** (👤 46.0.1) e os **modelos de
mensagem aprovados** por ele (👤 46.0.2; o WhatsApp exige). Até lá, `LEMBRETES_PROVEDOR` fica vazio
e nada sai; o consentimento do paciente já é registrado no cadastro.

**Contrato com o provedor (neutro; um adaptador do provedor traduz, se ele não falar este):**

- **Envio:** a API faz `POST {LEMBRETES_URL}` com `Authorization: Bearer {LEMBRETES_TOKEN}` e o
  corpo `{ "canal": "whatsapp" | "sms", "para": "11987654321", "texto": "...", "referencia": "<id>" }`.
  A resposta 2xx traz `{ "id": "<id do provedor>" }`. O e-mail vai pelo Resend (Fase 28), se
  houver; senão, pelo mesmo provedor.
- **Retorno:** o provedor chama `POST /api/v1/lembretes/retorno` com
  `X-Medicore-Assinatura: sha256=<HMAC-SHA256 do corpo com LEMBRETES_RETORNO_SEGREDO, em hex>` e
  `{ "tipo": "status", "idProvedor": "...", "situacao": "entregue" | "lido" | "falhou" }` ou
  `{ "tipo": "resposta", "idProvedor": "...", "texto": "1" }`. Assinatura errada: 403. O retorno é
  idempotente (repetido ou atrasado não muda nada).
- **Quando:** a cada chamada do Cloud Scheduler (seção 6, a cada 15 min), só das 8h às 20h
  (R-LB2), 48 h e 24 h antes da consulta.

**Variáveis** (Environments do GitHub): `LEMBRETES_PROVEDOR=http`, `LEMBRETES_URL` e
`LEMBRETES_ENDERECO` (o endereço do hospital que vai na mensagem). **Segredos** (uma vez por
ambiente):

```sh
printf '%s' 'TOKEN_DO_PROVEDOR' | gcloud secrets create "medicore-$AMB-lembretes-token" --data-file=-
openssl rand -base64 48 | tr -d '\n' | gcloud secrets create "medicore-$AMB-lembretes-retorno" --data-file=-
for S in lembretes-token lembretes-retorno; do
  gcloud secrets add-iam-policy-binding "medicore-$AMB-$S" \
    --member="serviceAccount:$EXEC" --role=roles/secretmanager.secretAccessor
done
```

Passe o segredo do retorno ao provedor (ele assina com ele). `LEMBRETES_PROVEDOR=simulado` (caixa
em memória) só fora da produção: a API recusa subir com ele na produção.

✔ Em homologação: um paciente de teste com o seu celular, consentimento por SMS e uma consulta para
amanhã de manhã; na volta seguinte do Scheduler chega o SMS; responda `1` e a consulta mostra
"Confirmada pelo paciente".

## 8. Contas (Fase 28)

- **Demonstração e homologação:** a tela de login tem as **contas de demonstração** (um botão por perfil e a "equipe completa"). Elas não existem com `AMBIENTE=producao` (nem com `LOGIN_DEMONSTRACAO=nao`).
- **Primeiro administrador** (produção, ou para testar convites): com o banco sem usuários,

  ```sh
  DATABASE_URL="$(gcloud secrets versions access latest --secret="medicore-$AMB-database-url")" \
  APP_URL="https://seu-app" npm run acesso:primeiro-admin -w @medicore/api -- "Nome Completo" email@hospital.com
  ```

  O comando mostra o link do primeiro acesso (48 h, uso único). A pessoa define a senha e o segundo fator (obrigatório para Administrador). Depois disso, os convites saem da tela **Configurações → Usuários**.

## 9. Produção (Encerramento 1, versão 2.0.0)

> **Só depois** da lista de liberação no fim desta seção. Até lá, a produção pode existir, mas sem dados reais.

A produção fica **separada** dos ambientes de dados fictícios: outro projeto do Google Cloud, outra instância, outra chave do KMS e outro projeto na Vercel. Assim, ninguém com acesso à homologação ou à demonstração alcança dados reais, e um erro de configuração num ambiente não atinge o outro.

### 9.1 Projeto e banco

Repita as seções 1, 3, 3b e 4 num projeto novo (por exemplo `PROJETO=medicore-prd`), com `AMB=producao` no lugar do laço. A instância é diferente da de homologação: alta disponibilidade em duas zonas (D23), proteção contra exclusão e TLS obrigatório.

```sh
gcloud sql instances create medicore-prd --database-version=POSTGRES_16 --region="$REGIAO" \
  --edition=enterprise --tier=db-custom-2-7680 --availability-type=REGIONAL \
  --storage-auto-increase --deletion-protection --ssl-mode=ENCRYPTED_ONLY \
  --backup-start-time=05:00 --enable-point-in-time-recovery --retained-transaction-log-days=7
gcloud sql databases create medicore_producao --instance=medicore-prd
```

Os papéis do banco são os da seção 2 (`medicore_app`, dono e usuário da API), com senhas novas. **Não** rode a semeadura: ela recusa `AMBIENTE=producao`, e o workflow publica a produção com `SEMEAR=nao`.

Restrinja a entrada do GitHub neste projeto às **tags de versão** (na seção 4, troque a condição do provedor):

```sh
--attribute-mapping='google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref' \
--attribute-condition="assertion.repository == 'HeltonHeleno/medicore' && assertion.ref.startsWith('refs/tags/v')"
```

### 9.2 Backup e alertas

Antes do primeiro dado real, faça a seção 1 do `docs/OPERACAO.md` para a instância `medicore-prd`: bucket `gs://medicore-copias-prd` no projeto das cópias, bloqueio de retenção, papel `medicoreExportarCopia` e o alerta do Cloud Monitoring.

### 9.3 Ambiente `producao` no GitHub

Em **Settings → Environments**, crie `producao` com:

- **Required reviewers:** você (ou a Gestão de TI). Toda publicação da produção espera essa aprovação;
- **Deployment branches and tags:** só tags `v*`;
- as variáveis da seção 5 com os valores do projeto `medicore-prd`, mais `COPIA_BUCKET=gs://medicore-copias-prd` e, se quiser evitar a partida a frio, `MIN_INSTANCIAS=1` (custa uma instância ligada o tempo todo).

Para publicar: **Actions → Publicar a API → Run workflow**, em "Use workflow from" escolha a tag (por exemplo `v2.0.0`) e o ambiente `producao`. O workflow recusa a produção fora de uma tag `v*`.

### 9.4 Rotinas do dia

Como na seção 6, com `AMB=producao` e o projeto da produção. Na produção, rodam as invariantes, o selo da auditoria e a cópia; a retenção A15 **não roda** (ela apagaria o prontuário, `docs/POLITICA_DADOS.md`).

### 9.5 App na Vercel

Um **projeto novo** na Vercel (por exemplo `medicore-producao`), ligado ao mesmo repositório, com o domínio do hospital:

| Variável       | Production                          |
| -------------- | ----------------------------------- |
| `VITE_API_URL` | `/`                                 |
| `API_ORIGEM`   | endereço da `medicore-api-producao` |

Na produção, as contas de demonstração não existem e o login pede o segundo fator de Administrador e Gestão. O projeto `medicore` de hoje continua sendo a demonstração. Na API da produção, `CORS_ORIGENS` e `APP_URL` levam o domínio do hospital.

### 9.6 Primeiro administrador

Com o banco ainda sem usuários, rode o comando da seção 8 com os segredos da produção. Pelo Cloud SQL Auth Proxy, numa máquina da TI:

```sh
cloud-sql-proxy "medicore-prd:$REGIAO:medicore-prd" --port 6543 &
DATABASE_URL="postgres://<usuario_api>:<senha>@127.0.0.1:6543/medicore_producao" \
APP_URL="https://<domínio do hospital>" \
  npm run acesso:primeiro-admin -w @medicore/api -- "Nome Completo" email@hospital.com
```

A pessoa abre o link, define a senha e o segundo fator. Os outros usuários são convidados em **Configurações → Usuários**, cada um só com os perfis de que precisa.

### 9.7 Lista de liberação dos dados reais (E1.2)

Só cadastre o primeiro paciente real com **todos** os itens marcados:

- [ ] Política de guarda (`docs/POLITICA_DADOS.md`) e plano de incidente (`docs/PLANO_INCIDENTE.md`) aprovados pelo jurídico, com o encarregado (DPO) definido
- [ ] Contrato de operador de dados com o Google Cloud e a Vercel (RS-21)
- [ ] Produção publicada a partir da tag `v2.0.0`; `GET /api/v1/saude` responde 200
- [ ] Chave do KMS e segredo da produção criados; o log da subida mostra "chave dos campos cifrados carregada" com `chave: "kms"`
- [ ] Cópia do primeiro dia no bucket e um **teste de restauração** registrado em `docs/OPERACAO.md`
- [ ] `testssl.sh` e os cabeçalhos sem achado nos endereços da produção (`docs/OPERACAO.md`, seção 4)
- [ ] Sentry ligado na API e no app da produção (BL-05), com o alerta por e-mail
- [ ] Primeiro administrador entrou com o segundo fator; os perfis dos convidados conferidos
- [ ] A Vercel só publica com o `verificacoes` verde (Deployment Checks, 22.3.1)
- [ ] Fase 46: lembretes só com o contrato de operador de dados do provedor de mensagens assinado e os modelos aprovados (ou `LEMBRETES_PROVEDOR` vazio)

## Custos (ordem de grandeza)

- Cloud SQL `db-g1-small` com 10 GB: a maior parte do custo (a instância fica ligada).
- Produção: a instância regional (duas zonas) custa cerca do dobro de uma zonal do mesmo tamanho.
- Cloud Run com `min-instances 0`: só cobra enquanto atende; a primeira chamada depois de um tempo parado demora alguns segundos (partida a frio).
- Cloud Scheduler: até 3 tarefas grátis por conta.
