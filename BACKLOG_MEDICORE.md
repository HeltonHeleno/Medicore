# 🗂️ MediCore — Backlog Futuro

> **Projeto:** MediCore · Operações Hospitalares
> **Versão publicada:** 1.2.0 (Painel, cadastros, leitos, emergência e farmácia; 13/11/2026). **Versões 2.0.0 a 2.3.0 com o código pronto e na `main`** (Onda 1: backend, login, auditoria, criptografia e backup; Onda 2: agenda, documentos, alergias, estrutura, CID-10, relatórios, notificações, configurações, perfil e datas; `release/2.3.0`); dados reais só depois da lista de liberação (`docs/backend/PUBLICACAO.md`, 9.7)
> **Concluído:** `docs/planos/PLANO_OPERACOES_MEDICORE.md` (Fases 15–21 e Encerramento, 12/11/2026)
> **Em plano:** todos os 40 itens estão em `PLANO_MELHORIAS_MEDICORE.md` (especificação, processos `BL-xx.n`) e `PLANO_EXECUCAO_MELHORIAS.md` (tarefas, Fases 22–64). Status 🟨 = em plano; vira ✅ quando a fase fechar
> **Fontes consolidadas:**
> - `docs/planos/PLANO_IMPLEMENTACAO_MEDICORE.md` (Painel, Fases 1–7)
> - `docs/planos/PLANO_CADASTROS_MEDICORE.md` (cadastros, Fases 8–14, com a revisão do Encerramento)
> - `docs/planos/PLANO_OPERACOES_MEDICORE.md` (módulos operacionais, com a revisão do Encerramento)
> - lições aprendidas registradas no Diário
>
> **Versão do documento:** 11/12/2026 (Encerramento 2, versão 2.3.0)

---

## 📋 Sumário

1. [Como usar este documento](#-como-usar-este-documento)
2. [Visão geral e ordem sugerida](#-visão-geral-e-ordem-sugerida)
3. [Dependências entre itens](#-dependências-entre-itens)
4. [Plataforma, segurança e LGPD](#-plataforma-segurança-e-lgpd)
5. [Cadastros e agenda](#-cadastros-e-agenda)
6. [Funcionalidades clínicas](#-funcionalidades-clínicas)
7. [Leitos, Emergência e Farmácia (após a versão 1.2.0)](#-leitos-emergência-e-farmácia-após-a-versão-120)
8. [Painel, relatórios e comunicação](#-painel-relatórios-e-comunicação)
9. [Experiência e configurações](#-experiência-e-configurações)
10. [Qualidade e operação](#-qualidade-e-operação)
11. [Itens já resolvidos ou absorvidos por planos](#-itens-já-resolvidos-ou-absorvidos-por-planos)
12. [Pendências manuais (não são backlog)](#-pendências-manuais-não-são-backlog)
13. [Registro de decisões e observações](#-registro-de-decisões-e-observações)

---

## 🧭 Como usar este documento

- **Identificação:** cada item tem um código (`BL-xx`), que não muda mesmo se a prioridade mudar.
- **Para começar um item:**
  1. mova-o para um plano de implementação (novo ou existente);
  2. marque-o aqui como 🟨 com o nome do plano;
  3. ao concluir, marque ✅ e registre a data no [Registro](#-registro-de-decisões-e-observações).
- **Novas ideias:** entram ao final da área correspondente, com o próximo código livre da área.
- **Esforço** (1 desenvolvedor):

  | Esforço | Duração |
  |:---:|---|
  | **P** (pequeno) | até 2 dias |
  | **M** (médio) | 3 a 8 dias |
  | **G** (grande) | mais de 8 dias |

- **Horizonte:**

  | Horizonte | Quando entra |
  |---|---|
  | **Agora** | Pré-requisito para uso com pessoas e dados reais |
  | **Próximo** | Ganho direto no trabalho do dia a dia |
  | **Depois** | Útil, sem urgência |
  | **Ideia** | Exige estudo, licença ou parceiro |

- **Status:** ⬜ Não iniciado · 🟨 Em plano/andamento · ✅ Concluído · ⏸️ Adiado

> ⚠️ **Lembrete (RS-01):** enquanto **BL-01**, **BL-02** e **BL-03** não forem feitos, o MediCore é um **ambiente de demonstração**, só com dados fictícios, porque os dados ficam apenas no navegador, sem login nem backup.

---

## 📊 Visão geral e ordem sugerida

| Ordem | Código | Item | Horizonte | Esforço | Depende de | Status |
|:---:|---|---|:---:|:---:|---|:---:|
| 1 | BL-60 | Integração contínua no GitHub (lint, testes, e2e a cada push) — Fase 22: rodando no GitHub; falta ligar os Deployment Checks na Vercel | Agora | P | — | 🟨 |
| 2 | BL-01 | Backend real (API + banco de dados) — Fases 24 a 27 com o código pronto; falta publicar a API (Google Cloud) e ligar `VITE_API_URL` | Agora | G | — | 🟨 |
| 3 | BL-02 | Autenticação e perfis de acesso — Fase 28 com o código pronto (login, MFA, convites, 7 perfis em todas as rotas); vale no modo API (`VITE_API_URL`) | Agora | G | BL-01 | 🟨 |
| 4 | BL-03 | Auditoria de acesso (LGPD) — Fase 29 com o código pronto (gatilhos no banco, leituras sensíveis, consulta, titular, cadeia de hash); falta o prazo de guarda (jurídico) | Agora | M | BL-01, BL-02 | 🟨 |
| 5 | BL-04 | Criptografia, backup e guarda dos dados | Agora | M | BL-01 | 🟨 código pronto (Fase 30); falta 👤 KMS, bucket, aprovação jurídica |
| 6 | BL-05 | Monitoramento de erros (ex.: Sentry) — Fase 23: código pronto, falta o DSN; invariantes no servidor (BL-05.4) na Fase 26 | Agora | P | — | 🟨 |
| 7 | BL-10 | Horários por dia da semana e bloqueios de agenda — Fase 31 com o código pronto (janelas por dia, bloqueios, consultas a reagendar) | Próximo | M | — | 🟨 |
| 8 | BL-13 | Pacientes sem CPF (recém-nascido, estrangeiro, CNS) — Fase 32 com o código pronto (documento principal, recém-nascido, não identificado, duplicados e união) | Próximo | M | — | 🟨 |
| 9 | BL-18 | Cadastro estruturado de alergias — Fase 33 com o código pronto (lista codificada, "sem alergias conhecidas", revisão do texto antigo, A18 por código) | Próximo | M | — | 🟨 |
| 10 | BL-30 | Cadastro da estrutura hospitalar (setores, quartos, leitos) — Fase 34 com o código pronto (setores cadastrados, novo quarto, desativar e reativar) | Próximo | M | Plano de operações | 🟨 |
| 11 | BL-23 | CID-10 na internação e no desfecho da emergência — Fase 35 com o código pronto (tabela do DATASUS versionada, busca, principal e secundários, CID na alta, transferência e pedido de leito) | Próximo | M | Plano de operações | 🟨 |
| 12 | BL-40 | Relatórios gerenciais com exportação — Fase 36 com o código pronto (leitos, emergência, farmácia, agenda e diagnósticos; CSV, XLSX e PDF) | Próximo | M | Plano de operações | 🟨 |
| 13 | BL-44 | Notificações no sino do cabeçalho — Fase 37 com o código pronto (derivadas dos alertas, estoque, pedidos de leito e agenda; por perfil; lida por usuário; preferências) | Próximo | M | Plano de operações | 🟨 |
| 14 | BL-50 | Tela de Configurações — Fase 38 com o código pronto (18 parâmetros por grupo, faixa e ordem conferidas, histórico e auditoria, vale a partir da próxima operação; feriados, usuários, auditoria e estrutura reunidos) | Próximo | M | — | 🟨 |
| 15 | BL-51 | Tela "Meu perfil" — Fase 39 com o código pronto (dados e foto, senha, segundo fator, sessões abertas, preferências na conta) | Próximo | P | BL-02 | 🟨 |
| 16 | BL-17 | Campo de data próprio (sempre `dd/mm/aaaa`) — Fase 40 com o código pronto (data, hora e data e hora com máscara; calendário acessível; nenhum campo nativo) | Próximo | P | — | 🟨 |
| — | BL-11, BL-12, BL-14, BL-15, BL-16, BL-21, BL-24, BL-31, BL-32, BL-34, BL-35, BL-36, BL-41, BL-45, BL-06 | Ver as áreas | Depois | — | — | 🟨 |
| — | BL-37, BL-38, BL-62 | Surgidos na Onda 2 (higienização, Configurações, carga com login) | Depois | P | — | ⬜ |
| — | BL-63 | Inatividade da sessão com o app aberto (surgido na Fase 42) | Próximo | P | BL-02 | ⬜ |
| — | BL-64 | Médico anterior no reagendamento (surgido na Fase 44) | Depois | P | BL-12 | ⬜ |
| — | BL-65 | Revisão em lote dos convênios em texto livre (surgido na Fase 45) | Depois | P | BL-14 | ⬜ |
| — | BL-66 | Horário preferido do paciente para lembretes (surgido na Fase 46) | Depois | P | BL-15 | ⬜ |
| — | BL-67 | Importar o catálogo de medicamentos em CSV (surgido na Fase 47) | Depois | P | BL-16 | ⬜ |
| — | BL-68 | Cadastrar as salas e consultórios da emergência (surgido na Fase 50) | Depois | P | BL-31 | ⬜ |
| — | BL-69 | Chamar de novo na TV quem não respondeu (surgido na Fase 50) | Depois | P | BL-31 | ⬜ |
| — | BL-70 | Prescrição no atendimento da emergência (surgido na Fase 48) | Depois | M | BL-21 | ⬜ |
| — | BL-61 | Revisão por pull request — Fase 41 com a regra pronta (ruleset em `.github/rulesets/main.json`, modelo de PR); falta aplicar no GitHub | Depois | P | — | 🟨 |
| — | BL-20, BL-22, BL-33, BL-42, BL-43, BL-46, BL-52, BL-07 | Ver as áreas | Ideia | — | — | 🟨 |

**Sequência combinada (revista no Encerramento da 1.2.0; detalhada nas Fases 22–64 do `PLANO_EXECUCAO_MELHORIAS.md`):**
1. ✅ Plano de operações (Fases 15–21, versão 1.2.0). Falta só mesclar os PRs e publicar.
2. **BL-60** primeiro: é pequeno (P) e protege a `main`, que agora recebe um PR por fase e publica na Vercel a cada push.
3. **BL-01** em seguida. O limite do navegador já é o gargalo: com os módulos, o limite prático caiu para 600 pacientes + 2.000 consultas (73% de ~5 MB, com os tetos revistos). Depois, BL-02 a BL-05.
4. Seguir para o bloco **"Próximo"**.

---

## 🔗 Dependências entre itens

```mermaid
flowchart LR
    OP[Plano de operações<br/>Fases 15–21] --> BL01[BL-01<br/>Backend real]
    BL01 --> BL02[BL-02<br/>Autenticação e perfis]
    BL01 --> BL04[BL-04<br/>Criptografia e backup]
    BL02 --> BL03[BL-03<br/>Auditoria LGPD]
    BL02 --> BL51[BL-51<br/>Meu perfil]
    BL01 --> BL06[BL-06<br/>Tempo real]
    BL06 --> BL44[BL-44<br/>Notificações]
    BL01 --> BL15[BL-15<br/>Lembretes WhatsApp/SMS]
    BL18[BL-18<br/>Alergias estruturadas] --> BL21[BL-21<br/>Prescrição eletrônica]
    BL21 --> BL22[BL-22<br/>Interações medicamentosas]
    BL20[BL-20<br/>Prontuário] --- BL21
    BL40[BL-40<br/>Relatórios] --> BL42[BL-42<br/>Análises]
    BL03 --> BL43[BL-43<br/>Assistente com IA]
    BL42 --> BL43
```

---

## 🔐 Plataforma, segurança e LGPD

### BL-01 — Backend real (API + banco de dados)
| | |
|---|---|
| **O que é** | Servidor com API (REST) e banco de dados, substituindo o armazenamento no navegador. As telas passam a usar cache de requisições (ex.: React Query) |
| **Por quê** | Hoje cada navegador tem seus próprios dados, sem compartilhamento entre pessoas, sem backup e com o limite de ~5 MB (RS-01, RS-09). Na 1.2.0, o cenário de 600 pacientes + 2.000 consultas com os módulos no teto já ocupa 73%, e os tetos das coleções tiveram de ser reduzidos (D15 revista na Fase 21) |
| **Como encaixa** | A troca mexe só em `src/services/` (as assinaturas continuam). Erros HTTP viram as classes de `services/erros.ts`. Regras de agenda e estoque também no banco (ex.: restrição de intervalos sobrepostos). O passo a passo está no README |
| **Esforço / horizonte** | G · Agora |
| **Origem** | Painel (backlog), Cadastros (Encerramento, prioridade 1), Operações (RS-09) |

### BL-02 — Autenticação e perfis de acesso
| | |
|---|---|
| **O que é** | Login, sessão e perfis: Administrador, Recepção, Médico, Enfermagem, Farmácia e Gestão. Cada perfil vê e faz apenas o que precisa (ex.: só a Farmácia dispensa; só Enfermagem e Médico fazem triagem) |
| **Por quê** | Sem login não há responsabilidade sobre as ações nem proteção dos dados |
| **Depende de** | BL-01 |
| **Esforço / horizonte** | G · Agora |
| **Origem** | Painel, Cadastros, Operações |

### BL-03 — Auditoria de acesso (LGPD)
| | |
|---|---|
| **O que é** | Registro de **quem criou, alterou ou visualizou** cada cadastro, internação, atendimento e dispensação, com consulta pela gestão |
| **Por quê** | Dados de saúde são dados sensíveis na LGPD. Hoje já existem o mascaramento de CPF e o consentimento, mas não há o registro de acessos |
| **Depende de** | BL-01, BL-02 |
| **Esforço / horizonte** | M · Agora |
| **Origem** | Painel, Cadastros |

### BL-04 — Criptografia, backup e guarda dos dados
| | |
|---|---|
| **O que é** | HTTPS de ponta a ponta, criptografia dos dados no banco, backups automáticos com teste de restauração e política de guarda conforme os prazos legais de prontuário (validar com o jurídico) |
| **Por quê** | Requisito para guardar dados reais de pacientes |
| **Depende de** | BL-01 |
| **Esforço / horizonte** | M · Agora |
| **Origem** | Cadastros |

### BL-05 — Monitoramento de erros
| | |
|---|---|
| **O que é** | Captura de erros do navegador e do servidor (ex.: Sentry), com alerta para a equipe. Os dados pessoais saem dos relatos de erro |
| **Por quê** | Hoje um erro só é visto por quem o encontra. Pode ser feito antes do backend |
| **Esforço / horizonte** | P · Agora |
| **Origem** | Cadastros (Encerramento, prioridade 3) |

### BL-06 — Atualização em tempo real entre usuários
| | |
|---|---|
| **O que é** | Mudanças feitas por uma pessoa aparecem na tela das outras (WebSocket ou SSE), como já acontece hoje entre abas do mesmo navegador. Inclui alertas de emergência em tempo real com aviso sonoro opcional |
| **Depende de** | BL-01 |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Painel |
| **Situação** | 🟨 Fase 42 com o código pronto (D45): SSE em `/api/v1/eventos` alimentado por `LISTEN/NOTIFY` (aviso depois do commit, entre instâncias, sem dado do registro), reconexão crescente que relê o que perdeu, consulta de 30 s só de reserva, faixa "Reconectando…" e aviso sonoro opcional; 👤 falta o merge e conferir com a API publicada (`PUBLICACAO.md`, 7b) |

### BL-63 — Inatividade da sessão com o app aberto
| | |
|---|---|
| **O que é** | Só as ações da pessoa renovam o último uso da sessão. As requisições automáticas (o relógio de 30 s do sino, a consulta de reserva do D26, as recargas pelo canal de tempo real) vão com um cabeçalho (ex.: `X-Medicore-Automatica: 1`) e a API não renova o último uso nelas |
| **Por quê** | A expiração por 30 min sem uso (D29, R-AU) só acontece hoje com o app fechado: desde a Fase 28, a recarga automática a cada 30 s renova a sessão sozinha, então um computador esquecido aberto numa tela operacional continua logado até o limite de 12 h |
| **Atenção** | Decidir com a enfermagem e o NIR: telas de acompanhamento (fila, mapa) ficam abertas o plantão inteiro. Talvez a inatividade só valha onde a pessoa digita, ou com um aviso antes de sair |
| **Depende de** | BL-02 |
| **Esforço / horizonte** | P · Próximo |
| **Origem** | Fase 42 (achado ao trocar a consulta de 30 s pelo canal) |

### BL-07 — PWA com uso offline básico
| | |
|---|---|
| **O que é** | Instalar como aplicativo; consulta a dados recentes sem internet; fila de envio quando a conexão voltar |
| **Atenção** | Gravação offline com vários usuários exige tratamento de conflitos (ex.: dois agendamentos no mesmo horário) |
| **Esforço / horizonte** | M · Ideia |
| **Origem** | Painel |

---

## 📅 Cadastros e agenda

### BL-10 — Horários por dia da semana e bloqueios de agenda
| | |
|---|---|
| **O que é** | Disponibilidade diferente por dia (ex.: seg 8–12, qua 13–18) e bloqueios por período: férias, feriados, congressos. Consultas atingidas por um bloqueio aparecem para reagendar |
| **Por quê** | É o pedido mais provável de quem usa a agenda. Hoje o médico tem um único horário para todos os dias |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Cadastros (Encerramento, prioridade 4) |

### BL-11 — Calendário semanal e mensal
| | |
|---|---|
| **O que é** | Visões de semana e mês na agenda, além da lista por dia (D7), com arrastar para reagendar e acesso completo por teclado |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Cadastros (D7) |
| **Situação** | 🟨 Fase 43 com o código pronto (D46): semana em grade acessível com arrastar e "Mover para…" pelo teclado, mês com a contagem por dia (rota `GET /consultas/contagem`), bloqueios e feriados, lista do dia no celular; 👤 falta o NVDA e o merge |

### BL-12 — Encaixes e lista de espera
| | |
|---|---|
| **O que é** | Encaixe fora da grade (com aviso de sobreposição) e lista de espera por médico ou especialidade, avisando quando um horário for liberado por cancelamento |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Cadastros |
| **Situação** | 🟨 Fase 44 com o código pronto (D47): encaixe com justificativa, nunca num bloqueio, com limite por dia (parâmetro); lista de espera por médico ou departamento, que sai ao agendar; horários liberados com a sugestão de quem chamar e o aviso para a Recepção; 👤 falta o merge (depois do da Fase 43) e a tag `v2.4.0` |

### BL-64 — Médico anterior no reagendamento
| | |
|---|---|
| **O que é** | O evento "reagendada" da consulta passa a guardar também o médico de antes (`deMedicoId`), e o horário liberado por um reagendamento que trocou de médico vai para a lista de espera do médico certo |
| **Por quê** | Hoje o evento guarda só os horários (`de`, `para`): o horário de antes aparece como liberado com o médico novo. É raro (mover na semana mantém o médico), mas a sugestão sai errada nesse caso |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 44 (BL-12.3) |

### BL-13 — Pacientes sem CPF
| | |
|---|---|
| **O que é** | Outras formas de identificação: recém-nascido (vínculo com o responsável), estrangeiro (passaporte), Cartão Nacional de Saúde (CNS) |
| **Por quê** | Hoje o CPF é obrigatório (R-P1). A Emergência contorna isso com o atendimento provisório (D9), mas internar ainda exige cadastro |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Cadastros |

### BL-14 — Cadastro de convênios e procedimentos
| | |
|---|---|
| **O que é** | Lista de convênios (hoje é texto livre no paciente), planos, procedimentos e regras de cobertura e autorização |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Cadastros |
| **Situação** | 🟨 Fase 45 com o código pronto (D48): operadoras e planos com o registro na ANS, convênio do paciente escolhido da lista (o texto livre fica "a revisar"), tabela TUSS versionada com importação, procedimento na consulta com o padrão por tipo, autorização prévia por plano com o selo "Aguardando autorização"; 👤 falta o merge, as operadoras reais e a TUSS oficial do faturamento |

### BL-65 — Revisão em lote dos convênios em texto livre
| | |
|---|---|
| **O que é** | Uma tela com os pacientes cujo convênio ainda é texto livre ("a revisar"), agrupados pelo texto, com a operadora sugerida, para vincular vários de uma vez (com confirmação e auditoria) |
| **Por quê** | Na Fase 45 cada paciente é revisado no próprio cadastro. Com a base real, centenas de pacientes podem ter o mesmo texto ("Unimed", "unimed bh"), e um a um fica lento |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 45 (BL-14.2) |

### BL-15 — Lembretes por WhatsApp, SMS ou e-mail
| | |
|---|---|
| **O que é** | Lembrete de consulta (ex.: 24 h antes) com confirmação ou cancelamento pelo paciente, respeitando o consentimento de contato |
| **Depende de** | BL-01 (envio pelo servidor) e contratação de um provedor de mensagens |
| **Esforço / horizonte** | G · Depois |
| **Origem** | Cadastros |
| **Situação** | 🟨 Fase 46 com o código pronto (D49): consentimento por canal no cadastro (R-LB1), lembretes 48 h e 24 h antes das 8h às 20h (R-LB2) por fila no banco com novas tentativas, confirmar, cancelar ou sair pela resposta (retorno assinado) ou pelo link, "ligar para o paciente" quando não entrega, faltas com e sem lembrete no relatório; 👤 falta o merge, contratar o provedor e aprovar os modelos |

### BL-66 — Horário preferido do paciente para lembretes
| | |
|---|---|
| **O que é** | No consentimento de contato, a faixa de horário em que o paciente prefere receber os lembretes (ex.: só à tarde), dentro das 8h às 20h |
| **Por quê** | A BL-15.1 fala em "canais aceitos e horários"; a Fase 46 usa a janela fixa da D49 (8h–20h) para todos |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 46 (BL-15.1) |

### BL-16 — Importação e exportação CSV
| | |
|---|---|
| **O que é** | Importar pacientes e médicos de planilhas (com validação e relatório de erros por linha) e exportar listas filtradas |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Cadastros |
| **Situação** | 🟨 Fase 47 com o código pronto (D50): modelos de pacientes e de médicos, pré-visualização por linha com os esquemas do formulário e a A20, gravação só das válidas numa transação, relatório para baixar (Configurações › Importação, só o Administrador); "Exportar" nas listas de pacientes, médicos e consultas com os filtros da tela, documento oculto para quem não vê o CPF, na auditoria; 👤 falta o merge |

### BL-67 — Importar o catálogo de medicamentos em CSV
| | |
|---|---|
| **O que é** | Modelo e importação do catálogo da farmácia (nome, apresentação, lista de controle, estoque mínimo) pelo mesmo caminho da BL-16 (pré-visualização, só as válidas, relatório) |
| **Por quê** | O plano de execução (47.1.1) pedia o modelo de medicamentos; a especificação da BL-16 fala só de pacientes e médicos, e a Fase 47 seguiu a especificação |
| **Depende de** | BL-16 |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 47 (47.1.1) |

### BL-17 — Campo de data próprio
| | |
|---|---|
| **O que é** | Campo de data que mostra sempre `dd/mm/aaaa`, independente do idioma do navegador, com calendário acessível |
| **Por quê** | O campo nativo mostra `mm/dd/aaaa` em navegadores em inglês. Só vale a pena se houver esse público |
| **Esforço / horizonte** | P · Próximo |
| **Origem** | Cadastros (Fase 14) |

### BL-18 — Cadastro estruturado de alergias
| | |
|---|---|
| **O que é** | Alergias como lista: substância ou princípio ativo, tipo de reação e gravidade, no lugar do texto livre |
| **Por quê** | Torna o alerta da farmácia (A10, hoje por comparação de texto) mais confiável. É base para a prescrição (BL-21) |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Operações (D14) |
| **Situação** | 🟨 Fase 33 com o código pronto (D38): lista no paciente com catálogo estático, "sem alergias conhecidas", inativação com histórico, revisão do texto antigo e o alerta A18 por substância e classe; 👤 falta a farmácia validar o catálogo e o merge |

---

## 🩺 Funcionalidades clínicas

> Itens que mudam o MediCore de **administrativo** para **clínico**. Exigem validação com profissionais de saúde, atenção à regulamentação e, em geral, BL-01 a BL-03 antes.

### BL-20 — Prontuário eletrônico
| | |
|---|---|
| **O que é** | Evolução médica e de enfermagem, anamnese e anexos (exames, imagens) |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Cadastros |

### BL-21 — Prescrição eletrônica e aprazamento
| | |
|---|---|
| **O que é** | Prescrição com dose, via, frequência e duração, com aprazamento de enfermagem (horários) e checagem de administração. A dispensação passa a seguir a prescrição |
| **Por quê** | Hoje a dispensação registra só o que saiu, sem dose (D12) |
| **Depende de** | BL-18; idealmente BL-20 |
| **Esforço / horizonte** | G · Depois |
| **Origem** | Operações (D12) |
| **Situação** | 🟨 Fase 48 com o código pronto (D51 decidida por você): prescrição pela internação com alertas (alergia, dose máxima, controlado), assinatura por login com senha e MFA, validade de 24 h com renovação, "Assumir" na troca de plantão; aprazamento (A21) e checagem no plano de cuidados do plantão, dose atrasada no sino; dispensação pela prescrição. Validadores: os papéis do plantão (médico, enfermagem, farmácia). 👤 falta a sessão de validação com uma equipe de plantão real (48.V.1) e o merge |

### BL-22 — Interações medicamentosas
| | |
|---|---|
| **O que é** | Alerta de interação entre os medicamentos de um mesmo paciente |
| **Atenção** | Exige uma base de dados farmacológica licenciada e mantida. Não deve ser criada à mão |
| **Depende de** | BL-21 |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Operações |

### BL-23 — CID-10 na internação e na emergência
| | |
|---|---|
| **O que é** | Diagnóstico pelo CID-10 (busca por código ou descrição) na internação e no desfecho da emergência, no lugar do texto livre |
| **Por quê** | Permite relatórios por diagnóstico (BL-40) |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Operações |
| **Situação** | 🟨 Fase 35 com o código pronto (D40): tabela CID-10 do DATASUS (2008) embutida e versionada no banco com a CLI `cid10:importar`, busca por código ou descrição, principal obrigatório na alta, na transferência e no pedido de leito da emergência (R-CID1), secundários, regras de asterisco e sexo; 👤 falta confirmar a versão da tabela e o merge |

### BL-24 — Protocolo de classificação de risco com fluxogramas
| | |
|---|---|
| **O que é** | Triagem guiada por fluxogramas e discriminadores (ex.: Protocolo de Manchester), no lugar da escolha livre da cor (D8) |
| **Atenção** | O Protocolo de Manchester é licenciado. Exige contrato e treinamento |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Operações (D8) |

---

## 🏥 Leitos, Emergência e Farmácia (após a versão 1.2.0)

> O básico dos três módulos está em andamento em `PLANO_OPERACOES_MEDICORE.md`. Aqui ficam as extensões.

### BL-30 — Cadastro da estrutura hospitalar
| | |
|---|---|
| **O que é** | Criar, editar e desativar setores, quartos e leitos (perfil, isolamento) pela tela. Hoje a estrutura é fixa (D10) |
| **Esforço / horizonte** | M · Próximo |
| **Situação** | 🟨 Fase 34 com o código pronto (D39): setores na tabela `setores`, "Novo quarto" com N leitos, código imutável depois do uso (R-ES1), desativar só livre ou bloqueado (R-ES2) e reativar; 👤 falta o merge |
| **Origem** | Operações (D10) |

### BL-31 — Painel de chamada da emergência
| | |
|---|---|
| **O que é** | Tela para a TV da sala de espera: chamada por número (não por nome, por privacidade) e tempo médio de espera por cor |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Operações |
| **Situação** | 🟨 Fase 50 com o código pronto (D53): `/painel-chamada` para a TV, com token de dispositivo (Configurações › Painéis de chamada, revogável), número e sala da chamada atual em destaque, as 4 anteriores, espera média e quantos aguardam por cor, aviso sonoro opcional; a sala é escolhida ao chamar (E3); atualiza pelo canal de tempo real com reserva de 10 s; 👤 falta o merge e conferir a leitura a 5 m |

### BL-68 — Cadastrar as salas e consultórios da emergência
| | |
|---|---|
| **O que é** | As salas que aparecem no "Chamar" e na TV cadastradas pela tela (nome, ordem, ativa), em vez da lista fixa da Fase 50 |
| **Por quê** | A Fase 50 usa uma lista fixa (Consultório 1 a 4, Sala de medicação, Sala de procedimentos); cada hospital tem as suas |
| **Depende de** | BL-31 |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 50 (BL-31.2) |

### BL-69 — Chamar de novo na TV
| | |
|---|---|
| **O que é** | "Chamar de novo" no atendimento em atendimento: a TV repete o número e a sala (sem mudar o médico nem a situação) |
| **Por quê** | O paciente que não ouviu a chamada hoje só é chamado de novo pela voz; a Fase 50 mostra cada chamada uma vez |
| **Depende de** | BL-31 |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 50 (BL-31.2) |

### BL-70 — Prescrição no atendimento da emergência
| | |
|---|---|
| **O que é** | Prescrever, aprazar e checar também no atendimento aberto da emergência (observação, medicação), não só na internação |
| **Por quê** | A BL-21.1 cita "detalhe da internação ou do atendimento"; a Fase 48 fez só a internação. Na emergência, a prescrição precisa seguir o paciente quando ele é internado |
| **Depende de** | BL-21 |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Fase 48 (BL-21.1) |

### BL-32 — Dispensação ambulatorial
| | |
|---|---|
| **O que é** | Dispensar para pacientes sem internação nem atendimento aberto (ex.: pós-consulta), com receita |
| **Por quê** | Hoje a dispensação exige internação ou atendimento (R-F12) |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Operações |

### BL-33 — Compras e fornecedores
| | |
|---|---|
| **O que é** | Cadastro de fornecedores, pedido de compra sugerido pelo estoque mínimo e pelo consumo médio, e recebimento ligado à entrada de lote |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Operações |

### BL-35 — Gráfico da evolução dos sinais vitais
| | |
|---|---|
| **O que é** | Gráfico simples dos últimos sinais vitais no detalhe do atendimento (desktop), além da tabela que já existe e que atende o leitor de tela e o celular |
| **Por quê** | Previsto no E10; ficou fora da Fase 18 ("se couber") e não entrou na 21 |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Operações (Fase 18) |

### BL-36 — Ícones por tipo na linha do tempo do Painel
| | |
|---|---|
| **O que é** | Ícone por tipo de atividade na "Linha do tempo de atividades", como previa a tarefa 20.7 |
| **Por quê** | Na Fase 20, o marcador ganhou só a cor do tipo, para não mudar o visual do Painel em relação à referência da Fase 14. Exige uma decisão de design |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Operações (Fase 20) |

### BL-37 — Histórico de higienização dos leitos
| | |
|---|---|
| **O que é** | Guardar cada higienização (leito, tipo, início, fim, quem concluiu) e mostrar o tempo médio no relatório de leitos |
| **Por quê** | Hoje o leito só guarda a situação atual: o relatório da Fase 36 mostra só as higienizações em andamento, e o BL-40.1 pede o tempo de higienização no período |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 36 (BL-40.1) |

### BL-38 — Retenção, segurança e duração nas Configurações
| | |
|---|---|
| **O que é** | Levar para a tela de Configurações os parâmetros que ficaram de fora da Fase 38: os prazos de retenção (quando a rotina A15 for ligada em produção), um grupo "Segurança" (tempo da sessão, tentativas de login) e uma duração padrão de consulta para médicos novos |
| **Por quê** | O BL-50.1 lista esses grupos, mas a retenção hoje não roda em produção, as regras de sessão e senha mudam com o BL-51 e a duração é de cada médico |
| **Depende de** | BL-50, BL-51 |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Fase 38 (BL-50.1) |

### BL-34 — Inventário com código de barras
| | |
|---|---|
| **O que é** | Contagem do estoque com leitor de código de barras ou câmera, comparação com o sistema e ajuste em lote |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Operações |

---

## 📈 Painel, relatórios e comunicação

### BL-40 — Relatórios gerenciais com exportação
| | |
|---|---|
| **O que é** | Relatórios com exportação em CSV, PDF e Excel:<br/>• **Leitos:** permanência média e giro de leito<br/>• **Emergência:** tempo de espera por cor<br/>• **Farmácia:** consumo por medicamento<br/>• **Agenda:** taxa de faltas e cancelamentos |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Painel, Operações |
| **Situação** | 🟨 Fase 36 com o código pronto (D41): cinco relatórios com as mesmas funções do Painel (R-RL1), até 12 meses (R-RL3), CSV/XLSX/PDF com a exportação na auditoria; 👤 falta a Gestão conferir as colunas, abrir os arquivos no Excel e no LibreOffice, e o merge |

### BL-41 — "Desempenho por departamento" com dados reais
| | |
|---|---|
| **O que é** | Substituir o card simulado por um indicador real |
| **Atenção** | Primeiro é preciso **definir o que é "desempenho"** com a gestão: ocupação? consultas realizadas sobre agendadas? tempo de espera? Sem essa definição, o card não deve ser ligado |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Cadastros, Operações |

### BL-42 — Tela de Análises
| | |
|---|---|
| **O que é** | Página do menu "Análises" (hoje "em construção") com séries históricas, comparação entre períodos e filtros por setor, médico e departamento |
| **Depende de** | BL-40 |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Painel, Cadastros |

### BL-43 — Assistente com IA sobre dados reais
| | |
|---|---|
| **O que é** | O card "Assistente hospitalar com IA" (hoje com insights calculados por regras) passa a responder perguntas sobre os dados, sem decisões clínicas |
| **Atenção** | Dados sensíveis: exige BL-03, anonimização e avaliação jurídica antes de enviar qualquer dado a um serviço externo |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Painel |

### BL-44 — Notificações no sino do cabeçalho
| | |
|---|---|
| **O que é** | O sino (hoje só visual) lista os alertas operacionais (A12), estoque baixo e solicitações de leito, com marcar como lido |
| **Esforço / horizonte** | M · Próximo (local) · tempo real com BL-06 |
| **Origem** | Painel, Operações |
| **Situação** | 🟨 Fase 37 com o código pronto (D42): notificações derivadas (alertas A12, pedidos de leito, estoque, agenda bloqueada), por perfil, sem dado clínico, lida por usuário, "Marcar todas", preferências por grupo (as de alta prioridade chegam sempre), a cada 30 s; 👤 falta o merge. Tempo real com o BL-06 |

### BL-45 — Busca global no cabeçalho
| | |
|---|---|
| **O que é** | Busca única (pacientes, médicos, leitos, atendimentos, medicamentos) com resultados agrupados e atalho de teclado |
| **Esforço / horizonte** | M · Depois |
| **Origem** | Painel, Cadastros |

### BL-46 — Central de mensagens
| | |
|---|---|
| **O que é** | O ícone de mensagens (hoje só visual) vira uma troca de mensagens entre setores, como recepção, farmácia e enfermagem |
| **Depende de** | BL-01, BL-02, BL-06 |
| **Esforço / horizonte** | G · Ideia |
| **Origem** | Painel |

---

## 🎨 Experiência e configurações

### BL-50 — Tela de Configurações
| | |
|---|---|
| **O que é** | Página do menu "Configurações" (hoje "em construção") para ajustar os parâmetros que hoje ficam em `config/limites.ts`: tempos-alvo da triagem, limite de higienização, dias de "vencendo", antecedência de agendamento, retenção. Edição só para administradores (com BL-02) |
| **Esforço / horizonte** | M · Próximo |
| **Origem** | Painel |

### BL-51 — Tela "Meu perfil"
| | |
|---|---|
| **O que é** | Dados do usuário, foto, preferências (tema, página inicial) e troca de senha |
| **Depende de** | BL-02 |
| **Esforço / horizonte** | P · Próximo |
| **Origem** | Painel (rota `/perfil` hoje é "em construção") |

### BL-52 — Outros idiomas
| | |
|---|---|
| **O que é** | Suporte a outros idiomas (ex.: espanhol, inglês) com troca pelo usuário. Os textos já estão centralizados em `src/i18n` |
| **Esforço / horizonte** | M · Ideia |
| **Origem** | Painel |

---

## 🧪 Qualidade e operação

### BL-60 — Integração contínua no GitHub
| | |
|---|---|
| **O que é** | GitHub Actions rodando, a cada push, `npm run lint`, `npm run test:coverage`, `npm run i18n:verificar`, `npm run build` e `npm run test:e2e` |
| **Por quê** | Hoje as verificações só rodam na máquina de quem desenvolve, e cada push na `main` já publica na Vercel. A integração contínua impede publicar com teste quebrado |
| **Esforço / horizonte** | P · Agora |
| **Origem** | Lições aprendidas (Encerramento) |

### BL-61 — Revisão por pull request
| | |
|---|---|
| **O que é** | Uma branch por fase e PR com revisão antes da `main` (proteção da branch). A Vercel publica uma prévia de cada PR |
| **Por quê** | As Fases 8–14 foram um commit por fase direto na `main`, sem revisão |
| **Situação** | 🟨 Uma branch e um PR por fase desde a Fase 15 (PRs #1 a #25 mesclados). Falta ativar a proteção da `main` (exigir PR e a integração contínua, BL-60). **Encerramento 2:** cinco PRs foram mesclados com o `verificacoes` vermelho (#8, #9 na Onda 1; #23, #24, #25 na Onda 2), e a `main` ficou vermelha da Fase 38 até a 2.3.0 — fazer antes de qualquer fase da Onda 3. **Fase 41 (12/12):** regra pronta em `.github/rulesets/main.json` (PR, `verificacoes` verde com a branch atualizada, sem force-push, sem exceções; 0 aprovações enquanto houver uma pessoa) e modelo de PR; 👤 aplicar no GitHub e conferir (`docs/REVISAO_PR.md`). A prévia com a homologação depende do BL-01 (API publicada) |
| **Esforço / horizonte** | P · Depois |
| **Origem** | Lições aprendidas (Encerramento) |

### BL-62 — Teste de carga com login e as rotas da Onda 2
| | |
|---|---|
| **O que é** | Atualizar o script do k6 (`apps/api/carga/telas-operacionais.js`) para entrar com as contas de demonstração (cookie e código de segurança) e incluir o que toda tela passou a chamar na Onda 2: o sino (`GET /notificacoes` a cada 30 s), os parâmetros e as preferências. Medir de novo o p95 com 50 usuários |
| **Por quê** | O script é da Fase 27, anterior ao login (Fase 28): contra a API de hoje recebe 401. O p95 de 35 ms é a última medida; a Onda 2 somou uma consulta a cada 30 s por usuário (o sino calcula as notificações na hora) |
| **Esforço / horizonte** | P · Depois (antes da Fase 42, que muda o tráfego com o tempo real) |
| **Origem** | Encerramento 2 (linha de base da 2.3.0) |

---

## ✅ Itens já resolvidos ou absorvidos por planos

| Item original | Origem | Situação |
|---|---|---|
| Páginas de Pacientes, Médicos e Consultas | Painel | ✅ Fases 8–14 (`PLANO_CADASTROS_MEDICORE.md`), versão 1.1.0 |
| Páginas de Gestão de leitos, Emergência e Farmácia | Painel, Cadastros | ✅ Fases 15–21 (`PLANO_OPERACOES_MEDICORE.md`), versão 1.2.0 |
| Alertas de emergência com dados reais | Cadastros | ✅ Fase 20 (A12), versão 1.2.0 |
| Ocupação, tendência de internações, estoque baixo e insights do Painel com dados reais | Painel | ✅ Fase 20 (A13, A14), versão 1.2.0 |
| Mascaramento de CPF e consentimento LGPD | Painel | ✅ Fase 10 (falta o registro de acessos: BL-03) |

---

## 📝 Pendências manuais (não são backlog)

Verificações de entregas já feitas, que precisam de uma pessoa. Os roteiros estão em `docs/VERIFICACAO_MANUAL.md`.

- [ ] Teste com o leitor de tela NVDA: Painel e fluxos P1 (cadastrar paciente), P9 (agendar), L1 (internar), E2 (triagem) e F3 (dispensar)
- [ ] Revisão das mensagens de erro E-01 a E-18 por alguém que não seja desenvolvedor
- [ ] Revisão dos termos dos módulos (situações de leito, cores de risco, desfechos, movimentações) com alguém da enfermagem e da farmácia
- [ ] Testes com duas abas das Fases 17 a 20 (17.13.3, 18.10.3, 19.12.3, 20.12.2)
- [ ] Teste da URL publicada da 1.2.0 (desktop e celular), depois da publicação

---

## 📝 Registro de decisões e observações

| Data | Decisão / Observação | Responsável |
|---|---|---|
| 28/10/2026 | Backlog consolidado a partir dos planos do Painel, dos cadastros e das operações, mais as lições aprendidas do Encerramento. Itens repetidos foram unificados (ex.: busca global, alertas, relatórios) | |
| 28/10/2026 | Ordem: concluir o plano de operações (versão 1.2.0) e depois o bloco "Agora", começando pelo backend real (BL-01) | |
| 12/11/2026 | **Encerramento da 1.2.0:** plano de operações concluído. Leitos, Emergência, Farmácia e os alertas e indicadores do Painel marcados como resolvidos. Novos itens: BL-35 (gráfico dos sinais vitais) e BL-36 (ícones na linha do tempo), que ficaram fora das Fases 18 e 20. BL-61 em andamento (PR por fase adotado). Ordem revista: BL-60 antes do BL-01, porque é pequeno e protege a `main`; o BL-01 ganhou urgência com o limite de armazenamento medido na Fase 21 | |
| 12/11/2026 | **Plano das melhorias:** o backlog inteiro foi detalhado em `PLANO_MELHORIAS_MEDICORE.md` (decisões D21–D66, processos por item, regras, riscos RS-19 a RS-27) e `PLANO_EXECUCAO_MELHORIAS.md` (Etapa 0, Fases 22–64 em 4 ondas, ~231 dias). Itens marcados 🟨. Os da Onda 4 começam por "seguir ou não" | Usuário |
| 04/12/2026 | **Encerramento 1 (2.0.0):** a Onda 1 (BL-60, BL-05, BL-01 a BL-04) fecha com o código pronto. Os itens continuam 🟨 até o que depende de configuração e do jurídico: Deployment Checks e Sentry (BL-60, BL-05), publicar a API (BL-01), ZAP (BL-02), prazo da auditoria (BL-03), KMS, bucket, restauração no Cloud SQL e aprovação das minutas (BL-04). Lição: antecipar o BL-61 antes da Onda 2 | |
| 07/12/2026 | **Fase 36:** novo item BL-37 (histórico de higienização), porque o relatório de leitos só consegue mostrar as higienizações em andamento | |
| 08/12/2026 | **Fase 38:** novo item BL-38 (retenção, segurança e duração nas Configurações), o que do BL-50.1 ficou de fora | |
| 11/12/2026 | **Encerramento 2 (2.3.0):** a Onda 2 (BL-10, BL-13, BL-18, BL-30, BL-23, BL-40, BL-44, BL-50, BL-51, BL-17) fecha com o código pronto e na `main`. Os itens continuam 🟨 até o que depende de você: tags `v2.1.0`–`v2.3.0`, catálogo de substâncias (BL-18), versão do CID-10 (BL-23), Safari e Firefox (BL-17). Novo item BL-62 (carga com login: o script do k6 é anterior à Fase 28). BL-61 passa a ser obrigatório antes da Onda 3 | |
| 12/12/2026 | **Fase 41:** BL-61 com a regra da `main` e o modelo de PR prontos no repositório; continua 🟨 até você aplicar a regra no GitHub (o Claude não tem acesso às configurações do repositório). Desvio: 0 aprovações enquanto houver uma pessoa | |
| 12/12/2026 | **Fase 42:** BL-06 com o código pronto (tempo real por SSE e `LISTEN/NOTIFY`); continua 🟨 até o merge e a conferência com a API publicada. Novo item BL-63 (a inatividade de 30 min não expira com o app aberto: a recarga automática renova a sessão desde a Fase 28) | |
| 14/12/2026 | **Fase 43:** BL-11 com o código pronto (semana com arrastar e "Mover para…", mês com a contagem por dia); continua 🟨 até o NVDA e o merge. Nenhum item novo | |
| 14/12/2026 | **Fase 44:** BL-12 com o código pronto (encaixe e lista de espera); continua 🟨 até o merge. Novo item BL-64 (o evento de reagendamento não guarda o médico de antes, e o horário liberado sai com o médico novo) | |
| 14/12/2026 | **Fase 45:** BL-14 com o código pronto (operadoras e planos, convênio do paciente, TUSS versionada, autorização prévia); continua 🟨 até o merge e as operadoras e a TUSS oficial do faturamento. Novo item BL-65 (revisão em lote dos convênios em texto livre) | |
| 14/12/2026 | **Fase 46:** BL-15 com o código pronto (consentimento por canal, lembretes 48 h e 24 h, confirmar e cancelar pela resposta ou pelo link, aviso de ligar quando não entrega); continua 🟨 até o merge e o provedor contratado. Novo item BL-66 (horário preferido do paciente) | |
| 15/12/2026 | **Fase 47:** BL-16 com o código pronto (modelos, pré-visualização por linha, gravação só das válidas numa transação, relatório; "Exportar" nas listas com os filtros, auditado); continua 🟨 até o merge. Novo item BL-67 (importar o catálogo de medicamentos) | |
| 15/12/2026 | **Fase 50:** BL-31 com o código pronto (TV com token de dispositivo, número e sala sem nome, espera por cor, som, canal com reserva de 10 s; sala no "Chamar"); continua 🟨 até o merge e a leitura a 5 m. Novos itens BL-68 (salas cadastráveis) e BL-69 (chamar de novo) | |
| 15/12/2026 | **Fase 48:** desbloqueada (você indicou os validadores — os papéis do plantão — e decidiu a D51). BL-21 com o código pronto (prescrever e assinar, renovar, assumir, suspender, aprazar, checar, dose atrasada no sino, dispensar pela prescrição); continua 🟨 até a sessão de validação (48.V.1) e o merge. Novo item BL-70 (prescrição no atendimento da emergência) | |
| | | |
