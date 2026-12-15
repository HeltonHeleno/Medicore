# Fase 50 — Painel de chamada da emergência (BL-31)

- **Branch:** `feat/fase-50-painel-chamada`, sobre a `docs/fase-48-bloqueada`, que está sobre a
  `feat/fase-47-csv`. Mescle antes os PRs da 46, da 47 e o registro do bloqueio da 48.
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 50.1 a 50.F. A Fase 48 está bloqueada 🟥 (espera
  os validadores clínicos) e a 49 depende da licença do protocolo; por isso esta veio antes.
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-31.1 a BL-31.3, D53

## Resumo

A TV da sala de espera da emergência mostra quem foi chamado pelo **número do atendimento e a
sala**, nunca pelo nome. Mostra também a espera média por cor. Quem chama escolhe a sala, e a TV
muda sozinha.

A D53 foi seguida como recomendada (o pedido de executar a fase). É um item administrativo, sem dado
clínico na tela.

### A TV (BL-31.1)

- **`/painel-chamada`:** fora do layout do sistema e sem login de pessoa.
  - Chamada atual em destaque: "E-0012 — Dirija-se a Consultório 2".
  - As 4 chamadas anteriores, com a hora.
  - Tempo médio de espera por cor: a mesma conta do Painel (R-RL1, as últimas 24 h), mais quantos
    aguardam agora.
  - Botões "Tela cheia" e "Ativar o som das chamadas". O navegador só toca som depois de um clique.
- **O que nunca aparece:** nome, queixa, cor de quem foi chamado e o id do atendimento. A chave de
  cada chamada é número + momento.
- **Token de dispositivo (modo API):**
  - Em **Configurações › Painéis de chamada** (só o Administrador, `usuarios.administrar`), "Novo
    painel" cria a TV. O link `/painel-chamada#<token>` aparece **uma vez**; no banco fica só o hash.
  - A TV abre o link uma vez. O token sai da URL na hora e vira um cookie `HttpOnly` que só vai para
    as rotas do painel (`/api/v1/painel-chamada`). Um token no fragmento (`#`) não chega ao servidor
    nem aos registros de acesso.
  - **Revogar** desliga a TV na hora: o fluxo aberto fecha, e a TV mostra que o link não vale mais.
  - Criar, ligar e revogar ficam na auditoria. Quem liga aparece como "Painel de chamada (nome)".
  - Tabela `paineis_chamada` (migração `0019`).
- **No modo navegador** não há login: a TV abre direto em `/painel-chamada`, e a aba de
  Configurações traz só o atalho.

### Chamar na TV (BL-31.2)

- **No "Chamar" (E3):** campo novo "Sala ou consultório", obrigatório na tela e lembrado na aba,
  como o médico. A sala vai no evento `chamado` do atendimento (JSONB, sem coluna nova).
- **A lista de salas é fixa por enquanto:** Consultório 1 a 4, Sala de medicação, Sala de
  procedimentos. Cadastrar as salas é o **BL-68**.
- **Na API, a sala é opcional:** clientes antigos continuam chamando; sem sala, a chamada não vai
  para a TV. Sala fora da lista é E-01.
- **Na TV:** a chamada nova ganha a borda em destaque por 8 s, é anunciada para o leitor de tela
  ("Senha E-0012, dirija-se a Consultório 2.") e toca dois bipes, se o som estiver ligado.

### Atualização (BL-31.3)

- **Pelo canal da Fase 42:** `GET /painel-chamada/eventos`, com o cookie do painel e **só a
  coleção dos atendimentos**. O fluxo SSE saiu de `rotas/eventos.ts` para `eventos/fluxo.ts`, usado
  pelas duas rotas.
- **Sem o canal**, a TV consulta a cada 10 s. Com ele, relê a cada evento e a cada minuto (a espera
  média anda).
- **No navegador**, pelo repositório: a outra aba avisa.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 530 testes (+5), 96,0% das linhas                                        |
| App                 | 818 testes (+7), 92,2%                                                   |
| API                 | 572 testes (+7), 97,9%                                                   |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 195 e 9 pulados (+2)                                                     |
| e2e, modo API       | 61 e 2 pulados (+1 e 1 pulado)                                           |
| Pacote inicial      | 165,2 kB (+0,5; a Onda 3 está em +3,8 de 5); 156,3 kB no modo API (+0,4) |

- **Domínio (`painel-chamada.test.ts`, 5):** as 5 mais recentes, só número e sala; sem sala, com
  mais de 12 h ou no futuro ficam de fora; espera e aguardando por cor; o que entra na conta; a sala
  no esquema do chamado.
- **API (`painel-chamada.test.ts`, 7):**
  - sem o cookie, ou com token errado: 401;
  - a chamada com sala no corpo, sem nome, queixa nem id;
  - a sala no evento; sala fora da lista é E-01;
  - revogar desliga a TV; o token não volta na lista; a trilha de criar, ligar e revogar;
  - só o Administrador cadastra TVs;
  - o canal da TV recebe os atendimentos e não os pacientes; revogar fecha com `sessao`.
- **App (7):** o serviço do navegador; a TV (número e sala, nada do paciente; anúncio e som da
  chamada nova; anteriores); sem chamadas; Configurações nos dois modos (com login: o link uma vez,
  a lista, revogar); o canal do modo API (mudança, reserva de 10 s, reconexão, `sessao`).
- **`emergencia.paginas.test.tsx`:** o "Chamar" exige a sala e a lembra.
- **Contrato e matriz:** rotas novas no OpenAPI. A varredura das rotas GET do contrato pula as da TV
  (pedem o token do dispositivo).
- **e2e, `cenario27-painel-chamada`:**
  - **nos dois modos:** chamar com a sala; a TV com número e sala, sem nome nem queixa; a chamada
    seguinte aparece sozinha e a anterior vai para a lista; axe em 1920 × 1080;
  - **só na API:** o Administrador cria o painel, a TV (outro navegador, sem login) abre o link, o
    token sai da URL, e revogar desliga a TV;
  - **só no navegador:** a TV em 375 px, com chamadas, sem nada passando da tela.
- **`cenario5`:** escolhe a sala ao chamar.

Conferidas as capturas da TV em 1920 e 375 px, claro e escuro, de Configurações › Painéis de
chamada em 1280 e 375 px e do diálogo "Chamar" com a sala.

## Achados

1. **A espera por cor não cabia em 375 px:** a linha passava 7 px da tela. Agora quebra em duas
   linhas.
2. **Revogar levava até 1 minuto para a TV perceber** (a conferência do fluxo é por minuto).
   Revogar agora fecha na hora os fluxos do painel na mesma instância; as outras instâncias percebem
   na conferência.
3. **O 401 da TV abria o diálogo "Sua sessão terminou"** (o transporte trata todo 401 como sessão
   perdida). As rotas do painel ficaram de fora disso.
4. **A chave da chamada levava o id do atendimento.** O teste da API pegou; passou a ser número +
   momento.
5. **Pacote inicial:** os tamanhos de texto da TV geravam muitas classes únicas (+0,6 kB, quase
   tudo CSS). Ficaram em 4 tamanhos: +0,5 kB.
6. **A chamada feita num relógio adiantado sumia da TV:** o domínio descartava chamadas "no
   futuro", e a aba que chamou estava segundos à frente da TV (o e2e em 375 px pegou). Agora só o
   limite de 12 h para trás vale.
7. **Em 375 px o número e a sala passavam da tela,** e os quadros de baixo não encolhiam. Agora os
   tamanhos dependem também da largura, e os quadros encolhem.
8. **A TV ficava sempre clara:** fora do layout, ninguém aplicava o tema. Agora segue o tema salvo
   ou o do sistema.

## Desvios e decisões

- **Salas numa lista fixa** (BL-68 para cadastrá-las).
- **Sala opcional na API, obrigatória na tela:** quem chama pela API sem sala não aparece na TV.
- **"Chamar de novo"** quem não respondeu não está na BL-31.2. Virou o **BL-69**.
- **O som depende de um clique** em "Ativar o som" (regra dos navegadores). Depois disso, fica
  ligado enquanto a página estiver aberta.
- **O painel não mostra a cor da chamada:** a D53 diz "sem dados clínicos", e a cor diz a gravidade
  de quem está na sala.

## Depende de você (👤)

- Mesclar, nesta ordem e cada um com o `verificacoes` verde: o PR da 46, o da 47, o do registro do
  bloqueio da 48 (`docs/fase-48-bloqueada`) e este. A regra da `main` ainda não foi aplicada no
  GitHub.
- Conferir a leitura da TV a 5 m (50.F.1).
- Fase 48: indicar os validadores clínicos e decidir a D51 com eles.
- Tags `v2.4.0` e `v2.5.0`, se ainda não foram criadas.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
