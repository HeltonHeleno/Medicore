# Fase 41 — Proteger a `main` (BL-61)

- **Branch:** `feat/fase-41-revisao-pr` (sobre a `release/2.3.0`, ainda não enviada: ela conserta a `main` vermelha)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 41.1 a 41.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-61.1 a BL-61.3
- **Guia:** `docs/REVISAO_PR.md`

## Resumo

Cinco PRs foram mesclados com o `verificacoes` vermelho (#8 e #9 na Onda 1; #23, #24 e #25 na Onda 2),
e a `main` ficou vermelha da Fase 38 até a 2.3.0. Esta fase transforma a regra "só com verde" numa
trava do GitHub, primeira da Onda 3, como pediam as lições das duas ondas. A fase não tem decisão
própria.

A `main` hoje não tem nenhuma regra. Daqui o GitHub recusa ler ou mudar a configuração do repositório
(403), então **a regra está pronta no repositório e você aplica** (um clique em "Import a ruleset" ou
um comando).

### A regra (BL-61.1)

`.github/rulesets/main.json`, um _ruleset_ da branch padrão:

| Regra                       | Efeito                                                           |
| --------------------------- | ---------------------------------------------------------------- |
| PR obrigatório              | Push direto na `main` recusado, inclusive para o administrador   |
| `verificacoes` verde        | Merge bloqueado enquanto o check não passar                      |
| Branch atualizada           | O PR precisa estar em dia com a `main` (e o check rodar de novo) |
| Conversas resolvidas        | Comentários de revisão abertos bloqueiam o merge                 |
| Sem force-push e sem apagar | O histórico da `main` não é reescrito                            |
| Só merge commit             | O jeito de mesclar usado desde o PR #1                           |
| Sem exceções                | Ninguém mescla vermelho; falha de infraestrutura: "Re-run"       |

- **Desvio: 0 aprovações enquanto houver uma pessoa.** O plano pede 1. O GitHub não deixa o autor
  aprovar o próprio PR: com uma pessoa, 1 aprovação travaria todo merge, e a saída (uma exceção)
  também liberaria o merge vermelho. O PR continua obrigatório e o `verificacoes` é quem revisa. Com
  a segunda pessoa no time, muda para 1.
- **O check certo:** `verificacoes` do GitHub Actions (`integration_id` 15368, conferido nas execuções
  da `main`), o job agregado que só passa com os outros seis verdes.

### O modelo de PR (BL-61.2)

`.github/pull_request_template.md` entra na descrição de todo PR novo: resumo, fase e item, link do
`docs/PR_FASE_NN.md`, dependência e a Definição de pronto em três grupos (sempre, com tela, com API ou
banco), mais desvios e o que depende de alguém.

### A prévia por PR (BL-61.3)

Conferido na Vercel:

- **Aparece no PR:** sim. Há prévia pronta para cada branch de PR (Fases 36 a 40).
- **Usa a homologação:** ainda não. O projeto `medicore` não tem nenhuma variável de ambiente, então
  as prévias rodam no modo navegador. Depende da API publicada (27.2.1) e de `VITE_API_URL=/` e
  `API_ORIGEM` no ambiente Preview.

### O teste que mantém tudo de acordo

`apps/web/scripts/revisao-pr.test.ts` (18 testes) confere que a regra exige exatamente o job agregado,
que esse job depende de **todos** os outros jobs e roda mesmo com falha, que o workflow roda em todo PR
e no push da `main`, e que o modelo tem os itens da Definição de pronto. Conferido quebrando de
propósito: um job novo fora do agregado e o nome do check trocado fazem o teste falhar.

## Achados

1. **A `release/2.3.0` não foi enviada, e a tag `v2.3.0` foi criada em `7f950d0`** (o merge da Fase
   40, com a versão 2.0.0 nos pacotes e a `main` vermelha). Mover depois do merge da `release/2.3.0`
   (comandos em `docs/REVISAO_PR.md`). A `v2.0.0` já está no lugar certo (`4882936`).
2. **Teste instável** na cobertura do app (`auditoria.paginas`): a seção "Histórico de acesso"
   aparecia antes do efeito que busca a trilha, e a conferência vinha antes da chamada. Agora espera a
   chamada.

## Verificação

| Parte               | Resultado                                    |
| ------------------- | -------------------------------------------- |
| Domínio             | 458 testes, 97,6% das linhas                 |
| App                 | 728 testes (+18), 92,1%                      |
| API                 | 493 testes, 98,2%                            |
| Contrato            | 61 testes                                    |
| e2e, modo navegador | 176 e 2 pulados                              |
| e2e, modo API       | 36 e 1 pulado                                |
| Pacote inicial      | 161,4 kB; 152,8 kB no modo API (sem mudança) |
| Lint, formato, i18n | OK                                           |

Sem tela nova: sem capturas nem axe.

## Depende de você (👤)

1. Enviar a `release/2.3.0` e esta branch e abrir os dois PRs.
2. **Aplicar a regra:** Settings → Rules → Rulesets → New ruleset → Import a ruleset →
   `.github/rulesets/main.json` → Create (ou `gh api -X POST repos/HeltonHeleno/medicore/rulesets
--input .github/rulesets/main.json`).
3. Conferir: push direto e force-push na `main` recusados (`docs/REVISAO_PR.md`).
4. Mesclar a `release/2.3.0` com o check verde e mover a tag `v2.3.0`.
5. Neste PR, "Update branch" e mesclar com o check verde.
6. Depois de publicar a API: variáveis do ambiente Preview na Vercel (41.3.1).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
