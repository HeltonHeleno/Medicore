# Fase 37 — Notificações no sino do cabeçalho (BL-44)

- **Branch:** `feat/fase-37-notificacoes` (sobre a `feat/fase-36-relatorios`, ainda sem PR mesclado)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 37.0 a 37.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-44.1 a BL-44.4, D42

## Resumo

O sino do cabeçalho passa a funcionar. Ele mostra quantas notificações não lidas o perfil tem. O painel lista as mais recentes, e cada uma leva ao registro e fica lida ao abrir. Também há "Marcar todas como lidas", a página `/notificacoes` e as preferências de cada usuário.

A D42 foi seguida como recomendada (o pedido de executar a fase).

### Derivadas, não gravadas (D42)

As notificações são **calculadas a cada consulta**, a partir da situação de agora. Nenhuma é gravada uma a uma. Uma notificação some sozinha quando a situação se resolve: o paciente foi chamado, o estoque foi reposto ou a consulta foi reagendada.

O banco guarda só duas coisas: **quem leu cada uma** (pela chave) e **o que cada usuário desligou**.

| Grupo                     | Fonte                                                                                      | Quem recebe        |
| ------------------------- | ------------------------------------------------------------------------------------------ | ------------------ |
| **Emergência**            | Alertas A12: vermelho aguardando, acima do prazo, sem triagem, sinais de atenção           | Enfermagem, Médico |
| **Leitos e higienização** | Alertas A12: aguardando leito, observação longa, UTI, higienização atrasada, reserva longa | NIR, Gestão        |
| **Pedidos de leito**      | Pedidos pendentes                                                                          | NIR                |
| **Estoque da farmácia**   | Estoque baixo ou zerado; lote vencido com saldo                                            | Farmácia           |
| **Agenda bloqueada**      | Consultas em período bloqueado (BL-10.3), uma por bloqueio                                 | Recepção           |

- **A mesma função do Painel:** os alertas A12 saíram das duas cópias (navegador e API) para o domínio (`utils/alertas-operacionais.ts`). O Painel e o sino usam essa função.
- **Sem duplicar (37.1.2):** cada situação tem uma chave estável enquanto dura, por exemplo `estoque-med-1-baixo`. Se o estoque passa de baixo a zerado, vira outra notificação.
- **Sem dado clínico (37.1.2):**
  - nenhum texto traz nome de paciente, queixa ou motivo;
  - os sinais aparecem como "Sinais vitais de atenção", sem dizer quais;
  - o registro mostra o resto, para quem tem permissão;
  - os testes do domínio e da API conferem isso.
- **Obrigatórias (BL-44.4):** as de alta prioridade chegam mesmo com o grupo desligado:
  - paciente vermelho;
  - sinais de atenção;
  - laranja acima do prazo;
  - sem triagem;
  - estoque zerado;
  - pedido de leito vermelho.
- **O Administrador não recebe avisos:** ele não tem tarefa operacional na matriz.
- **A API lê só o que precisa:** apenas as coleções dos grupos do perfil. A Farmácia não faz ler atendimentos, por exemplo.

### O sino (BL-44.2, BL-44.3)

- **Botão:**
  - nome com o número, como "Notificações, 3 não lidas" (o número também aparece à vista);
  - painel no padrão "disclosure": Esc e clique fora fecham, e o foco volta ao botão;
  - agora aparece também no celular (antes ficava escondido).
- **Painel:**
  - as 10 mais recentes, com as não lidas primeiro;
  - cada uma com o local e há quanto tempo;
  - abrir leva ao registro e marca como lida;
  - "Marcar todas como lidas" e "Ver todas".
- **Anúncio:** as novas de alta prioridade são anunciadas uma vez (`aria-live="polite"`).
- **Atualização:** a cada 30 s até o BL-06 (Fase 42). No modo API, pela recarga que já existe (D26); no navegador, pelo relógio do sino. Também atualiza a cada gravação desta aba.
- **Leituras velhas:** quando a situação se resolve, a leitura sai. Se a situação voltar, a notificação volta como não lida. As leituras com mais de 90 dias saem pela rotina do dia (`notificacoes`).

### Página `/notificacoes` e preferências (BL-44.4)

- Todas as notificações do perfil, com o filtro "Não lidas", a prioridade e o grupo.
- Preferências por grupo: só os grupos do perfil aparecem, e os de alta prioridade chegam sempre. Ficam no servidor no modo API e no navegador no modo navegador.

### API

| Rota                                   | Para quê                                                      |
| -------------------------------------- | ------------------------------------------------------------- |
| `GET /notificacoes`                    | A lista do usuário e as não lidas (`Cache-Control: no-store`) |
| `POST /notificacoes/lidas`             | `{ chaves }` (as abertas) ou `{ todas: true }`                |
| `GET`/`PUT /notificacoes/preferencias` | Os grupos desligados (grupo fora do perfil é ignorado)        |

- **Migração `0012`:** cria `notificacoes_lidas` (usuário, chave e lida em; chave primária composta; índice pela data) e `notificacoes_preferencias`.
- As duas tabelas ficam sem auditoria: não guardam dado pessoal nem clínico.
- Qualquer perfil com sessão usa estas rotas; cada um vê só os seus grupos.

## Desvios do plano

1. **Sem a tabela `notificacoes`** (37.0.2). A especificação (D42), que prevalece, pede notificações derivadas. A guarda de 90 dias vale para as leituras.
2. **Sem "relatório pronto"** (BL-44.1): os relatórios da Fase 36 saem na hora.
3. **Preferências em `/notificacoes`**, não em "Meu perfil", que é da Fase 39 (39.4.1 leva para lá).
4. **O Administrador não recebe avisos.** A Gestão recebe só os de leitos.
5. **O ícone de mensagens continua só visual** (BL-46).

## Achados

1. **Pacote inicial:**
   - o sino carrega à parte, mas usava módulos da primeira tela. Na 1ª medição, isso os separou em arquivos próprios e o pacote subiu 1,1 kB;
   - o sino passou a importar menos (sem `useColecao`, `permissoes` e `acesso`);
   - no modo navegador, as funções pequenas do domínio que a primeira tela usa foram para um arquivo só (`dominio-base`, em `vite.config.ts`).
   - Resultado: o pacote **caiu 1,0 kB**, de 161,2 para 160,2 kB. No modo API ficou em 151,3 kB (+0,1). Lá o agrupamento não vale, porque várias dessas funções nem entram no pacote inicial (com ele, subia 3,7 kB).
2. **Testes de outras telas:** o conteúdo do painel fechado aparecia nas buscas por texto dos testes de outras telas. Agora o painel só tem conteúdo quando está aberto.
3. **Axe:**
   - o número do sino ficava em contraste baixo no tema escuro; agora usa o par `danger-bg`/`danger`;
   - "9+" não estava no nome do botão; agora o número aparece inteiro.

## Números

| Indicador                  | Fase 36                             | Fase 37                                              |
| -------------------------- | ----------------------------------- | ---------------------------------------------------- |
| Testes do domínio          | 393                                 | **404**                                              |
| Testes do app              | 670                                 | **676**                                              |
| Testes da API              | 471                                 | **478**                                              |
| Testes de contrato         | 61                                  | 61                                                   |
| Cobertura (linhas)         | domínio 97,8%, app 91,8%, API 98,1% | domínio **97,4%**, app **91,9%**, API **98,1%**      |
| Playwright, modo navegador | 164                                 | **169** (+ cenário 17 e o axe do sino e da página)   |
| Playwright, modo API       | 30 + 1 pulado                       | **31** + 1 pulado (+ cenário 17)                     |
| Pacote inicial (gzip)      | 161,2 kB; 151,2 kB no modo API      | **160,2 kB** (−1,0); **151,3 kB** no modo API (+0,1) |
| Rotas da API               | —                                   | + 4                                                  |

Na Onda 2, o pacote inicial do modo navegador está em +3,8 kB dos +5 kB de teto (baseline de 156,4 kB).

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, OpenAPI regenerado
- [x] Domínio:
  - cada fonte gera a notificação certa;
  - grupos por perfil;
  - nada de dado clínico;
  - a mesma chave entre as consultas;
  - a ordem;
  - desligados e obrigatórias;
  - contrato e cliente.
- [x] API:
  - cada perfil vê só os seus grupos; o Administrador, nenhum;
  - nenhum nome de paciente;
  - lida por usuário e "Marcar todas";
  - chave de fora ignorada;
  - a leitura de uma situação resolvida sai;
  - 422 na entrada inválida;
  - preferências;
  - guarda de 90 dias pela rotina.
- [x] Migração `0012`, matriz de permissões e OpenAPI
- [x] Navegador:
  - serviço (todos os grupos, leitura, situação resolvida, preferências);
  - sino: número no nome, Esc devolve o foco, abrir marca como lida, "Marcar todas", "Ver todas";
  - página: filtro, marcar todas, preferências.
- [x] e2e `cenario17`, nos dois modos: do sino ao registro → o número cai → "Ver todas" → "Marcar todas" → "Não lidas (0)". Axe com o painel aberto e em `/notificacoes`, claro e escuro
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (sino aberto e página)
- [ ] 👤 Sessão de uso (~10 min) com um perfil de cada grupo e CI verde. Mesclar **depois** do PR da Fase 36 e do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
