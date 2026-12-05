# Fase 33 — Alergias estruturadas (BL-18)

- **Branch:** `feat/fase-33-alergias` (sobre a `main` com a Fase 32)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 33.0 a 33.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-18.1 a BL-18.5, D38, A18, R-AL1 a R-AL3

## Resumo

As alergias deixam de ser um texto livre e passam a ser uma lista: substância (do catálogo ou "não codificada"), tipo, reação, gravidade e origem. O alerta da farmácia passa a comparar **códigos** (substância e classe), e não mais palavras. "Sem alergias conhecidas" vira um estado registrado, diferente de "não informadas".

A D38 foi seguida como recomendada (o pedido de executar a fase).

### Registrar, "sem alergias" e inativar (BL-18.1 a BL-18.3, R-AL1, R-AL2)

- **Cartão "Alergias do paciente"** no detalhe, com "Registrar alergia". O mesmo botão aparece na triagem da emergência e no detalhe da internação.
- **Substância:** busca no catálogo por nome ou sinônimo ("amox", "AAS", "iodo"); a classe aparece como opção ("Penicilinas"). Fora do catálogo, "Usar "Kiwi" (não codificada)". Com código, o tipo é preenchido sozinho.
- **R-AL1:** a mesma substância não se repete ativa (código igual, ou o mesmo nome sem acento). O erro aparece no campo.
- **"Sem alergias conhecidas"** (R-AL2): só com a lista vazia; grava a data e o autor e some quando uma alergia é registrada.
- **Inativar** com motivo (5 a 200 caracteres): o item vai para o "Histórico", com o motivo, a data e quem inativou. Nunca é apagado.
- **Permissões:**
  - registrar e "sem alergias" usam `pacientes.editar`;
  - novas `alergias.inativar` e `alergias.revisar`: só Enfermagem e Médico (atos clínicos; o Administrador não tem).

### Revisar o texto antigo (BL-18.4, R-AL3)

- **O texto antigo fica como está** até alguém revisar. Enquanto isso:
  - o selo **"Alergia não revisada"** aparece no detalhe;
  - o alerta da farmácia segue pelo texto (A10), como hoje.
- **Página `/pacientes/alergias-a-revisar`** (link na lista de pacientes) com os cadastros que têm texto antigo e não foram revisados. A leitura é sensível (Fase 29).
- **Diálogo "Revisar as alergias do texto antigo":** uma linha por parte do texto ("Penicilina", "látex"), com a substância sugerida pelo catálogo (A10 adaptado). Quem revisa confirma, corrige ou tira cada linha e escolhe a gravidade. Ao confirmar, os itens entram como "do texto antigo" e o selo some.

### Alerta na dispensação (BL-18.5, A18, R-F15)

- **A18:**
  - compara o código da substância (ou da classe) com o princípio ativo e a classe do medicamento: "Penicilinas" × Amoxicilina alerta;
  - itens não codificados e o texto não revisado continuam pela A10;
  - inativas não alertam;
  - com mais de uma correspondência, vale a mais grave.
- **O alerta mostra** a substância, a reação, a gravidade e a origem ("Alergia registrada a Penicilinas (anafilaxia).").
- **Anafilaxia** pede, além da justificativa, o **segundo profissional** que confirmou. Ele fica gravado no alerta confirmado da dispensação.
- **"Não informadas" × "sem alergias conhecidas"** (R-F15): diferentes na triagem, no atendimento, na consulta, na escolha do paciente (agendar e internar) e na dispensação.

### Onde fica

- **No paciente**, em três colunas JSONB (`alergias_lista`, `sem_alergias_conhecidas`, `alergias_revisadas`), migração `0009`. As operações travam o paciente e conferem a versão (R-G1), na mesma unidade de trabalho das outras rotas.
- **A regra fica no domínio** (`utils/alergias.ts`): os dois modos chamam as mesmas funções.
- **5 rotas novas:** lista a revisar, registrar, inativar, "sem alergias" e revisar.
- **União de cadastros** (Fase 32): as listas são somadas; com a mesma substância ativa nos dois, fica a mais grave.

## Desvios do plano

1. **Sem as tabelas `substancias` e `alergias_paciente`.** A lista fica no paciente (JSONB), como os contatos e o documento. A leitura do paciente já traz tudo, a versão (R-G1) continua uma só e a auditoria por gatilho já guarda o antes e o depois.
2. **O catálogo de substâncias é estático** (`config/substancias.ts`, com os princípios ativos e as classes do estoque de exemplo, contrastes, látex e alimentos). 👤 A farmácia precisa validar a lista antes da produção.
3. **Sem migração do texto por SQL.** O texto antigo é revisado pela tela, com sugestões (R-AL3 pede a conferência humana).
4. **O formulário do paciente não edita mais as alergias.** Elas ficam no cartão; o campo de texto virou uma nota que aponta para ele.
5. **Registrar pela tela da dispensação não é oferecido:** a Farmácia não tem `pacientes.editar`.
6. **O segundo profissional é um nome digitado**, não uma segunda autenticação.

## Achados

1. **O verificador do i18n pegou os códigos das falhas** (`'repetida'`): passaram a `alergia_repetida` e afins, como os outros códigos.
2. **Dois "Alergias" na mesma página** (o alerta do topo e o cartão): o cartão virou "Alergias do paciente".
3. **O pacote inicial:** a situação das alergias (usada nas listas e no topo) ficou num módulo leve (`utils/alergias-situacao.ts`); o catálogo e a A18 vêm sob demanda. Ficou em +1,0 kB.

## Números

| Indicador                  | Fase 32                             | Fase 33                                                     |
| -------------------------- | ----------------------------------- | ----------------------------------------------------------- |
| Testes do domínio          | 307                                 | **322**                                                     |
| Testes do app              | 630                                 | **642**                                                     |
| Testes da API              | 439                                 | **446**                                                     |
| Testes de contrato         | 61                                  | 61                                                          |
| Cobertura (linhas)         | domínio 96,9%, app 91,6%, API 98,0% | domínio **96,9%**, app **91,6%**, API **98,0%**             |
| Playwright, modo navegador | 148                                 | **151** (+ cenário 13 e o axe da lista a revisar)           |
| Playwright, modo API       | 26 + 1 pulado                       | **27** + 1 pulado (+ cenário 13)                            |
| Pacote inicial (gzip)      | 159,4 kB; 150,1 kB no modo API      | **160,4 kB** (+1,0); **150,5 kB** no modo API (+0,4)        |
| Rotas da API               | —                                   | + 5 (a revisar, registrar, inativar, sem alergias, revisar) |

Na Onda 2, o pacote inicial já subiu +4,0 kB dos +5 kB de teto (baseline de 156,4 kB). Sobra pouco para as Fases 34 a 40: as próximas precisam carregar sob demanda.

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, OpenAPI regenerado
- [x] A18: mesma substância, mesma classe, inativa, não codificada, texto não revisado, a mais grave
- [x] Testes de serviço no navegador e os mesmos contra a API e o banco (R-AL1, R-AL2, inativar, revisar, segundo profissional)
- [x] Permissões pela matriz automática (inativar e revisar só para Enfermagem e Médico); lista a revisar como leitura sensível
- [x] Telas: cartão (registrar, não codificada, inativar, "sem alergias"), revisão com erro por linha, lista, as três situações do alerta, segundo profissional
- [x] e2e: revisar o texto antigo → dispensar amoxicilina → alerta pela classe com anafilaxia → segundo profissional (`cenario13`, nos dois modos); axe em `/pacientes/alergias-a-revisar`
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (detalhe, diálogo de revisão, lista)
- [ ] 👤 Farmácia valida o catálogo de substâncias
- [ ] 👤 Sessão de uso (~10 min) e CI verde; mesclar **depois** do `verificacoes` terminar; tag **v2.1.0**

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
