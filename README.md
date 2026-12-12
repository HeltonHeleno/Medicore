# MediCore — Operações Hospitalares

Sistema administrativo hospitalar com interface 100% em português do Brasil:

- **Painel:**
  - indicadores do dia, ocupação de leitos e tendência de internações;
  - desempenho por departamento e alertas de emergência;
  - consultas de hoje e linha do tempo de atividades.
- **Cadastros:**
  - pacientes e médicos, com a situação hospitalar de cada um;
  - paciente com CPF, CNS, passaporte ou RNE/CRNM, recém-nascido ligado à mãe e não identificado
    da emergência; união de cadastros duplicados;
  - alergias estruturadas (substância, reação, gravidade), com "sem alergias conhecidas" explícito;
  - agenda de consultas, com controle de conflitos de horário;
  - horários de cada médico por dia da semana e bloqueios de agenda (férias, congressos,
    feriados), sem cancelar nada sozinho: as consultas atingidas aparecem para reagendar.
- **Gestão de leitos:** mapa dos 130 leitos, internação, transferência, alta, higienização,
  bloqueio e pedidos de leito; setores, quartos e leitos editáveis pela tela; CID-10 na alta.
- **Emergência:** chegada (com ou sem identificação), classificação de risco, fila por cor e
  prazo, atendimento, observação, desfecho (com CID-10) e pedido de leito.
- **Farmácia:** catálogo, lotes com validade, entrada, dispensação por FEFO com alertas,
  devolução, estorno, ajustes, vencimentos e livro de controlados; alerta de alergia por código.
- **Gestão e conta (versão 2.3.0):** relatórios de leitos, emergência, farmácia, agenda e
  diagnósticos em CSV, XLSX e PDF; notificações no sino por perfil; Configurações (parâmetros com
  histórico, feriados, usuários e auditoria); Meu perfil (foto, senha, segundo fator, sessões e
  preferências); campos de data sempre em `dd/mm/aaaa`.
- **Acesso e LGPD (versão 2.0.0):** dados num servidor (API e PostgreSQL), login com segundo fator,
  7 perfis, trilha de auditoria de quem viu ou mudou cada registro, relatório ao titular, CPF,
  telefone e e-mail cifrados no banco, backup com teste de restauração.

Funciona em desktop, tablet e celular, nos temas claro e escuro.

> ⚠️ **Dados reais só na produção, depois da lista de liberação.** A demonstração e a homologação
> usam **apenas dados fictícios**. O modo navegador (sem `VITE_API_URL`) grava tudo só no navegador,
> sem login nem backup: nunca use dados reais nele. Veja
> [Ambientes, login e LGPD](#ambientes-login-e-lgpd).
>
> ⚠️ **Escopo administrativo, não clínico.** A classificação de risco, os sinais vitais e o alerta
> de alergia servem para organizar o trabalho e chamar atenção. O sistema não sugere
> diagnóstico, cor de risco, dose nem conduta.

![Painel no tema claro](docs/capturas/painel-claro.png)

<details>
<summary>Tema escuro, celular, cadastros e módulos operacionais</summary>

![Painel no tema escuro](docs/capturas/painel-escuro.png)

<img src="docs/capturas/painel-celular.png" alt="Painel no celular" width="320" />

![Lista de pacientes](docs/capturas/fase14-pacientes-claro-1440.png)
![Agenda de consultas no tema escuro](docs/capturas/fase14-agenda-escuro-1440.png)
![Agendar consulta](docs/capturas/fase14-agendar-claro-1440.png)
![Detalhe do médico](docs/capturas/fase14-medico-claro-1440.png)
<img src="docs/capturas/fase14-erros-celular.png" alt="Resumo de erros do formulário no celular" width="320" />

![Mapa de leitos](docs/capturas/fase21-mapa-claro-1440.png)
![Fila da emergência no tema escuro](docs/capturas/fase21-fila-escuro-1440.png)
![Atendimento na emergência](docs/capturas/fase21-atendimento-claro-1440.png)
![Estoque da farmácia](docs/capturas/fase21-estoque-claro-1440.png)
![Dispensar, com o alerta de alergia](docs/capturas/fase21-dispensar-claro-1440.png)
<img src="docs/capturas/fase21-mapa-celular.png" alt="Mapa de leitos no celular" width="320" />
<img src="docs/capturas/fase21-fila-celular.png" alt="Fila da emergência no celular" width="320" />

</details>

**Stack:**

- React 19 · TypeScript · Vite 8 · Tailwind CSS 4
- Recharts 3 · lucide-react · React Router 7 (data router)
- react-hook-form + zod
- API: Node.js 22 · Fastify 5 · PostgreSQL 16 · Drizzle (Google Cloud em São Paulo: Cloud Run,
  Cloud SQL e Cloud KMS)
- Testes: Vitest 5 + Testing Library e Playwright

## Pré-requisitos

- Node.js 22.18 ou superior
- npm 10+
- Para a API: Docker (o banco local roda no Docker Compose)

## Como rodar

```bash
npm install            # instala as dependências de todos os pacotes
npm run dev:web        # só o app (http://localhost:5173), com os dados no navegador
```

Com a API (Fase 24 em diante):

```bash
docker compose up -d                   # PostgreSQL 16 em localhost:5432
cp apps/api/.env.example apps/api/.env
npm run db:migrar && npm run db:semear # cria as tabelas e grava os dados de exemplo
npm run dev                            # API (http://localhost:3000) e app juntos, o app usando a API
```

A documentação da API fica em http://localhost:3000/api/v1/docs (cópia em
`docs/backend/openapi.json`). Desde a Fase 25, a API tem os cadastros e a agenda (pacientes,
médicos, consultas, atividades e os indicadores dos cadastros no Painel); desde a Fase 26, também
leitos, emergência, farmácia, os indicadores dos módulos e as rotinas do dia (retenção, lote
vencido e a conferência das invariantes, uma vez por dia; `ROTINAS=nao` desliga numa instância).
As transações e travas estão em `docs/backend/TRANSACOES.md`.

Desde a Fase 27, o app usa a API quando é construído com `VITE_API_URL` (o `npm run dev` já liga):
os dados ficam no servidor, as telas operacionais recarregam a cada 30 s e o navegador só guarda
tema e preferências. Sem a variável (`npm run dev:web`, ou a Vercel antes de a API ser publicada),
continua com os dados no navegador. A publicação da API (Cloud Run e Cloud SQL, homologação e
demonstração) está em `docs/backend/PUBLICACAO.md`. Os cenários de ponta a ponta também rodam
contra a API: veja `apps/web/playwright.config.ts` (`E2E_API`).

Login, perfis, auditoria e criptografia (Fases 28 a 30): veja
[Ambientes, login e LGPD](#ambientes-login-e-lgpd).

Na primeira execução, os dados de exemplo são criados automaticamente:

- 30 pacientes e 8 médicos, todos fictícios;
- cerca de 40 consultas, da semana passada à próxima.

## Scripts

Todos rodam da raiz.

| Comando                  | O que faz                                                                    |
| ------------------------ | ---------------------------------------------------------------------------- |
| `npm run dev`            | API e app juntos (`dev:api` e `dev:web` sobem um só)                         |
| `npm run build`          | Checa os tipos e gera a build do app em `apps/web/dist/`                     |
| `npm run build:api`      | Gera a API em `apps/api/dist/` (`principal.js`, `migrar.js` e outros)        |
| `npm run preview`        | Serve a build do app localmente (http://localhost:4173)                      |
| `npm run test`           | Testes (Vitest) do domínio, do app e da API                                  |
| `npm run test:coverage`  | Os mesmos testes com cobertura (HTML em `coverage/` de cada pacote)          |
| `npm run test:contrato`  | Testes de contrato da API (formato das respostas e dos erros)                |
| `npm run test:e2e`       | Testes de ponta a ponta e acessibilidade (Playwright + axe)                  |
| `npm run typecheck`      | Checa os tipos do domínio, do app e da API                                   |
| `npm run db:migrar`      | Aplica as migrações do banco (idempotente)                                   |
| `npm run db:semear`      | Grava os dados de exemplo no banco (`-- --substituir` apaga e grava de novo) |
| `npm run db:gerar`       | Gera a próxima migração a partir de `apps/api/src/banco/esquema.ts`          |
| `npm run i18n:verificar` | Procura textos de interface escritos fora do `i18n`                          |
| `npm run pacote:medir`   | Mede o pacote inicial do app (depois do `build`)                             |
| `npm run lint`           | Analisa o código com oxlint                                                  |
| `npm run format`         | Formata o código com Prettier                                                |

Os testes da API precisam de um PostgreSQL 16: com `TEST_DATABASE_URL` (um superusuário), usam
esse servidor; sem ela, sobem um contêiner com Testcontainers (precisa de Docker).

### Testes de ponta a ponta

```bash
npx playwright install chromium   # só na primeira vez
npm run test:e2e
```

O Playwright gera a build, sobe o `vite preview` e roda os cenários em `apps/web/e2e/`. Cada teste
começa com o navegador limpo e o relógio fixado em uma segunda-feira, 09/11/2026, às 09:40, no
fuso `America/Sao_Paulo`, para que os dados de exemplo sejam sempre os mesmos.

Os cenários são:

- cadastrar paciente → agendar → ver no Painel → concluir;
- horário ocupado durante o preenchimento → erro → escolher outro;
- inativar médico com consultas futuras → bloqueio → cancelar as consultas → inativar;
- duas abas agendando o mesmo horário;
- emergência → leito → internação (chegada sem identificação, triagem, vincular, chamar, pedir
  leito, reservar no mapa, internar);
- alta → higienização → leito livre, com o Painel subindo;
- farmácia: entrada de lote → dispensação por FEFO com alerta de alergia → estoque baixo no
  Painel → devolução;
- duas abas internando no mesmo leito e dispensando o último estoque;
- correções (desfazer alta, reabrir atendimento, estornar) dentro e depois do prazo;
- óbito: cadastro inativado e consultas futuras canceladas;
- fluxos só com teclado;
- axe em todas as rotas e nos diálogos, nos temas claro e escuro.

O relatório fica em `apps/web/playwright-report/`.

## Cadastros

### Rotas

| Rota                            | Tela                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `/`                             | Painel                                                                                |
| `/pacientes`                    | Lista de pacientes: busca por nome, nome social, CPF ou telefone; filtros e ordenação |
| `/pacientes/novo`               | Cadastrar paciente                                                                    |
| `/pacientes/:id`                | Detalhe do paciente, com o histórico de consultas                                     |
| `/pacientes/:id/editar`         | Editar paciente                                                                       |
| `/pacientes/:id/unir`           | Unir com um cadastro duplicado (comparação lado a lado)                               |
| `/pacientes/alergias-a-revisar` | Pacientes com o texto antigo de alergias ainda por revisar                            |
| `/medicos`                      | Lista de médicos: busca por nome ou CRM; filtro por departamento                      |
| `/medicos/novo`                 | Cadastrar médico, com a disponibilidade semanal                                       |
| `/medicos/:id`                  | Detalhe do médico: agenda do dia e indicadores do mês                                 |
| `/medicos/:id/editar`           | Editar médico                                                                         |
| `/consultas`                    | Agenda do dia: navegação por data, filtros, resumo e baixa em lote                    |
| `/consultas/nova`               | Agendar consulta. Aceita `?pacienteId=`, `?medicoId=` e `?data=`                      |
| `/consultas/:id`                | Detalhe da consulta, com o histórico de eventos                                       |
| `/consultas/:id/editar`         | Reagendar consulta                                                                    |
| `/consultas/bloqueios`          | Bloqueios de agenda (de um médico ou do hospital todo) e consultas a reagendar        |

Busca, filtros, ordenação e página ficam na URL. Por isso, "Voltar" e recarregar a página mantêm
a lista como estava.

### Processos

| Processo                               | O que acontece                                                                                                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P1** Cadastrar paciente              | O CPF é validado e não pode repetir. Menores de 18 anos exigem um responsável legal. O endereço pode ser preenchido pelo CEP. É preciso registrar o consentimento LGPD. |
| **P2** Editar paciente                 | Pede confirmação para trocar o CPF. Se o cadastro mudou em outra aba, avisa (controle de versão).                                                                       |
| **P3/P4** Inativar e reativar paciente | Inativar cancela as consultas futuras, e a confirmação informa quantas serão canceladas.                                                                                |
| **P5** Excluir paciente                | Só é possível se o paciente nunca teve consulta. Nos outros casos, use inativar.                                                                                        |
| **P6/P7** Cadastrar e editar médico    | O CRM (número + UF) e o e-mail não podem repetir. Ao mudar a disponibilidade, o sistema avisa quais consultas ficaram fora do novo horário.                             |
| **P8** Inativar médico                 | Fica bloqueado enquanto houver consultas futuras. O diálogo lista essas consultas, com opções para reagendar ou cancelar cada uma.                                      |
| **P9** Agendar                         | Só oferece horários livres: dentro do expediente, fora da pausa, sem conflito de médico ou de paciente, e nada no passado.                                              |
| **P10** Reagendar                      | Usa as mesmas regras do agendamento. A consulta não conflita com ela mesma.                                                                                             |
| **P11** Cancelar                       | Exige um motivo. A consulta nunca é apagada e mantém o histórico.                                                                                                       |
| **P12** Concluir ou registrar falta    | Só a partir do horário de início da consulta.                                                                                                                           |
| **P13** Baixa de pendências            | Consultas que já passaram sem registro aparecem como "Aguardando registro" e podem ser baixadas em lote.                                                                |

### Regras principais

- **Os conflitos são verificados de novo ao salvar.** O formulário já esconde os horários
  ocupados, mas o serviço confere tudo outra vez dentro de uma transação. Com duas abas abertas,
  a segunda recebe "Este horário acabou de ser ocupado", e nada é gravado em dobro.
- **Datas sempre no fuso do hospital** (`America/Sao_Paulo`), seja qual for o fuso do computador.
- **Antecedência e duração:** é possível agendar até 180 dias à frente. A duração vai de 5 a 120
  minutos, em múltiplos de 5.
- **Exibição:**
  - registros inativos não aparecem nas listas, mas continuam acessíveis pelo link;
  - o nome social, quando existe, é o nome exibido;
  - o CPF aparece mascarado nas listas.
- **Valores configuráveis:** ficam em `src/config/limites.ts` (antecedência, tolerância, itens
  por página, limite de armazenamento).

### Armazenamento e limites

Esta seção vale para o **modo navegador** (sem `VITE_API_URL`). No modo API, os dados ficam no
PostgreSQL, sem esses tetos, e o navegador só guarda tema e preferências.

- Cada coleção fica em `localStorage`, na chave `medicore:<colecao>:v1`.
- Há uma versão de esquema com migrações (`services/migracoes.ts`).
- Mudanças feitas em uma aba aparecem nas outras sem recarregar.
- **Retenção (módulos):** os históricos fechados ficam por um tempo e depois são somados nos
  resumos mensais (os gráficos não perdem os totais): internações 30 dias, atendimentos e pedidos
  de leito 7 dias, movimentações 60 dias, dispensações 30 dias. Um registro ainda citado por outro
  vira "registro arquivado". A rotina roda uma vez por dia, ao abrir o sistema.
- **Tetos por coleção** (só agem no uso intenso, removendo primeiro os fechados mais antigos):
  internações 200, atendimentos 120, pedidos de leito 50, movimentações 800, dispensações 200; o
  volume de referência do catálogo é de 150 medicamentos e 350 lotes. Valores em
  `src/config/limites.ts`.
- **Limite prático:** cerca de **600 pacientes + 2.000 consultas, com os módulos no teto**. Esse
  volume ocupa 3,7 MB, 73% dos ~5 MB do navegador, e a fila, o mapa e o estoque respondem em menos
  de 15 ms (teste em `src/__tests__/carga.operacoes.test.ts`). Só os cadastros, sem os módulos,
  vão até 1.000 pacientes + 3.000 consultas (`carga.test.ts`). Para volumes maiores, é preciso o
  backend.
- Ao passar de 80% do limite, o sistema mostra um aviso.
- Se o armazenamento encher, nada é gravado pela metade: a operação inteira é desfeita.

### Restaurar os dados de exemplo

- **Em desenvolvimento:** abra **`/ui`** (vitrine de componentes) e use **"Restaurar dados de
  exemplo"**. O botão pede confirmação, apaga só os dados do MediCore (o tema escolhido
  continua) e atualiza as outras abas abertas.
- **Na build de produção:** apague as chaves `medicore:*` em DevTools → Application → Local
  Storage e recarregue a página.

### Privacidade do CEP

A busca de endereço usa o serviço público **ViaCEP** (`viacep.com.br`), chamado direto pelo
navegador.

- Só o CEP é enviado; nenhum nome, CPF ou outro dado do paciente sai do navegador.
- Se o ViaCEP estiver fora do ar ou bloqueado pela rede, o endereço pode ser preenchido à mão.
- A busca desiste depois de 5 segundos.

## Módulos operacionais

Gestão de leitos, Emergência e Farmácia funcionam integrados entre si, com os cadastros e com o
Painel. As regras ficam nos serviços (`services/leitos.ts`, `emergencia.ts`, `farmacia.ts`), e cada
operação que envolve mais de uma coleção é uma transação: grava tudo ou nada. Os textos de cada
módulo ficam em `packages/dominio/src/i18n/pt-BR/<modulo>.ts` e são carregados com as telas dele.

### Gestão de leitos

| Rota                             | Tela                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `/leitos`                        | Mapa: resumo por setor, previsão de liberação em 24 h, busca de paciente, filtros e pedidos de leito     |
| `/leitos/internar`               | Internar. Aceita `?pacienteId=`, `?leitoId=` e `?solicitacaoId=`                                         |
| `/leitos/internacoes`            | Internações ativas e encerradas (30 dias), com filtros                                                   |
| `/leitos/internacoes/:id`        | Detalhe: consultas no período, linha do tempo, dispensações; transferir, dar alta, desfazer alta, editar |
| `/leitos/internacoes/:id/editar` | Editar internação                                                                                        |
| `/leitos/estrutura`              | Estrutura: setores, novo quarto, editar, desativar e reativar leitos (NIR, Gestão, Administrador)        |
| `/leitos/:leitoId`               | Detalhe do leito: ocupante, histórico de 30 dias, bloquear e desbloquear                                 |

- **Processos:** internar (L1), transferir (L2), dar alta (L3), higienização (L4), bloquear (L5),
  atender pedido de leito (L6), editar (L7), desfazer alta (L8) e pedido eletivo (L9).
- **Regras principais:**
  - um leito tem no máximo um ocupante, e um paciente no máximo uma internação ativa;
  - alta e transferência levam o leito para higienização, nunca direto para livre;
  - perfil (adulto ou pediátrico) e isolamento são conferidos; exceção só com justificativa;
  - a escolha do leito é conferida de novo ao gravar. Com duas abas, a segunda recebe "Este
    leito acabou de ser ocupado" (E-11).
- **Painel:** "Leitos disponíveis" conta só os leitos livres; a ocupação usa os leitos
  operacionais (sem bloqueados) dos setores de internação. A Observação da emergência fica de fora.

### Emergência

| Rota                      | Tela                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `/emergencia`             | Fila por cor e prazo, com resumo; aba Alertas (`?aba=alertas`)                            |
| `/emergencia/chegada`     | Registrar chegada, com ou sem identificação. Aceita `?pacienteId=`                        |
| `/emergencia/:id`         | Atendimento: triagens, sinais vitais, linha do tempo, dispensações e as ações da situação |
| `/emergencia/:id/triagem` | Triagem e retriagem                                                                       |
| `/emergencia/historico`   | Encerrados dos últimos 7 dias, com filtros                                                |

- **Processos:** chegada (E1), triagem (E2), chamar (E3), observação (E4), desfecho (E5), pedir
  leito (E6), identificar paciente (E7), fila (E8), reabrir (E9) e sinais vitais (E10).
- **Regras principais:**
  - a cor é escolhida pelo profissional; o sistema não sugere;
  - **prazo** = momento da classificação + tempo-alvo da cor (vermelho 0, laranja 10, amarelo 60,
    verde 120, azul 240 min). Retriagem mais grave adianta o prazo; menos grave exige
    justificativa e não adia;
  - os sinais vitais são sinalizados por faixa etária, como apoio visual, nunca como diagnóstico
    (faixas em `src/config/sinais-vitais.ts`, a validar com a equipe clínica);
  - um paciente não abre dois atendimentos, nem abre atendimento estando internado.

### Farmácia

| Rota                                                 | Tela                                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| `/farmacia`                                          | Estoque: resumo (baixo, zerado, vencendo, vencidos), busca, filtros e ordenação  |
| `/farmacia/medicamentos/novo`, `/:id`, `/:id/editar` | Catálogo; o detalhe mostra os lotes (ajuste, perda, bloqueio) e as movimentações |
| `/farmacia/entrada`                                  | Entrada de lote, em unidades ou embalagens. Aceita `?medicamentoId=`             |
| `/farmacia/dispensar`                                | Dispensar. Aceita `?pacienteId=`                                                 |
| `/farmacia/dispensacoes/:id`                         | Detalhe, devolução por item, estorno e comprovante para impressão                |
| `/farmacia/movimentacoes`                            | Movimentações com filtros                                                        |
| `/farmacia/vencimentos`                              | Lotes vencendo em 60 dias e vencidos; descarte em lote                           |
| `/farmacia/controlados`                              | Livro de controlados por período, com versão para impressão                      |

- **Processos:** catálogo (F1), entrada (F2), dispensar (F3), devolução (F4), ajuste e perda
  (F5), descarte de vencidos (F6), inativar (F7), estorno (F8) e bloqueio de lote (F9).
- **Regras principais:**
  - a saída usa **FEFO** (vence primeiro, sai primeiro), dividindo entre lotes; lotes vencidos e
    bloqueados ficam de fora;
  - o estoque nunca fica negativo; com duas abas, a segunda recebe "Estoque insuficiente" (E-12);
  - só dispensa para paciente internado ou em atendimento na emergência;
  - alergia (pelo código da substância e da classe; o texto ainda não revisado, por texto),
    controlado e quantidade alta pedem confirmação, que fica registrada; anafilaxia pede também
    o nome do segundo profissional. "Alergias não informadas" não é o mesmo que "sem alergias";
  - movimentações são imutáveis: toda correção é um movimento contrário.

### Correções com prazo

Enganos podem ser desfeitos dentro de uma janela, sempre com motivo e sem apagar o histórico:

| Correção                  | Prazo | Depois do prazo                             |
| ------------------------- | ----- | ------------------------------------------- |
| Desfazer alta (L8)        | 6 h   | "Internar novamente", com os dados copiados |
| Reabrir atendimento (E9)  | 2 h   | Novo atendimento                            |
| Estornar dispensação (F8) | 24 h  | Devolução por item (F4)                     |

O **óbito** (na alta ou no desfecho) inativa o cadastro e cancela as consultas futuras. Desfazer
reativa o cadastro, mas as consultas canceladas não voltam.

### Integração com os cadastros

- O detalhe do paciente mostra a situação hospitalar (internação ou atendimento em curso) e o
  histórico, com os atalhos Internar e Registrar chegada quando valem.
- O detalhe do médico mostra as internações sob a responsabilidade dele e os atendimentos em curso.
- Agendar consulta para um paciente internado mostra o aviso "Paciente internado em {leito}".
- Inativar ou excluir paciente e inativar médico respeitam as pendências nos módulos.

## Gestão e conta

Telas da Onda 2 (versões 2.1.0 a 2.3.0) que valem para o hospital todo:

| Rota                | Tela                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/relatorios`       | Relatórios de leitos, emergência, farmácia, agenda e diagnósticos (CID-10), até 12 meses; CSV, XLSX e PDF        |
| `/relatorios/:tipo` | Um relatório: resumo, tabelas e gráfico. Os números são os mesmos do Painel (as mesmas funções)                  |
| `/notificacoes`     | Todas as notificações do perfil, com filtro, e as preferências de aviso                                          |
| `/configuracoes`    | Parâmetros (com faixa e histórico), Feriados, Usuários e Auditoria; atalho para a Estrutura (Administrador)      |
| `/perfil`           | Meu perfil: dados e foto, senha, segundo fator, sessões abertas e preferências (tema, página inicial, densidade) |

- **Notificações:** calculadas a partir da situação de agora (alertas da emergência e dos leitos,
  pedidos de leito, estoque, consultas em período bloqueado), cada grupo para os perfis que
  agem nele; o servidor guarda só quem leu. O sino atualiza a cada 30 s.
- **Parâmetros:** tempos-alvo, prazos e limites das regras. Valem a partir da próxima operação; o
  que já foi gravado (o prazo de uma triagem) não muda.
- **Campos de data e hora:** componente próprio, sempre `dd/mm/aaaa` e `hh:mm` (24 h), com
  calendário acessível pelo teclado, qualquer que seja o idioma do navegador.

## Estrutura de pastas

Desde a Fase 24, o repositório é um monorepo com workspaces do npm (D22):

```
packages/dominio/src/               # @medicore/dominio — usado pelo app e pela API
├── types/                          # tipos do domínio (cadastros, leito, internação, emergência, farmácia)
├── schemas/                        # esquemas zod — um por entidade, no formulário, no serviço e na API
├── i18n/pt-BR.ts, i18n/pt-BR/      # todos os textos (gerais e de cada módulo, sob demanda)
├── config/                         # limites, setores e faixas de sinais vitais
├── utils/                          # datas, agenda, fila (A7), FEFO, alergia, compatibilidade de
│                                   #   leito, sinais vitais, consistência (INV-1 a INV-10)
├── seeds/                          # dados de exemplo (A16), os mesmos no navegador e no banco
├── erros.ts                        # classes de erro (E-01 a E-22)
├── contrato/                       # contrato da API: erros nos dois sentidos e padrão das listas
└── monitoramento/limpeza.ts        # remoção de dados pessoais antes do Sentry
apps/web/                           # @medicore/web — o app (React + Vite)
├── src/
│   ├── main.tsx, App.tsx, router.tsx
│   ├── services/                   # regras de negócio no modo navegador
│   │   ├── repositorio.ts          # memória + localStorage: transação, versão, abas, migrações
│   │   └── api/                    # modo API: as mesmas assinaturas, chamando /api/v1 (Fase 27)
│   ├── hooks/ components/ pages/   # telas
│   ├── monitoramento/              # Sentry no navegador (Fase 23)
│   └── __tests__/                  # Vitest + Testing Library
├── e2e/                            # Playwright (cenários, teclado, axe)
└── scripts/                        # varredura de textos, medição e comparação do pacote
apps/api/                           # @medicore/api — Fastify + PostgreSQL + Drizzle (Fase 24)
├── src/banco/                      # esquema, conexão, migração, semeadura, conversão (cifra)
├── src/http/                       # tradutor de erros, ETag/If-Match, listas
├── src/rotas/                      # rotas em /api/v1
├── src/servicos/                   # cadastros, agenda e módulos (unidade de trabalho, Fase 26)
├── src/acesso/                     # login, sessão, MFA, perfis e a guarda das rotas (Fase 28)
├── src/auditoria/                  # consulta, leituras sensíveis e cadeia de hash (Fase 29)
├── src/seguranca/                  # cifra de campos, chaves (KMS), cópia e restauração (Fase 30)
├── src/rotinas/                    # rotinas do dia (invariantes, auditoria, cópia, retenção)
├── drizzle/                        # migrações (0001: EXCLUDE, papel da aplicação, colação pt-BR)
└── test/                           # testes contra o PostgreSQL (restrições, semeadura, contrato)
docs/backend/                       # inventário dos serviços e o OpenAPI gerado
docs/OPERACAO.md                    # backup, restauração, chaves e TLS (Fase 30)
docs/POLITICA_DADOS.md, docs/PLANO_INCIDENTE.md # guarda e incidente (minutas, Fase 30)
docker-compose.yml, infra/postgres/ # banco local
```

## Ambientes, login e LGPD

Desde a versão 2.0.0, o MediCore pode guardar dados reais, **só no ambiente de produção** e só
depois da lista de liberação (`docs/backend/PUBLICACAO.md`, seção 9.7).

| Ambiente                 | Onde                                              | Dados                                            | Login                                         |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------ | --------------------------------------------- |
| **Produção**             | projeto próprio no Google Cloud e na Vercel       | **reais**; o banco nasce vazio e nunca é semeado | contas convidadas; segundo fator obrigatório¹ |
| **Demonstração**         | endereço público da Vercel                        | fictícios, restaurados todo dia de madrugada     | contas de demonstração (um botão por perfil)  |
| **Homologação**          | prévia de cada PR                                 | fictícios                                        | contas de demonstração                        |
| Modo navegador (sem API) | `npm run dev:web`, ou a Vercel sem `VITE_API_URL` | fictícios, **só no navegador** (`localStorage`)  | sem login (tudo liberado)                     |

¹ Para Administrador e Gestão.

**Login e perfis (Fase 28).**

- **Como entra:** e-mail e senha (Argon2id), com bloqueio progressivo depois de erros. A sessão fica
  num cookie do próprio app, expira com 30 min sem uso e com 12 h no total.
- **Perfis:** são 7 (Administrador, Recepção, Enfermagem, Médico, NIR, Farmácia e Gestão). Cada rota
  da API confere a permissão da ação, negada por padrão, e as telas escondem o que o perfil não pode
  fazer.
- **Contas:** a primeira é criada com
  `npm run acesso:primeiro-admin -w @medicore/api -- "Nome" email`, que mostra o link do primeiro
  acesso. As outras são convidadas em **Configurações → Usuários**.

**Auditoria (Fase 29).**

- **O que registra:** quem viu ou mudou cada registro, quando e de onde. As gravações são
  registradas por gatilhos no banco, na mesma transação, com o antes → depois. As leituras
  sensíveis (cadastro, CPF completo, alergias, atendimento, internação, dispensação, exportação) são
  registradas pela API.
- **Proteção:** a trilha é só de inclusão e tem uma cadeia de hash por dia, conferida todo mês.
- **Onde consultar:** em **Configurações → Auditoria** (Administrador e Gestão), com filtros e CSV.
  O **relatório ao titular dos dados** (LGPD, art. 18) fica no menu "⋯" do paciente.

**Criptografia, backup e guarda (Fase 30).**

- **Em trânsito:** HTTPS com HSTS e CSP estrito, no app e na API, e TLS obrigatório com o banco.
- **Campos cifrados:** CPF, telefone e e-mail de pacientes e médicos ficam **cifrados no banco**
  (AES-256-GCM), com a chave aberta pelo Cloud KMS. A busca por CPF ou telefone acha pelo número
  **inteiro**.
- **Backup:** PITR de 7 dias, mais uma cópia diária guardada 35 dias num bucket de outro projeto,
  com bloqueio de retenção. A restauração é testada todo mês
  (`npm run backup:conferir -w @medicore/api`). Roteiros em `docs/OPERACAO.md`.
- **Guarda e descarte:** `docs/POLITICA_DADOS.md`. O prontuário é guardado por no mínimo 20 anos, e
  por isso a retenção automática dos módulos não roda na produção.
- **Incidentes:** `docs/PLANO_INCIDENTE.md`, com a comunicação à ANPD e aos titulares.

> As duas últimas são **minutas**: dependem da aprovação do jurídico antes do primeiro dado real.

Para testar o estado de erro das telas, crie um `.env.local` com `VITE_SIMULAR_ERRO=true` (veja
`.env.example`) e reinicie o `npm run dev`.

## Como adicionar ou alterar textos

Nenhum texto visível fica escrito direto no código. Para adicionar um texto:

1. Inclua a chave em `packages/dominio/src/i18n/pt-BR.ts`, no grupo da área correspondente.
2. Use no componente: `{t.pacientes.novoTexto}`.
3. Rode `npm run i18n:verificar` para conferir que nada ficou de fora.

Textos que dependem de números são funções, para tratar singular e plural:
`t.leitos.leitos(1)` → "1 leito", `t.leitos.leitos(34)` → "34 leitos".

| Dado     | Formato           | Onde                    |
| -------- | ----------------- | ----------------------- |
| Datas    | `dd/mm/aaaa`      | `src/utils/datas.ts`    |
| Horas    | 24h               | `src/utils/datas.ts`    |
| CPF      | `000.000.000-00`  | `src/utils/mascaras.ts` |
| Telefone | `(00) 00000-0000` | `src/utils/mascaras.ts` |
| CEP      | `00000-000`       | `src/utils/mascaras.ts` |
| CRM      | `123456/SP`       | `src/utils/mascaras.ts` |

## Tema e cores

As cores ficam em `src/index.css` como tokens do Tailwind (`bg-primary`, `text-text-muted`,
`bg-card`…), com valores próprios para o tema escuro.

- O modo escuro é ativado pelo atributo `data-theme="dark"` no `<html>`.
- A escolha fica salva no `localStorage`, na chave `medicore-tema`.
- Sem escolha salva, o sistema segue o tema do sistema operacional.

## Componentes de UI

Os componentes base ficam em `src/components/ui/`. Com `npm run dev`, a página interna **/ui**
mostra todas as variantes:

- formulário: campos, máscaras, combobox;
- listagem: tabela, paginação, filtros, menu de ações;
- feedback: diálogos e avisos.

A página também tem o botão de restaurar os dados de exemplo.

## Qualidade

- **Testes (2.3.0):** 1.661 testes Vitest.
  - **Por pacote:** app 710 (92,1% de linhas), domínio 458 (97,6%) e API 493 (98,2%). A API roda
    contra um PostgreSQL 16 de verdade.
  - **Metas mínimas:** domínio ≥ 90%, serviços da API ≥ 85%, `components/ui/` ≥ 70%.
  - **Regras dos módulos:** testadas nos serviços, no navegador e na API, com as invariantes INV-1
    a INV-11 conferidas depois de cada operação e num teste de 500 operações aleatórias, também
    contra o banco.
  - **Permissões:** a matriz ação × perfil é 100% testada.
  - **Ponta a ponta (Playwright):** 176 testes no modo navegador; 36 no modo API, com os
    20 cenários, o login, a auditoria e o CSP.
- **Acessibilidade:**
  - **axe:** 0 violações WCAG 2.2 AA e boas práticas em todas as rotas, nos temas claro e
    escuro. Também foi verificado com diálogos, busca e resumo de erros abertos, e em 375 px.
  - **Teclado:** navegação completa, inclusive no seletor de leito, na grade de leitos, na fila,
    nos sinais vitais e nos itens da dispensação. Ao salvar com erros, o foco vai para o 1º campo
    inválido na ordem da tela, e cada mudança de rota é anunciada.
  - **Cor nunca sozinha:** risco e situação do leito têm sempre texto e ícone (conferido em escala
    de cinza).
  - **Gráficos:** têm descrição em texto e tabela para leitores de tela.
  - **Leitor de tela (NVDA):** ainda não testado. Os roteiros (cadastros, Painel, internar,
    triagem e dispensar) estão em [`docs/VERIFICACAO_MANUAL.md`](docs/VERIFICACAO_MANUAL.md),
    assim como a revisão das mensagens de erro e dos termos dos módulos.
  - **Campos de data:** componente próprio (`dd/mm/aaaa`, `hh:mm`), com o calendário no padrão
    de seletor de data do WAI-ARIA; o e2e confere com o navegador em inglês.
- **Lighthouse (desktop):** Painel e listas 99 · 100 · 100 · 100 (no modo API, Painel 99 e
  módulos 96–97, Fase 27). Nas telas dos módulos (mapa,
  fila, atendimento, estoque, dispensar), Desempenho de 94 a 97 e 100 nas outras categorias.
- **Desempenho:**
  - cada módulo e os gráficos são carregados sob demanda, em pacotes próprios; os indicadores do
    Painel também (161,4 kB gzip no carregamento inicial; 152,8 kB no modo API);
  - **API:** p95 de 35 ms no uso real simulado com 50 usuários (k6, Fase 27);
  - com 1.000 pacientes e 3.000 consultas, toda busca responde em menos de 100 ms;
  - com 600 pacientes, 2.000 consultas e os módulos no teto, fila, mapa e estoque respondem em
    menos de 15 ms;
  - a primeira semeadura dos dados de exemplo (cerca de 950 KB) leva por volta de 100 ms.

## Deploy

**Versão publicada:** https://medicore-heltonhelenos-projects.vercel.app (demonstração, no modo
navegador até a API ser publicada; acompanha a `main`).

- **App:** Vercel. O projeto `medicore` é a demonstração; a produção tem um projeto próprio.
- **API e banco:** Google Cloud em São Paulo (Cloud Run, Cloud SQL, Cloud KMS). O passo a passo dos
  três ambientes, inclusive a produção (só a partir de uma tag `v*`, com aprovação), está em
  `docs/backend/PUBLICACAO.md`.

- O projeto `medicore` na Vercel está ligado a este repositório no GitHub.
- Cada push na `main` gera uma nova versão de produção. Pushes em outras branches geram prévias,
  que só abrem para quem tem acesso ao time na Vercel.
- **A `main` é protegida** (Fase 41): só entra por PR, com o check `verificacoes` verde e a branch
  atualizada, sem exceções. A regra está em `.github/rulesets/main.json`; como aplicar e conferir,
  e o modelo de PR, em `docs/REVISAO_PR.md`.

### Monitoramento de erros (Fase 23)

Os erros de produção vão para o **Sentry**, sem dados pessoais (D34). O SDK só carrega quando há a
chave e o navegador está livre (ou no primeiro erro), e não pesa no pacote inicial (+0,4 kB).

| O que vai                                                                                                                                        | O que nunca vai                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tipo do erro, pilha (arquivo e linha), rota sem parâmetros (`/pacientes/:id`), versão, ambiente, navegador, origem (`rota`, `dados` ou `global`) | Nomes (texto entre aspas), CPF, CNS, e-mail, telefone, CEP, qualquer sequência longa de números, busca e âncora da URL, cabeçalhos, cookies, corpo de requisições, variáveis da pilha, o que foi digitado e o texto dos botões clicados |

- **Não vão:** erros esperados (validação, conflito, concorrência, não encontrado, 404).
- **Tela de erro (E-09):** mostra o "código do erro para o suporte" (os 8 primeiros caracteres do
  evento), para achar o caso no Sentry.
- **Variáveis na Vercel** (_Settings → Environment Variables_):

  | Variável                        | Ambientes           | Para quê                                                                     |
  | ------------------------------- | ------------------- | ---------------------------------------------------------------------------- |
  | `VITE_SENTRY_DSN`               | Production, Preview | Liga o monitoramento (chave pública do projeto)                              |
  | `SENTRY_AUTH_TOKEN`             | Production, Preview | Envia os mapas de código no build e os apaga de `dist/` (não são publicados) |
  | `SENTRY_ORG` e `SENTRY_PROJECT` | Production, Preview | Organização e projeto (`medicore-web`)                                       |

  Sem elas, o app funciona igual, só que sem monitoramento. Uma falha no envio dos mapas aparece
  no log do build, mas não o interrompe.

- **Limpeza:** `packages/dominio/src/monitoramento/limpeza.ts` (a mesma no navegador e na API),
  coberta por um teste que manda um paciente inteiro e confere que nada dele sai.

### Integração contínua (Fase 22)

O workflow `.github/workflows/verificacoes.yml` roda em todo PR e em todo push na `main`:

| Job                                | O que faz                                                                                                                                             |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, formato e textos             | `lint`, `format:check`, `i18n:verificar` e `typecheck`                                                                                                |
| Testes e cobertura (domínio e app) | `test:coverage` do domínio e do app, com as metas; anexa o relatório `cobertura`                                                                      |
| API e banco                        | Testes da API contra o PostgreSQL 16 (Testcontainers), testes de contrato e `build:api`                                                               |
| Build e pacote inicial             | `build` e `pacote:medir` (reprova com textos dos módulos no pacote inicial). No PR, comenta a diferença para a `main` e avisa se crescer mais de 5 kB |
| Ponta a ponta (1/2 e 2/2)          | `test:e2e` dividido em duas partes; anexa o relatório e os traces quando falha                                                                        |
| `verificacoes`                     | Só passa se os jobs acima passarem. É o check obrigatório                                                                                             |

- **Publicar só com tudo verde:** em _Settings → Build and Deployment → Deployment Checks_ do
  projeto na Vercel, adicione o check `verificacoes` do GitHub. A Vercel continua gerando a versão
  a cada push na `main`, mas só a coloca no endereço de produção quando o check passar. Para
  publicar mesmo assim (emergência), use _Force Promote_ na página da versão.
- **Aviso de falha:** o GitHub manda e-mail a quem fez o push quando uma execução falha
  (_Settings → Notifications → Actions_ da conta, ligado por padrão).
- **Proteger a `main`** (exigir PR e o check `verificacoes`) é a Fase 41 (BL-61).
- No modo navegador (sem `VITE_API_URL`), cada visitante tem os próprios dados, gravados só no
  navegador dele.

O projeto já vem configurado para dois serviços. Nos dois, as rotas do React Router funcionam ao
recarregar a página.

- **Vercel:** `vercel.json` — importe o repositório em vercel.com ou rode `npx vercel`.
- **Netlify:** `netlify.toml` — importe o repositório em app.netlify.com ou rode
  `npx netlify deploy --prod`.

A página interna `/ui` existe apenas em desenvolvimento e não vai para a build de produção.

## Andamento

Os planos concluídos, com checklists por fase, estão arquivados em `docs/planos/`:

- `PLANO_IMPLEMENTACAO_MEDICORE.md` — Painel, Fases 1–7;
- `PLANO_CADASTROS_MEDICORE.md` — especificação dos cadastros, backlog revisado e próximo passo;
- `PLANO_EXECUCAO_CADASTROS.md` — tarefas das Fases 8–14, diário e lições aprendidas.

- `PLANO_OPERACOES_MEDICORE.md` — especificação dos módulos operacionais (leitos, emergência e
  farmácia);
- `PLANO_EXECUCAO_OPERACOES.md` — tarefas das Fases 15–21, diário, números finais e lições
  aprendidas.

O resumo de cada fase está em `docs/PR_FASE_<N>.md`. O backlog, ainda em uso, fica em
`BACKLOG_MEDICORE.md`, na raiz.

Planos ativos, na raiz:

- `PLANO_MELHORIAS_MEDICORE.md` — especificação das 40 melhorias do backlog (decisões, processos,
  regras, riscos e critérios de aceite);
- `PLANO_EXECUCAO_MELHORIAS.md` — tarefas por processo das Fases 22–64, em 4 ondas (versões 2.0.0
  a 3.x).

- [x] Fases 1–7 — Painel (configuração, layout, componentes, cards, grade, qualidade)
- [x] Fases 8–14 — Cadastros, agenda e qualidade (versão 1.1.0)
- [x] Fase 15 — Fundação dos módulos operacionais (regras, serviços, dados de exemplo, invariantes)
- [x] Fase 16 — Componentes compartilhados
- [x] Fase 17 — Gestão de leitos
- [x] Fase 18 — Emergência
- [x] Fase 19 — Farmácia
- [x] Fase 20 — Integração com o Painel e os cadastros
- [x] Fase 21 — Qualidade, testes e entrega
- [x] Encerramento — versão 1.2.0 (publicada em 13/11/2026)

**Pendências manuais:** o teste com o leitor de tela NVDA, a revisão das mensagens de erro e dos
termos dos módulos por quem não é desenvolvedor, e os testes com duas abas (roteiros em
`docs/VERIFICACAO_MANUAL.md`).

- [ ] Etapa 0 — Publicar a 1.2.0, acessos e decisões da Onda 1 (falta o que depende de você)
- [x] Fases 22–30 — Onda 1: CI, monitoramento, backend, login, auditoria, backup (código pronto)
- [x] Encerramento 1 — versão 2.0.0 (`docs/RELEASE_2.0.0.md`). Dados reais: depois da lista de
      liberação (`docs/backend/PUBLICACAO.md`, seção 9.7)
- [x] Fases 31–40 — Onda 2: agenda e bloqueios, documentos, alergias, estrutura, CID-10,
      relatórios, notificações, configurações, perfil e campo de data (código pronto)
- [x] Encerramento 2 — versão 2.3.0 (`docs/RELEASE_2.3.0.md`, com as notas da 2.1 e da 2.2)
- [ ] Fases 41–56 — Onda 3 (versões 2.4–2.9)
- [ ] Fases 57–64 — Onda 4, só os itens aprovados (versão 3.x)

**Próximo passo:** criar as tags `v2.1.0`, `v2.2.0` e `v2.3.0` (comandos em
`docs/RELEASE_2.3.0.md`), publicar a API nos três ambientes, cumprir a lista de liberação e aprovar
as decisões da Onda 3 (D45–D57). Depois, a Fase 41 (proteger a `main`, BL-61), antes de qualquer
outra.
