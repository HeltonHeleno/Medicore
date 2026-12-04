# Operação: backup, restauração, chaves e verificações de segurança

Fase 30 (BL-04, D33). Roteiros para o responsável técnico. Os comandos supõem o projeto e a região do `docs/backend/PUBLICACAO.md` (`PROJETO`, `REGIAO=southamerica-east1`, instância `medicore-hml` para homologação e demonstração; a produção tem projeto e instância próprios, com os mesmos passos).

## 1. Backup (BL-04.3)

Dois níveis, com objetivos diferentes:

| Nível                              | O que é                                                                                | Guarda  | Para quê                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------ |
| **PITR** do Cloud SQL              | backup diário automático + log de transações                                           | 7 dias  | voltar a qualquer minuto da última semana (erro humano, bug que gravou errado) |
| **Cópia diária fora da instância** | exportação SQL num bucket **de outro projeto**, em São Paulo, com bloqueio de retenção | 35 dias | perder a instância ou o projeto inteiro (conta comprometida, exclusão)         |

Perda máxima de dados: minutos (PITR). A cópia fora da instância cobre o pior caso.

### 1.1 PITR (uma vez por instância)

Já vem na criação da instância (`docs/backend/PUBLICACAO.md`, seção 2). Numa instância existente:

```sh
gcloud sql instances patch medicore-hml \
  --backup-start-time=05:00 --enable-point-in-time-recovery --retained-transaction-log-days=7
```

### 1.2 Bucket da cópia, em outro projeto (uma vez)

```sh
COPIAS=medicore-copias            # projeto só para as cópias (outra conta de faturamento é opcional)
BUCKET=gs://medicore-copias-hml   # um bucket por instância
gcloud projects create "$COPIAS"
gcloud storage buckets create "$BUCKET" --project="$COPIAS" --location="$REGIAO" \
  --uniform-bucket-level-access --public-access-prevention --retention-period=35d
# Apaga sozinho depois do prazo (o bloqueio impede antes).
printf '{"rule":[{"action":{"type":"Delete"},"condition":{"age":36}}]}' > /tmp/ciclo.json
gcloud storage buckets update "$BUCKET" --lifecycle-file=/tmp/ciclo.json
# A conta de serviço da instância grava (e só grava) no bucket.
SQL_SA="$(gcloud sql instances describe medicore-hml --project="$PROJETO" --format='value(serviceAccountEmailAddress)')"
gcloud storage buckets add-iam-policy-binding "$BUCKET" \
  --member="serviceAccount:$SQL_SA" --role=roles/storage.objectCreator
```

> **Bloqueio de retenção:** depois de conferir a primeira cópia, trave o prazo com `gcloud storage buckets update "$BUCKET" --lock-retention-period`. **É irreversível:** nem o dono do projeto apaga uma cópia antes de 35 dias.

### 1.3 A rotina `copia` (API)

A API pede a exportação todo dia, pela rotina `copia` (o mesmo Cloud Scheduler das outras rotinas, `PUBLICACAO.md` seção 6). Cada arquivo tem a data no nome (`gs://…/homologacao/2026-12-03.sql.gz`), porque com o bloqueio um arquivo não pode ser sobrescrito. No dia seguinte, a rotina confere se a exportação anterior terminou bem; se falhou ou não aconteceu, o erro vai para o Sentry (**alerta de falha**, D33).

```sh
# Papel que só exporta, para a conta de execução da API.
gcloud iam roles create medicoreExportarCopia --project="$PROJETO" \
  --title="MediCore: exportar a cópia diária" --permissions=cloudsql.instances.export
gcloud projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$EXEC" \
  --role="projects/$PROJETO/roles/medicoreExportarCopia"
```

No GitHub (Settings → Environments, em cada ambiente): `COPIA_BUCKET=gs://medicore-copias-hml`. A `CLOUDSQL_INSTANCIA` já existe. Sem `COPIA_BUCKET`, a rotina não roda (só o PITR).

### 1.4 Alertas do Cloud SQL

Além do alerta da rotina, um alerta do Cloud Monitoring para backup automático que falhar:

```sh
gcloud alpha monitoring policies create --project="$PROJETO" \
  --display-name="MediCore: backup do Cloud SQL falhou" \
  --condition-display-name="backup com erro" \
  --condition-filter='resource.type="cloudsql_database" AND log_name:"cloudaudit.googleapis.com%2Factivity" AND protoPayload.methodName="cloudsql.backupRuns.create" AND severity>=ERROR' \
  --notification-channels="<canal de e-mail do responsável>"
```

## 2. Restauração e o teste mensal (BL-04.4)

**Todo mês**, restaure a cópia mais recente num **ambiente isolado** e confira. Backup que não foi restaurado não está comprovado. Meta: **menos de 4 horas** do início ao "confere".

### 2.1 Antes: as contagens da origem

No dia da cópia que será restaurada (ou logo depois da exportação):

```sh
DATABASE_URL="$(gcloud secrets versions access latest --secret=medicore-homologacao-database-url)" \
  npm run backup:conferir -w @medicore/api -- --salvar contagens-2026-12.json
```

### 2.2 Restaurar num ambiente isolado

Uma instância **nova e temporária**, sem acesso pela internet e sem a API apontando para ela:

```sh
inicio=$(date +%s)
# a) Pela cópia do bucket (o caso "perdemos a instância"):
gcloud sql instances create medicore-restauracao --database-version=POSTGRES_16 --region="$REGIAO" \
  --tier=db-g1-small --ssl-mode=ENCRYPTED_ONLY --no-assign-ip --network=default
gcloud sql databases create medicore_homologacao --instance=medicore-restauracao
gcloud sql import sql medicore-restauracao "gs://medicore-copias-hml/homologacao/2026-12-03.sql.gz" \
  --database=medicore_homologacao
# b) Ou por PITR (o caso "voltar a um minuto"):
# gcloud sql instances clone medicore-hml medicore-restauracao --point-in-time="2026-12-03T10:00:00Z"
```

### 2.3 Conferir

Com a **mesma chave do KMS** (sem ela, os campos cifrados não abrem; a conferência acusa):

```sh
DATABASE_URL="postgres://…@localhost/medicore_homologacao?host=/cloudsql/$PROJETO:$REGIAO:medicore-restauracao" \
KMS_CHAVE="projects/$PROJETO/locations/$REGIAO/keyRings/medicore/cryptoKeys/dados-homologacao" \
CHAVE_DADOS_CIFRADA="$(gcloud secrets versions access latest --secret=medicore-homologacao-chave-dados-cifrada)" \
  npm run backup:conferir -w @medicore/api -- --esperado contagens-2026-12.json
echo "Tempo total: $(( ($(date +%s) - inicio) / 60 )) min"
```

A conferência (`apps/api/src/seguranca/conferir-restauracao.ts`) verifica:

1. as **contagens** de todas as tabelas, iguais às da origem;
2. as **invariantes A17**, as mesmas da rotina do dia;
3. a **cadeia de hash da auditoria** (BL-03.5);
4. que **a chave abre** os campos cifrados (amostra de pacientes e médicos).

Ela sai com código 1 se algo não conferir. Ao terminar, **apague a instância temporária** (`gcloud sql instances delete medicore-restauracao`) e registre o resultado abaixo.

### 2.4 Registro dos testes de restauração

| Data       | Origem                                         | Como                                                 | Contagens | Invariantes | Auditoria | Chave           | Tempo                                                        | Quem             |
| ---------- | ---------------------------------------------- | ---------------------------------------------------- | --------- | ----------- | --------- | --------------- | ------------------------------------------------------------ | ---------------- |
| 03/12/2026 | dados de exemplo (ensaio local, PostgreSQL 16) | `pg_dump` → `pg_restore` → `conferir-restauracao.js` | ✅ iguais | ✅ 0        | ✅        | ✅ 58 registros | **~1 s** (cópia 0,1 s, restauração 0,2 s, conferência 0,6 s) | Claude (Fase 30) |
|            | homologação (Cloud SQL)                        | cópia do bucket → instância temporária               |           |             |           |                 |                                                              | 👤               |

O ensaio também roda na CI (`apps/api/test/seguranca/restauracao.test.ts`). Ele prova que a conferência acusa um registro a menos, a trilha adulterada e a chave errada.

## 3. Chave dos campos cifrados (BL-04.2)

- **Onde está:** a chave de dados de cada ambiente fica no Secret Manager (`medicore-<ambiente>-chave-dados-cifrada`), **cifrada pela chave do Cloud KMS** (`keyRings/medicore/cryptoKeys/dados-<ambiente>`). Só a conta de execução da API pode abri-la (`roles/cloudkms.cryptoKeyDecrypter`).
- **O que é cifrado:** CPF, telefone e e-mail de pacientes; CPF e telefone do responsável; telefone do contato de emergência; telefone e e-mail de médicos. O e-mail dos usuários (o login da equipe) fica de fora: é buscado a cada entrada, e o disco do Cloud SQL já é cifrado.
- **Busca:** CPF e telefone são achados pelo valor **inteiro** (índice cego, HMAC). A busca por parte do número deixou de existir no modo API.
- **Perder a chave = perder os campos:** nunca destrua a versão da chave do KMS enquanto houver backup cifrado com ela. A destruição é agendada com 30 dias de prazo e pode ser desfeita nesse prazo.
- **Rotação da chave do KMS:** `gcloud kms keys update dados-<amb> --rotation-period=365d --next-rotation-time=…`. A chave de dados não muda (o KMS continua abrindo o texto cifrado com a versão antiga). Para trocar a chave de dados em si, é preciso cifrar tudo de novo, com uma versão `enc:v2:` (não implementado; abra uma tarefa se for preciso).
- **Revogar o acesso** (suspeita de vazamento da conta de execução): tire o papel da conta no KMS. Nenhuma instância nova consegue abrir a chave.

## 4. Verificação de TLS e cabeçalhos (BL-04.1, 30.F.1)

A cada publicação de produção e uma vez por mês:

```sh
APP=https://<endereço da Vercel>   API=https://<endereço do Cloud Run>
# Cabeçalhos do app e da API
curl -sI "$APP" | grep -iE 'strict-transport|content-security|x-content-type|x-frame|referrer|permissions'
curl -sI "$API/api/v1/saude" | grep -iE 'strict-transport|content-security|x-content-type|x-frame|referrer'
# TLS: só 1.2 e 1.3, sem cifras fracas
docker run --rm drwetter/testssl.sh --protocols --ciphers --headers "$APP"
docker run --rm drwetter/testssl.sh --protocols --ciphers "$API"
# HTTP vira HTTPS
curl -sI "http://${APP#https://}" | head -1
```

**Sem achado** significa:

- só TLS 1.2+ e nenhuma cifra fraca;
- os cabeçalhos HSTS, CSP, `nosniff`, `X-Frame-Options` e `Referrer-Policy` presentes nos dois;
- o endereço `http://` respondendo com redirecionamento para `https://`.

Os testes de ponta a ponta já conferem que o app funciona com o CSP do `vercel.json` (`e2e/cabecalhos.spec.ts`).
