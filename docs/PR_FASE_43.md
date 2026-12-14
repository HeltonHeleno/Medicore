# Fase 43 — Calendário semanal e mensal (BL-11)

- **Branch:** `feat/fase-43-calendario` (sobre a `main` com a Fase 42)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 43.0 a 43.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-11.1 a BL-11.3, D46

## Resumo

A agenda ganha duas visões, além da lista por dia (D7):

- **Semana:** uma grade com colunas por dia e linhas de 30 min. Dá para arrastar a consulta para
  outro horário.
- **Mês:** a contagem de consultas por dia, com os dias bloqueados destacados.

As duas aparecem nos botões "Semana" e "Mês" da agenda (`/consultas?visao=semana` e `?visao=mes`) e
são carregadas só quando escolhidas.

A D46 foi seguida como recomendada (o pedido de executar a fase): visões dia, semana e mês, com
arrastar e **"Mover para…"** como alternativa por teclado.

### Semana (BL-11.1)

- **A grade é uma tabela de verdade:**
  - legenda com o período e o filtro;
  - cabeçalhos de coluna (dia e data, "hoje", bloqueio do dia);
  - cabeçalhos de linha (horário).
- **As linhas:** vão das 07:00 às 19:00, de 30 em 30 min, e se estendem para cobrir consultas fora
  desse intervalo.
- **Os blocos:** cada um mostra o horário, o paciente, o médico (sem filtro por médico) e a
  situação. O nome acessível vem do próprio texto do bloco.
- **Filtros:** médico ou departamento, na URL como antes. Período, situação, o resumo do dia e a
  baixa em lote só existem na visão do dia e somem na semana e no mês.
- **No celular (até 767 px):** a grade vira **a lista do dia**. Sete botões escolhem o dia, abrindo
  no dia da URL, e a lista é a mesma da visão do dia, com as mesmas ações.

### Mês (BL-11.2)

- **A grade:** o mês completo em semanas (domingo a sábado), com os dias de fora do mês apagados.
- **Cada dia:**
  - mostra o total de consultas e quantas continuam agendadas;
  - é um link que abre a visão do dia com o mesmo filtro;
  - destaca com um fundo os bloqueios do dia inteiro;
  - marca o dia de hoje com `aria-current="date"`.
- **Bloqueios e feriados (Fase 31):** o feriado é o bloqueio do hospital com o motivo "Feriado" e vale
  sempre. O bloqueio de um médico só aparece com o filtro por esse médico.
- **Nova rota `GET /api/v1/consultas/contagem?de&ate`:** devolve `{data, total, agendadas}` por dia.
  - Por quê: a lista da agenda para em 1.000 consultas (`LIMITE_AGENDA`), e um mês inteiro passaria
    disso.
  - Período: no máximo 42 dias (a grade do mês); acima disso, ou com o início depois do fim, 422.
  - Regra de contagem: a mesma função conta nos dois modos (`contarPorDia`, no domínio).

### Reagendar (BL-11.3, D46)

- **Arrastar:** só consultas agendadas e só para quem pode editar a agenda (`agenda.editar`).
  1. Ao começar a arrastar, a grade busca os horários livres daquele médico nos 7 dias (com as mesmas
     regras do P10: expediente, bloqueios, outras consultas, o próprio paciente) e marca as linhas
     onde dá para soltar.
  2. Ao soltar, vale **o primeiro horário livre dentro da linha** (a linha tem 30 min; a grade do
     médico pode ser de 15 ou 20).
  3. O reagendamento é o mesmo do formulário (P10, com versão), e o conflito vira aviso (E-04).
  - Dias passados não recebem.
- **"Mover para…" (teclado):** no menu "⋯" do bloco, um diálogo com o novo dia e o seletor de horários
  da agenda (as setas movem, Espaço escolhe). Num conflito na hora de gravar, o diálogo mostra o erro,
  limpa a escolha e recarrega os horários.

## Testes

- **Domínio** (`calendario-agenda.test.ts`, 8): os dias da semana, as linhas, as células, a
  contagem por dia, os bloqueios por dia (hospital × médico, dia inteiro × parte) e o horário ao
  soltar.
- **Contagem nos dois modos** (`consultas.test.ts` da API e do app, mesmo bloco): bate com a agenda
  dia a dia; filtros por médico e departamento; erro acima de 42 dias e com o início depois do fim.
- **API** (`test/calendario.test.ts`, 3): a rota HTTP no mês atual dos dados de exemplo, os 422 e a
  ordem em relação a `/consultas/:id`.
- **App** (`calendario.paginas.test.tsx`, 9): grade e navegação, arrastar (sem horário e com
  horário), cancelada sem arrastar nem "Mover para…", "Mover para…" com sucesso e com conflito,
  feriado no cabeçalho, celular, mês com contagem, hoje e link, navegação entre meses.
- **e2e, `cenario22-calendario`** (os dois modos, 5):
  - arrastar com o mouse para outro dia e horário;
  - a mesma mudança só pelo teclado;
  - a contagem do mês e o link para o dia com o filtro;
  - axe na semana (com e sem filtro) e no mês;
  - em 375 px, a lista do dia, sem rolagem horizontal.

| Parte               | Resultado                                                                       |
| ------------------- | ------------------------------------------------------------------------------- |
| Domínio             | 470 testes (+8)                                                                 |
| App                 | 751 testes (+10)                                                                |
| API                 | 512 testes (+4)                                                                 |
| Contrato            | 61 testes                                                                       |
| e2e, modo navegador | 181 e 6 pulados (+5)                                                            |
| e2e, modo API       | 46 (+5)                                                                         |
| Pacote inicial      | 161,4 kB (−0,4; Onda 3 a partir de 161,4, teto +5); 154,1 kB no modo API (+0,3) |

A cobertura de linhas é de 97,6% no domínio, 92,3% no app e 98,2% na API.

Capturas da semana e do mês em 375 e 1280 px, claro e escuro, conferidas.

**Pacote:** as visões vão em pedaços próprios (`VisaoSemana`, `VisaoMes`). A contagem do mês, que o
serviço de consultas (no pacote inicial) usa, ficou num módulo pequeno à parte
(`utils/contagem-agenda.ts`). Antes disso, o serviço puxava o calendário inteiro e o pacote subia
1,4 kB.

## Achados do axe (corrigidos antes do PR)

- **`label-content-name-mismatch`:** os blocos da semana, os dias do mês e os botões de dia no celular
  tinham um `aria-label` diferente do texto visível. Isso atrapalha quem usa comando de voz ("clicar
  em 24"). O nome passou a vir do conteúdo: o texto completo fica oculto (`sr-only`) e os números
  visíveis ficam `aria-hidden`.
- **Contraste:** o bloco cancelado era esmaecido (`opacity-70`) e caía para 3:1. Agora a borda e o
  selo vermelhos já dizem a situação.

## Desvios e decisões

- **Contagem do mês por uma rota própria:** a especificação não pedia, mas a agenda paginada em 1.000
  não serve para o mês.
- **Linha de 30 min e "o primeiro horário livre da linha":** a grade do médico varia (15, 20 ou
  30 min), então a semana não tenta uma linha por horário de cada médico.
- **Feriados:** não há cadastro de feriados separado; são os bloqueios do hospital com o motivo
  "Feriado" (Fase 31).
- **Celular:** abaixo de 768 px a semana vira a lista do dia. O mês continua em grade, só com os
  números.

## Depende de você (👤)

- Leitor de tela: percorrer a semana e o mês com o **NVDA** (43.T.1).
- Merge com o `verificacoes` verde (a regra da Fase 41 ainda não foi aplicada no GitHub).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
