# Fase 31 — Agenda por dia da semana e bloqueios (BL-10)

- **Branch:** `feat/fase-31-agenda-bloqueios` (sobre a `main` com a 2.0.0)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 31.0 a 31.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-10.1 a BL-10.4, D36, A19, R-AG1, R-AG2

## Resumo

A primeira fase da Onda 2. Cada médico passa a ter os seus horários em cada dia da semana, e a agenda pode ser bloqueada por um período: férias, congresso ou feriado, de um médico ou do hospital todo. **Nenhuma consulta é cancelada sozinha** (R-AG2): as que caem num bloqueio aparecem para reagendar.

**Primeiro commit:** corrige a CI da `main`, que estava vermelha desde o merge da 2.0.0. O ensaio de restauração da Fase 30 chamava o `pg_dump` 16 por um caminho que o runner do GitHub não tem. O job da API passou a instalar o `postgresql-client-16`, e o teste procura o `pg_dump` em vez de supor o caminho.

### Horários por dia (BL-10.1, D36, R-AG1)

- **Formato novo:**
  - `disponibilidade.semana` tem 7 dias, de domingo a sábado, e cada dia tem de 0 a 3 janelas `{ inicio, fim }`;
  - a duração padrão continua uma só para o médico;
  - o horário único com pausa (`diasSemana`, `inicio`, `fim`, `pausa`) deixa de existir: a pausa virou o espaço entre duas janelas.
- **Validação (R-AG1):** as janelas de um dia ficam em ordem, sem sobreposição. Encostadas, como 12:00 e 12:00, valem. Cada janela tem pelo menos uma consulta da duração padrão. Os erros aparecem no campo certo ("segunda-feira, horário 2: Fim").
- **Migração:**
  - **banco:** `0007`, em SQL;
  - **navegador:** a v3 do `localStorage`.
  - As duas fazem a mesma conversão de `disponibilidadeDoFormatoAntigo` do domínio: os horários livres ficam iguais.
  - Um teste roda o `UPDATE` da migração sobre os 8 médicos de exemplo no formato antigo e compara com a função do domínio. Rodar de novo não muda nada.
  - A conversão fica fora da trilha da auditoria: é de formato, não uma edição.
- **Tela:**
  - no formulário do médico, os 7 dias, cada um com o botão do dia, os horários, "Adicionar horário" (até 3) e o "×" de cada horário;
  - "Copiar para terça a sexta" a partir da segunda;
  - a prévia conta os horários da semana ("80 horários de 30 min por semana");
  - o detalhe do médico mostra as janelas de cada dia;
  - mudar os horários continua avisando as consultas que ficam fora (A3), sem mexer nelas.

### A19 — horários livres com janelas e bloqueios

Os horários do dia são as janelas do dia da semana, menos os bloqueios que cruzam o período, menos as consultas marcadas.

- A grade começa no início de cada janela. Assim, uma janela que começa às 13:10 não perde 20 minutos.
- Agendar ou reagendar dentro de um bloqueio é recusado com o código `agenda_bloqueada` ("A agenda do médico está bloqueada neste horário").

### Bloqueios (BL-10.2 a BL-10.4, R-AG2)

- **Bloquear (BL-10.2):**
  - no detalhe do médico ou em **Consultas → Bloqueios**;
  - o período vai por dias inteiros ou com hora, e o motivo é férias, congresso, feriado ou outro, com observação opcional;
  - sem médico, vale para o hospital todo;
  - antes de gravar, a tela mostra quantas consultas o bloqueio atinge.
- **Consultas a reagendar (BL-10.3):**
  - a lista fica na página dos bloqueios, com filtro por bloqueio, e cada consulta tem "Reagendar" (P10) e "Cancelar consulta" (P11), com a sugestão de motivo "Agenda bloqueada";
  - a agenda mostra o aviso "N consultas em período bloqueado";
  - cada consulta atingida ganha o selo **"Em bloqueio: reagendar"**, na lista e no detalhe.
- **Encurtar e desfazer (BL-10.4):**
  - "atingida" é **calculado** na leitura, não gravado, então as consultas que saem do período voltam ao normal sem nenhum passo a mais;
  - desfazer remove o bloqueio, a auditoria guarda a linha e a atividade guarda o motivo.
- **Nos dois modos:** navegador (coleção `bloqueios`) e API (tabela `bloqueios_agenda`, 7 rotas, permissão `medicos.editar`, ou seja, Administrador, Recepção e Gestão).

## Desvios do plano

1. **Os horários ficam no cadastro do médico** (`disponibilidade.semana`), e não numa tabela `horarios_medico`. A edição continua sendo a do médico, com a mesma versão (R-G1) e o mesmo aviso das consultas afetadas. O campo "intervalo" deixou de ser preciso: a pausa é o espaço entre janelas.
2. **"Configurações → Feriados"** virou o bloqueio "hospital todo" na página dos bloqueios. A aba de Configurações chega na Fase 38 (38.4.1).
3. **O aviso no Painel** ficou para as notificações (BL-44.1, que já lista "consultas em período bloqueado"). O aviso fica na agenda e na página dos bloqueios.
4. **Grade:** o horário que caía na pausa (por exemplo 12:00, "Pausa") não aparece mais. A grade é janela por janela. Os horários livres são os mesmos.

## Achados

1. **CI da `main` vermelha depois da 2.0.0.** O teste supunha o caminho do `pg_dump` desta máquina. Foi corrigido no 1º commit (ver o Resumo).
2. **A tag `v2.0.0` está no commit errado.** Ela aponta para o merge da Fase 30 (`d32bafb`), em que o `package.json` diz 1.2.0. 👤 Mover para o merge da 2.0.0:

   ```sh
   git tag -f -a v2.0.0 4882936 -m "MediCore 2.0.0" && git push -f origin v2.0.0
   ```

3. **O pacote inicial subiu 4,0 kB na primeira medição.**
   - **Causa:** o Painel usa `useDados`, que passou a importar o serviço dos bloqueios, e a agenda usava um utilitário que também tinha os textos dos bloqueios.
   - **Correção:** os hooks foram para `useBloqueios.ts`, os textos para `i18n/pt-BR/bloqueios.ts` (como os dos módulos operacionais) e a descrição do período para `utils/bloqueios-texto.ts`.
   - **Resultado:** +1,2 kB, com 157,6 kB no modo navegador e 149,2 kB no modo API, para um teto de +5 kB na onda.
4. **A trilha da auditoria não era limpa entre os e2e do modo API.**
   - **Sintoma:** o cenário novo mudou a ordem dos testes, e a leitura que o teste da auditoria (Fase 29) procurava foi empurrada para fora da 1ª página do histórico por registros de outro teste no mesmo minuto simulado.
   - **Correção:** o `POST /_teste/reiniciar`, que só existe com `ROTAS_TESTE`, passa a limpar a trilha. O modo API roda um teste por vez.
5. **No e2e, o menu "⋯" fecha ao rolar a página** (comportamento do `MenuAcoes`). Quando o botão está no fim da página, o Playwright rola até ele e o menu fecha. O cenário 11 tenta de novo, sem mudar o componente.

## Números

| Indicador                  | Fase 30 / 2.0.0                     | Fase 31                                          |
| -------------------------- | ----------------------------------- | ------------------------------------------------ |
| Testes do domínio          | 244                                 | **263**                                          |
| Testes do app              | 594                                 | **607**                                          |
| Testes da API              | 410                                 | **422**                                          |
| Cobertura (linhas)         | domínio 96,5%, app 91,6%, API 97,7% | domínio **96,3%**, app **91,6%**, API **97,8%**  |
| Playwright, modo navegador | 140                                 | **143** (+ cenário 11 e axe dos bloqueios)       |
| Playwright, modo API       | 24 + 1 pulado                       | **25** + 1 pulado (+ cenário 11)                 |
| Pacote inicial (gzip)      | 156,4 kB; 147,7 kB no modo API      | **157,6 kB** (+1,2); 149,2 kB no modo API (+1,5) |
| Rotas da API               | —                                   | + 7 (bloqueios e atingidas)                      |

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, `actionlint`
- [x] A19 com os casos do plano: dia sem expediente, bloqueio parcial, do hospital todo, virada de dia
- [x] Testes de serviço dos bloqueios no navegador e os mesmos contra a API e o banco
- [x] Contrato das rotas novas: formato, ETag, 428, 412, 404, 422, 409
- [x] Permissões pela matriz automática; trilha da auditoria do bloqueio
- [x] e2e: férias → atingidas sem cancelar → reagendar uma → desfazer (`cenario11`, nos dois modos); axe em `/consultas/bloqueios`
- [x] Telas em 375, 768 e 1280 px, claro e escuro, com capturas conferidas (no celular, os horários do dia cabem numa linha)
- [ ] 👤 Sessão de uso (~10 min) e CI verde; mesclar **depois** do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
