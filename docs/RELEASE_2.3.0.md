# MediCore 2.3.0 — Onda 2: agenda, documentos, alergias, estrutura, CID-10, relatórios e a conta

- **Branch:** `release/2.3.0`, sobre a `main` com as Fases 31 a 40 mescladas
- **Ordem para mesclar:** este PR só com o `verificacoes` verde (o 1º commit conserta a `main`, vermelha desde a Fase 38)
- **Planos:** `PLANO_MELHORIAS_MEDICORE.md` (especificação, Onda 2) e `PLANO_EXECUCAO_MELHORIAS.md` (tarefas, diário e lições), na raiz

A 2.3.0 fecha a **Onda 2**. As versões 2.1.0 e 2.2.0 não tiveram PR próprio: os números de versão
dos pacotes saltam de 2.0.0 para 2.3.0, e as duas ficam marcadas só pelas tags (comandos no fim).
Como na 2.0.0, **os dados reais só entram depois da lista de liberação**
(`docs/backend/PUBLICACAO.md`, seção 9.7).

## 2.1.0 — Agenda, documentos e alergias (Fases 31 a 33)

- **Agenda por dia da semana e bloqueios (Fase 31, BL-10):**
  - cada médico tem até 3 janelas de horário em cada dia da semana;
  - bloqueios por período (férias, congresso), de um médico ou do hospital todo (feriado);
  - **nada é cancelado sozinho:** as consultas no período ganham o selo "Em bloqueio" e aparecem
    em `/consultas/bloqueios` para reagendar; encurtar ou desfazer o bloqueio as devolve ao normal.
- **Pacientes sem CPF (Fase 32, BL-13):**
  - um documento principal: CPF, CNS (com dígito), passaporte (com país), RNE/CRNM ou "sem
    documento" (recém-nascido, não identificado, outro);
  - recém-nascido cadastrado a partir da mãe; "Cadastrar como não identificado" na chegada da
    emergência;
  - aviso de possível duplicado (A20) e **união de cadastros** com comparação lado a lado
    (permissão `pacientes.unir`).
- **Alergias estruturadas (Fase 33, BL-18):**
  - lista por paciente: substância (do catálogo), tipo, reação, gravidade e situação;
    "sem alergias conhecidas" passa a ser um estado explícito;
  - o texto livre antigo fica "a revisar" (selo e lista `/pacientes/alergias-a-revisar`), com
    sugestões de substância;
  - na dispensação, o alerta compara **códigos** de substância e de classe (A18); anafilaxia pede
    o nome do segundo profissional.

## 2.2.0 — Estrutura, CID-10 e relatórios (Fases 34 a 36)

- **Estrutura hospitalar editável (Fase 34, BL-30):** setores, "novo quarto" (vários leitos de
  uma vez) e leitos editáveis em `/leitos/estrutura`, com **desativação** em vez de exclusão; o
  código do leito não muda depois do primeiro uso. Mapa, Painel e indicadores leem o cadastro.
- **CID-10 (Fase 35, BL-23):** a tabela do DATASUS (14.233 códigos) no banco, com busca por código
  ou descrição sem acento; **CID principal obrigatório** na alta (óbito incluído), na
  transferência e no pedido de leito da emergência; até 5 secundários.
- **Relatórios gerenciais (Fase 36, BL-40):** leitos, emergência, farmácia, agenda e diagnósticos,
  até 12 meses, em tela e em **CSV** (abre certo no Excel em português), **XLSX** e **PDF**. Os
  números vêm das mesmas funções do Painel. Toda exportação entra na auditoria.

## 2.3.0 — Notificações, configurações, perfil e datas (Fases 37 a 40)

- **Notificações no sino (Fase 37, BL-44):** calculadas a partir da situação de agora (alertas da
  emergência e dos leitos, pedidos de leito, estoque, consultas em período bloqueado), cada grupo
  para os perfis que agem nele; lida ou não por usuário; `/notificacoes` com filtro e
  preferências. Sem dado clínico no texto.
- **Configurações (Fase 38, BL-50):** 18 parâmetros das regras (tempos-alvo, prazos, limites) com
  faixa válida e **histórico** (só o Administrador muda; vale a partir da próxima operação);
  abas Feriados, Usuários e Auditoria.
- **Meu perfil (Fase 39, BL-51):** nome de exibição, telefone e foto; trocar a senha; ativar,
  trocar ou desligar o segundo fator (quando o perfil não exige); **sessões abertas** com o
  dispositivo, para encerrar; preferências de tema, página inicial e densidade **na conta** (valem
  em outro navegador).
- **Campo de data próprio (Fase 40, BL-17):** todos os campos de data e hora mostram
  `dd/mm/aaaa` e `hh:mm` (24 h), qualquer que seja o idioma do navegador, com calendário acessível
  pelo teclado.

## Números

| Indicador                         | 2.0.0                                 | 2.3.0                                                       |
| --------------------------------- | ------------------------------------- | ----------------------------------------------------------- |
| Testes Vitest                     | 1.248 (app 594, domínio 244, API 410) | **1.661** (app 710, domínio 458, API 493)                   |
| Testes de contrato                | 61                                    | **61**                                                      |
| Testes Playwright, modo navegador | 140                                   | **176 + 2 pulados**                                         |
| Testes Playwright, modo API       | 24 + 1 pulado                         | **36 + 1 pulado** (cenários 1–20, login, auditoria, CSP)    |
| Cobertura de linhas               | app 91,6%, domínio 96,5%, API 97,7%   | app **92,1%**, domínio **97,6%**, API **98,2%**             |
| Pacote inicial (gzip)             | 156,4 kB; 147,7 kB no modo API        | **161,4 kB** (+5,0; teto da onda: +5); 152,8 kB no modo API |
| Lighthouse do Painel (desktop)    | 99                                    | **não medido de novo (99 no modo API, Fase 27)**            |
| Migrações do banco                | 7 (0000–0006)                         | **15** (0000–0014)                                          |

## Atenção ao atualizar

- **Banco:** a primeira subida da API desta versão aplica as migrações `0007` a `0014` e carrega
  a tabela do CID-10 (só quando o banco não tem versão). Reinicie a API depois de importar uma
  versão nova do CID-10 (`npm run cid10:importar -w @medicore/api`).
- **Antes de dados reais:**
  - a farmácia valida o catálogo de substâncias das alergias (`packages/dominio/src/config/substancias.ts`);
  - confirmar a versão do CID-10 (a embutida é a de 2008 do DATASUS);
  - a equipe revisa o texto antigo de alergias de cada paciente (`/pacientes/alergias-a-revisar`):
    até a revisão, o alerta da dispensação compara por texto, como antes.
- **Segundo fator:** quem ligar o segundo fator por conta própria em "Meu perfil" passa a recebê-lo
  também ao entrar, mesmo num perfil que não o exige.
- **Pacote inicial:** a Onda 2 usou exatamente o teto de +5 kB. A Onda 3 precisa de teto próprio
  e de cada fase separar o que não é da primeira tela (lição desta onda).
- **Modo navegador continua igual:** sem `VITE_API_URL`, nada de login, e os dados ficam no
  navegador. Os dados de exemplo ganharam CID-10, documentos e alergias estruturadas.
- **Escopo administrativo, não clínico:** o sistema continua sem sugerir diagnóstico, cor de
  risco, dose ou conduta. O CID é escolhido pelo profissional.

## Pendências (dependem de você)

- Mesclar este PR com o `verificacoes` verde e criar as tags. A `v2.1.0` aponta para o último
  commit da Fase 33 (que entrou na `main` junto com a Fase 34, no PR #19), a `v2.2.0` para o merge
  da Fase 36 (PR #21) e a `v2.3.0` para o merge deste PR:

  ```sh
  git checkout main && git pull
  git tag -a v2.1.0 -m "MediCore 2.1.0" 7b93b7f
  git tag -a v2.2.0 -m "MediCore 2.2.0" e8dbc6e
  git tag -a v2.3.0 -m "MediCore 2.3.0"
  git push origin v2.1.0 v2.2.0 v2.3.0
  ```

- Ainda da 2.0.0: mover a tag `v2.0.0` para o merge do `release/2.0.0` (`4882936`), achado da
  Fase 31:

  ```sh
  git tag -fa v2.0.0 -m "MediCore 2.0.0" 4882936 && git push -f origin v2.0.0
  ```

- Testar a URL da demonstração depois do merge (Configurações, Meu perfil, Relatórios, um campo
  de data) e as telas novas no Safari e no Firefox.
- Validações: catálogo de substâncias (farmácia), versão do CID-10 e o texto antigo das alergias.
- Continuam da Onda 1: Google Cloud, lista de liberação, Sentry, Deployment Checks, jurídico,
  NVDA, ZAP e `testssl.sh`.
- Aprovar as decisões da Onda 3 (D45–D57) e indicar os validadores clínicos da Fase 48
  (prescrição: médico, enfermagem e farmácia).
- **Proteger a `main` (Fase 41) antes de qualquer fase da Onda 3:** as Fases 38, 39 e 40 foram
  mescladas com o `verificacoes` vermelho.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
