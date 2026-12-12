# Revisão por pull request e proteção da `main` (Fase 41, BL-61)

Desde a Fase 22, todo PR roda o workflow **Verificações**. Até a Fase 40 nada impedia mesclar com ele
vermelho, e foi o que aconteceu cinco vezes (#8 e #9 na Onda 1; #23, #24 e #25 na Onda 2). A `main`
ficou vermelha da Fase 38 até a 2.3.0. Esta fase transforma a regra "só com verde" numa trava do
GitHub.

## O que a regra faz

A regra está em [`.github/rulesets/main.json`](../.github/rulesets/main.json) (formato de _ruleset_
do GitHub) e vale para a branch padrão (`main`).

| Regra                       | Efeito                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| PR obrigatório              | Push direto na `main` é recusado (`GH013`), inclusive para o administrador                   |
| Check `verificacoes` verde  | O botão de mesclar fica bloqueado enquanto o check não passar (ou se falhar)                 |
| Branch atualizada           | O PR precisa estar em dia com a `main` antes de mesclar ("Update branch" e o check de novo)  |
| Conversas resolvidas        | Comentários de revisão abertos bloqueiam o merge                                             |
| Sem force-push e sem apagar | O histórico da `main` não é reescrito nem a branch apagada                                   |
| Só "merge commit"           | O mesmo jeito de mesclar usado desde o PR #1 (squash e rebase ficam desligados nesta branch) |
| **Sem exceções** (_bypass_) | Ninguém mescla com o check vermelho — essa é a falha que a fase corrige                      |

### Desvio: 0 aprovações enquanto houver uma pessoa

O plano pede 1 aprovação (41.1.1). O GitHub **não deixa o autor aprovar o próprio PR**: com uma pessoa
só, 1 aprovação travaria todo merge, e a única saída seria uma exceção (_bypass_), que também deixaria
passar o check vermelho. Por isso a regra começa com **0 aprovações**: o PR continua obrigatório, e o
`verificacoes` é quem revisa. Quando houver uma segunda pessoa no time, mude
`required_approving_review_count` para `1` no arquivo e na regra do GitHub (registre no Diário).

### Quando o check falha por fora do código

Falhas de infraestrutura (o Docker Hub com erro 500 na `main` depois da Fase 40, por exemplo) se
resolvem com **"Re-run failed jobs"** na execução. Não desligue a regra para mesclar; se um dia for
inevitável, registre no Diário o motivo, o PR e quem desligou, e religue logo em seguida.

## 👤 Como aplicar (uma vez)

**Pela tela** (mais simples):

1. GitHub → repositório → **Settings → Rules → Rulesets → New ruleset → Import a ruleset**.
2. Escolha o arquivo `.github/rulesets/main.json` desta branch e clique em **Create**.

**Pela linha de comando** (com o `gh` autenticado como administrador do repositório):

```sh
gh api -X POST repos/HeltonHeleno/medicore/rulesets --input .github/rulesets/main.json
```

Para mudar a regra depois, edite o arquivo e rode o mesmo comando com `-X PUT` e o id
(`gh api repos/HeltonHeleno/medicore/rulesets` lista os ids).

## 👤 Como conferir

```sh
# 1. Push direto recusado (o commit vazio é desfeito em seguida)
git checkout main && git pull
git commit --allow-empty -m "teste da proteção da main"
git push origin main          # esperado: "GH013: Repository rule violations found"
git reset --hard origin/main

# 2. Force-push recusado
git push --force origin main  # esperado: recusado
```

3. Abra um PR com o check vermelho (ou ainda rodando): o botão mostra **"Merging is blocked"**.

## Ordem sugerida agora

1. Enviar as branches `release/2.3.0` e `feat/fase-41-revisao-pr` e abrir os PRs (a `release/2.3.0`
   corrige a `main` vermelha).
2. Aplicar a regra (acima). A partir daqui, nada vermelho entra.
3. Mesclar o `release/2.3.0` quando o `verificacoes` ficar verde e **mover a tag `v2.3.0`** para o merge
   (hoje ela aponta para `7f950d0`, o merge da Fase 40, com a versão 2.0.0 nos pacotes e a `main`
   vermelha):

   ```sh
   git checkout main && git pull
   git tag -fa v2.3.0 -m "MediCore 2.3.0" && git push -f origin v2.3.0
   ```

4. No PR da Fase 41, **"Update branch"** (a regra exige a branch em dia) e mesclar com o check verde.

## Prévia por PR (BL-61.3)

- **Aparece no PR:** sim. A Vercel publica uma prévia de cada branch com PR (as das Fases 36 a 40
  estão prontas na Vercel) e comenta o endereço no PR. A prévia só abre para quem tem acesso ao time.
- **Usa o banco de homologação:** ainda não. O projeto `medicore` na Vercel não tem nenhuma variável
  de ambiente, então as prévias rodam no **modo navegador** (dados de exemplo no próprio navegador).
  Elas passam a usar a homologação quando a API for publicada (27.2.1) e estas variáveis forem
  criadas no ambiente **Preview** (`docs/backend/PUBLICACAO.md`, seção 7):

  | Variável       | Preview                                |
  | -------------- | -------------------------------------- |
  | `VITE_API_URL` | `/`                                    |
  | `API_ORIGEM`   | endereço da `medicore-api-homologacao` |

- **Produção esperando o check** (22.3.1, _Deployment Checks_ da Vercel): continua 👤. Com a regra
  desta fase, só entra na `main` o que passou; os Deployment Checks fecham o caso de uma execução da
  `main` falhar depois do merge.

## O modelo de PR

[`.github/pull_request_template.md`](../.github/pull_request_template.md) entra sozinho na descrição de
todo PR novo: resumo, link do `docs/PR_FASE_NN.md` e a checklist da Definição de pronto (sempre, com
tela, com API ou banco). Os textos de `docs/PR_FASE_NN.md` continuam sendo a descrição completa.

O teste `apps/web/scripts/revisao-pr.test.ts` confere que a regra exige exatamente o job agregado do
workflow, que esse job depende de todos os outros e que o modelo tem os itens da Definição de pronto.
