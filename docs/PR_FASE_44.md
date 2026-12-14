# Fase 44 — Encaixes e lista de espera (BL-12)

- **Branch:** `feat/fase-44-encaixes`, sobre a `feat/fase-43-calendario`. A Fase 43 ainda não foi
  mesclada, e a BL-12 depende dela (recomendado). Mescle o PR da 43 antes deste.
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 44.0 a 44.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-12.1 a BL-12.4, D47, R-EN1

## Resumo

- **Encaixe:** a Recepção ou o médico marca uma consulta **fora da grade**, com justificativa. Ela
  pode sobrepor outra consulta e ficar fora do expediente, e aparece com o selo "Encaixe".
- **Lista de espera:** pacientes aguardando um médico, ou qualquer médico de um departamento.
  Quando uma consulta é **cancelada ou reagendada**, o horário liberado aparece com quem chamar,
  e a Recepção recebe o aviso no sino. **Nada é agendado sozinho** (D47).

A D47 foi seguida como recomendada (o pedido de executar a fase).

### Encaixe (BL-12.1)

- **No formulário de agendar e reagendar:** a caixa "Agendar como encaixe (fora da grade)" troca
  a grade de horários por:
  - um campo de hora livre e a justificativa (obrigatória);
  - quantos encaixes o médico já tem no dia;
  - o aviso do que o encaixe sobrepõe (D47: "aviso de sobreposição") e de quando fica fora do
    expediente.
- **Regras:**
  - continuam o horário passado (R-C1), a antecedência (R-C8) e a agenda do paciente (R-C4);
  - **R-EN1:** nunca num bloqueio, mesmo fora do expediente. É conferido à parte, porque a
    disponibilidade diz "fora do expediente" antes de olhar o bloqueio;
  - **R-EN2 (nova):** no máximo `agenda.encaixesPorDia` encaixes por médico e dia, com 2 de padrão,
    0 a 10, em Configurações → Parâmetros. Os cancelados não contam; 0 desliga os encaixes;
  - a consulta da grade não cai sobre um encaixe (E-04), e a grade mostra o horário como ocupado.
- **No banco (migração `0016`):** coluna `consultas.encaixe` (`{ justificativa }`). O `EXCLUDE`
  da `0001` passa a valer só para as consultas da grade (`encaixe IS NULL`). A consulta da grade
  sobre um encaixe é recusada pela regra, dentro da trava da agenda do médico.
- **Histórico:** "Encaixe: {justificativa}" no evento da consulta e a atividade "Encaixe de … com …".
- **Selo "Encaixe":** na agenda do dia, na semana (Fase 43) e no detalhe, onde também aparece a
  justificativa.
- **Mover para outro horário:** arrastar ou "Mover para…" (Fase 43) leva a consulta para a grade e
  tira o encaixe.

### Lista de espera (BL-12.2, BL-12.4)

- **`/consultas/espera`**, com o link "Lista de espera" na agenda:
  - os horários liberados no alto e a lista embaixo;
  - filtros de situação, médico e departamento;
  - no celular, a lista vira cartões.
- **Incluir:**
  - campos: paciente, médico (ou "qualquer médico do departamento"), períodos aceitos (manhã e
    tarde), prioridade (urgente, alta, normal) e uma observação sem dado clínico;
  - regras: paciente e médico ativos, departamento conhecido;
  - **R-LE1:** o mesmo paciente não espera duas vezes pelo mesmo médico (ou departamento).
- **Sair da lista:**
  - **por pedido:** "desistiu" ou "outro motivo" (com detalhe);
  - **automática:** ao agendar o paciente, na mesma transação, os pedidos que a consulta atende
    saem com o motivo "agendado" e o link da consulta;
  - nada é apagado: a saída fica no pedido e na auditoria.
- **Vencimento:** depois de `agenda.esperaValidadeDias` (90 dias pelo padrão, como a BL-12.4) o
  pedido aparece como **vencido** (destacado) e deixa de ser sugerido. É calculado na leitura, sem
  rotina, como as consultas atingidas da Fase 31.
- **Permissões:** a lista é da agenda (`agenda.editar`: Administrador, Recepção, Médico, como a
  matriz de perfis). Ler é `ver`.

### Horário liberado (BL-12.3) e A25

- **O que conta como horário liberado:** uma consulta cancelada ainda no futuro, ou o horário de
  antes de um reagendamento, desde que esteja livre de novo. Não contam:
  - os horários num bloqueio (a consulta saiu por causa dele);
  - os que ficaram fora da disponibilidade de hoje;
  - os de médico inativo;
  - os de encaixes cancelados (eram fora da grade).
- **A25, quem chamar:**
  - entram os pedidos que aguardam (não vencidos), do mesmo médico ou de qualquer médico do
    departamento, cujo período aceita o horário. O paciente que liberou o horário fica de fora;
  - a ordem é a prioridade e, empatados, quem espera há mais tempo;
  - a tela mostra os 3 primeiros e "e mais N".
- **Onde aparece:**
  - **ao cancelar:** um aviso "N pacientes na lista de espera para este horário", com o botão
    "Ver a lista de espera";
  - **na página:** o horário ganha o foco e cada sugestão tem "Agendar", que abre o formulário
    com o paciente, o médico, o dia e a hora;
  - **no sino (Fase 37), grupo agenda (Recepção):** "Horário liberado: N pacientes na lista de
    espera", com o médico e a hora e sem dado clínico. Some quando o horário é ocupado.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 481 testes (+11), 97,5% das linhas                                       |
| App                 | 771 testes (+20), 92,3%                                                  |
| API                 | 524 testes (+12), 98,2%                                                  |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 185 e 6 pulados (+4)                                                     |
| e2e, modo API       | 50 (+4)                                                                  |
| Pacote inicial      | 162,3 kB (+0,9; a Onda 3 está em +0,9 de 5); 154,8 kB no modo API (+0,7) |

- **Domínio (`espera.test.ts`, 11):** situação e vencimento, R-LE1, saída ao agendar, A25 (ordem,
  período, médico × departamento, quem cancelou, vencido), vagas liberadas (cancelamento,
  reagendamento, já ocupada, passado, encaixe, bloqueio, médico inativo, fora da grade, a mais
  recente), a notificação, as regras do encaixe e os esquemas.
- **Serviços nos dois modos (`espera.service.test.ts` no app e `servicos/espera.test.ts` na API,
  11 cada, com as mesmas asserções):** encaixe sobre consulta, fora do expediente e na pausa;
  limite do dia; bloqueio; paciente ocupado; a grade não cai sobre o encaixe; justificativa; mover
  tira o encaixe; incluir, repetir, retirar, versão, saída ao agendar, vencimento; vaga por
  cancelamento e por reagendamento com a ordem da A25 e a vaga que some quando é ocupada.
- **API:**
  - o aviso da vaga no sino só para a Recepção, e 403 para a Enfermagem incluir
    (`notificacoes.test.ts`);
  - o `EXCLUDE` aceita o encaixe sobreposto (`restricoes.test.ts`);
  - a migração (17), o contrato, a matriz de permissões e a auditoria cobrem as rotas e a tabela
    novas.
- **Telas (`espera.paginas.test.tsx`, 7):** incluir pelo diálogo (e o R-LE1 nele), retirar com
  motivo, a vaga com o foco e os links de agendar, o encaixe no formulário (aviso de sobreposição,
  justificativa, selo), o limite na caixa do encaixe, o selo na agenda e o aviso depois de
  cancelar.
- **e2e, `cenario23-encaixes`** (os dois modos, 4):
  - encaixe fora do expediente com o selo na agenda;
  - o ciclo incluir → cancelar → aviso → horário liberado → agendar → saiu como "agendado";
  - axe no diálogo, na lista com a vaga e no formulário com encaixe;
  - 375 px sem rolagem horizontal.

Capturas da lista, do diálogo e do formulário com encaixe em 375 e 1280 px, claro e escuro,
conferidas.

## Achados

1. **O pacote inicial saltou 8,2 kB na primeira medição** (169,6 kB, acima do teto da onda). O
   serviço de consultas, que está no pacote inicial, passou a importar a lista de espera e os
   textos dela. Correções:
   - a saída ao agendar ficou num módulo mínimo (`services/espera-saida.ts`, com `utils/espera-base`);
   - os três textos que o agendamento usa foram para os textos-base;
   - o aviso depois de cancelar carrega o serviço sob demanda;
   - `utils/autor` puxava os textos inteiros dos módulos operacionais por uma frase ("Usuário de
     demonstração"), que foi para os textos-base;
   - os módulos pequenos novos do domínio entraram no grupo `dominio-base` (a mesma solução da
     Fase 37: sem isso, o empacotador picava o `index` em vários arquivos pequenos).

   Ficou em +0,9 kB.

2. **A lista não recarregava depois de incluir ou retirar:** o hook assinava as coleções da agenda,
   mas não a própria lista de espera. O teste de tela pegou; corrigido.
3. **O evento de reagendamento não guarda o médico de antes:** o horário liberado por um
   reagendamento que trocou de médico aparece com o médico novo. É raro, porque mover na semana
   mantém o médico. Item novo **BL-64**.

## Desvios e decisões

- **R-EN2 (limite por dia):** o plano (44.0.1, 44.1.1) pedia; a especificação (BL-12.1) só fala do
  bloqueio. Foi feito como parâmetro, com 2 de padrão, e 0 desliga os encaixes.
- **O encaixe é um campo da consulta**, não um tipo nem uma situação: as regras e as telas de
  consulta continuam valendo para ele.
- **Vencimento calculado,** sem rotina: o pedido vencido continua na lista, destacado, até alguém
  retirar (ou agendar).
- **Horário liberado calculado:** nada é gravado por vaga, como as notificações da Fase 37. A
  vaga some quando é ocupada.
- **Branch sobre a da Fase 43** (ainda não mesclada).

## Versão 2.4.0 (👤 tag)

A Fase 44 fecha a 2.4.0 (Fases 41–44). Como a 2.1.0 e a 2.2.0 (Encerramento 2), a versão
intermediária fica **só na tag**: os pacotes saltam no Encerramento 3, e as notas da 2.4 entram no
`RELEASE_2.9.0.md`. Depois de mesclar os PRs das Fases 43 e 44:

```
git checkout main && git pull
git tag -a v2.4.0 -m "MediCore 2.4.0 — revisão por PR, tempo real, calendário, encaixes e lista de espera"
git push origin v2.4.0
```

## Depende de você (👤)

- Merge do PR da Fase 43 e depois deste, cada um com o `verificacoes` verde (a regra da Fase 41
  ainda não foi aplicada no GitHub).
- Tag `v2.4.0` no merge deste PR.
- Leitor de tela (NVDA) na lista de espera e no formulário com encaixe.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
