# Fase 48 — Prescrição eletrônica e aprazamento (BL-21)

- **Branch:** `feat/fase-48-prescricao`, sobre a `feat/fase-50-painel-chamada` (que está sobre a
  `docs/fase-48-bloqueada`, a `feat/fase-47-csv` e a `feat/fase-46-lembretes`). Mescle antes os PRs
  da 46, da 47, o registro do bloqueio da 48 e o da 50.
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 48.0 a 48.F.
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-21.1 a BL-21.5, D51, A21, R-RX1.

## Resumo

O médico prescreve pela internação. A enfermagem apraza e checa cada dose no plano de cuidados do
plantão, e a farmácia dispensa pela prescrição.

É a primeira fase clínica. Ela estava bloqueada (🟥) até você indicar os validadores e decidir a D51:

- **Assinatura:** login com senha e, para quem usa, o código do MFA.
- **Validade:** 24 h, com renovação.
- **Dose acima da máxima cadastrada:** alerta e justificativa.

**Validadores (D51):** são os papéis do plantão. O médico que atende o paciente no plantão prescreve,
assina, renova, suspende. Na troca de plantão, o médico que entrou assume a prescrição
("Assumir"); a assinatura continua a de quem prescreveu. A enfermagem e a farmácia do mesmo plantão
aprazam, checam e dispensam. A sessão de validação com uma equipe de plantão real (48.V.1) continua
com você, antes de usar com pacientes.

### Prescrever e assinar (BL-21.1, D51)

- **Card "Prescrição médica"** no detalhe da internação, com o botão "Prescrever" (só o Médico).
- **Até 20 itens.** Cada um tem:
  - medicamento do catálogo, dose, unidade, via e frequência (a cada 1–24 h, dose única ou "se
    necessário" com a condição);
  - duração em dias e observação, opcionais.
- **Alertas no item, na hora:**
  - alergia: A18, contra as alergias estruturadas;
  - dose acima da máxima cadastrada, na mesma unidade;
  - controlado: R-F7, só aviso.

  Alergia e dose acima da máxima pedem justificativa (E-01 no campo do item). A justificativa fica
  gravada no item.

- **Dose máxima por administração:** campo novo no cadastro do medicamento, opcional e preenchido
  pela farmácia. Nenhum valor de partida: não inventamos dado clínico.
- **Assinatura:**
  - **modo API, conta real:** a senha e, com MFA ativo, o código do autenticador, conferidos antes
    da transação. Os erros contam no bloqueio do e-mail (R-AU3). O médico que assina é o do usuário
    (D30).
  - **conta de demonstração:** não tem senha, então confirma na tela.
  - **modo navegador (sem login):** escolhe o médico e confirma.
- **Depois de assinada, a prescrição não muda** (R-RX1). Só se suspende um item ou se renova.
- **Uma prescrição ativa por internação** (`prescricao_ativa`, 409).

### Validade, renovação e troca de plantão (R-RX1, BL-21.5)

- **Vale 24 h** a partir da assinatura. "Vencida" é calculada na leitura; nada é gravado quando
  vence.
- **"Renovar por 24 h"** abre a prescrição com os itens que não foram suspensos. O médico revisa e
  assina de novo; a anterior fica "Renovada".
- **O item igual continua o aprazamento:** mesmo medicamento e mesma frequência seguem a sequência
  de horários, e a enfermagem não apraza de novo.
- **"Assumir a prescrição":** o médico que entrou no plantão passa a ser o responsável. Com login,
  o médico é o do usuário; sem login, ele é escolhido na tela.
- **"Suspender" um item** com motivo: as doses dele saem do plano.
- **A alta encerra a prescrição** (alta, óbito ou transferência externa). Desfazer a alta reabre a
  que aquela alta encerrou.

### Aprazar (BL-21.2, A21)

- **A21:** a enfermagem escolhe o primeiro horário; os outros saem da frequência até o fim da
  validade, ou da duração se acabar antes.
  - Dose única: só o primeiro horário.
  - "Se necessário": nenhum horário.
  - O primeiro pode ser até 1 h antes da assinatura (a dose dada na urgência).
- **Prévia dos horários** no diálogo antes de gravar.
- **Ajustar um horário pendente,** com motivo (BL-21.2): o ajuste fica no histórico do item.

### Plano de cuidados e checagem (BL-21.3)

- **Nova aba "Plano de cuidados"** em Leitos (`/leitos/aprazamento`). Plantões (D51): diurno 7h–19h
  e noturno 19h–7h, no fuso do hospital.
- **Doses do plantão por horário e leito,** com filtro por setor. Entram também as pendentes de
  antes do plantão, que aparecem como atrasadas.
- **Checagem:**
  - "Administrado", com a hora;
  - "Não administrado", com o motivo (recusa, jejum, ausência ou outro, com detalhe);
  - "Adiar", para depois do horário e dentro da validade.
- **A aprazar:** os itens novos, com o botão "Aprazar".
- **Se necessário:** "Registrar administração", com a última vez.
- **Dose atrasada há mais de 1 h** vira notificação no sino da Enfermagem (A12, grupo novo "Doses
  atrasadas"). A notificação mostra só o leito e o horário, sem o paciente nem o medicamento
  (37.1.2).

### Dispensar pela prescrição (BL-21.4)

- **"Dispensar pela prescrição"** no card, para a Farmácia. Abre a dispensação (F3) já com o
  paciente, o médico do plantão e os itens.
- **Quantidade sugerida:** uma unidade por dose das próximas 24 h, editável. A dose está em mg ou
  mL e a unidade de dispensação é comprimido ou ampola: não convertemos.
- **Medicamento fora da prescrição** pede justificativa: alerta `fora_da_prescricao`, gravado na
  dispensação e mostrado no detalhe.
- **A dispensação guarda a prescrição** (`dispensacoes.prescricao_id`). A dispensação avulsa, sem
  prescrição, continua.

### Banco e API

- **Migração `0020`:**
  - tabela `prescricoes`, com itens, aprazamento, checagens e eventos em JSONB;
  - na trilha da auditoria e no canal de tempo real;
  - `dispensacoes.prescricao_id` e `medicamentos.dose_maxima`.
- **Rotas:**
  - `GET /prescricoes?internacaoId=`, `GET /prescricoes/plano?setorId=`, `GET /prescricoes/:id`,
    `GET /prescricoes/:id/dispensacao`;
  - `POST /prescricoes`, `/:id/renovar`, `/:id/assumir`;
  - `POST /prescricoes/:id/itens/:itemId/suspender | aprazar | ajustar | administracoes`.
  - Todas as gravações, menos prescrever, pedem a versão no If-Match.
- **Permissões novas:**
  - `prescricoes.prescrever`: Médico. Prescrever, renovar, assumir, suspender.
  - `prescricoes.administrar`: Enfermagem. Aprazar, ajustar, checar.
  - Ler: qualquer perfil com sessão.
- **A união de cadastros leva as prescrições** para o paciente que fica.
- **Retenção:** as prescrições não saem (são prontuário). A internação que tem prescrição é
  arquivada, nunca removida.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 556 testes (+26), 96,2% das linhas                                       |
| App                 | 834 testes (+16), 92,0%                                                  |
| API                 | 584 testes (+12), 97,9%                                                  |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 196 e 9 pulados (+1)                                                     |
| e2e, modo API       | 62 e 2 pulados (+1)                                                      |
| Pacote inicial      | 165,5 kB (+0,3; a Onda 3 está em +4,1 de 5); 156,6 kB no modo API (+0,3) |

- **Domínio (`prescricao.test.ts`, 25):**
  - **A21 com 100% dos ramos:** intervalo, dose única, duração mais curta que a validade, "se
    necessário", início fora da validade e até 1 h antes da assinatura;
  - **plantões:** diurno, noturno, virada do dia;
  - os alertas e as justificativas;
  - checar, adiar, ajustar, suspender, assumir;
  - renovar: continua a sequência, pula os horários perdidos;
  - alta, desfazer alta, plano do plantão, doses nas 24 h, atrasos;
  - cliente e contrato.
- **Domínio (`notificacoes.test.ts`):** a dose atrasada vai para a Enfermagem, sem paciente nem
  medicamento.
- **API (`prescricoes.test.ts`, 11):**
  - prescrever com o médico da sessão, contrato, ETag, uma ativa por internação;
  - item repetido, internação inexistente, dose máxima com e sem justificativa;
  - **permissões:** Enfermagem, Farmácia e Administrador não prescrevem; Médico não apraza;
  - A21, plano, versão velha (412), dose já registrada, ajuste, "se necessário", suspender;
  - **concorrência:** duas checagens da mesma dose ao mesmo tempo, uma grava e a outra recebe 412;
  - renovar e assumir com o usuário de outro médico; vencida em 24 h;
  - dispensar pela prescrição; alta e alta desfeita; união;
  - **a assinatura:** senha em branco ou errada, MFA errado e certo, conta de demonstração.
- **App:**
  - `prescricao.service.test.ts` (7): o serviço do navegador, dose máxima no cadastro e o sino;
  - `prescricao.paginas.test.tsx` (5): prescrever e assinar, aprazar, suspender, alerta, assumir,
    renovar, o plano de cuidados, dispensar pela prescrição;
  - `prescricao.login.test.tsx` (2): com login, a senha errada no campo e a certa assina; a
    Enfermagem não vê "Prescrever".
- **Retenção (API e navegador):** a internação com prescrição é arquivada 30 dias depois da alta,
  e a prescrição fica.
- **Migração e eventos:** 21 migrações e 21 tabelas; 20 tabelas no canal.
- **e2e, `cenario28-prescricao`, nos dois modos:** prescrever e assinar → aprazar → dispensar pela
  prescrição → plano de cuidados (administrado, adiado) → suspender; axe no diálogo de prescrever e
  no plano.

Conferidas as capturas do diálogo de prescrever, do card, do plano de cuidados, da dispensação
pela prescrição e do cadastro do medicamento, em 1280 e 375 px, claro e escuro.

## Achados

1. **A retenção quebraria a prescrição.** A internação sai 30 dias depois da alta. No banco, a chave
   estrangeira da prescrição derrubava a rotina inteira; no navegador, a prescrição ficaria sem
   internação. Agora a internação com prescrição é arquivada, como a de uma dispensação.
2. **A conta de demonstração não tem senha.** No modo API, o diálogo pedia uma senha que ela não
   tem. Ela confirma na tela, como o servidor já aceitava.
3. **Duas prescrições no mesmo instante.** Com o relógio parado (testes, e o mesmo segundo na vida
   real), a renovação e a anterior tinham o mesmo `criadoEm`. "A mais recente" ficava ambígua, e a
   tela podia mostrar a anterior como vigente. O desempate agora é pela renovação.
4. **O sino não pode carregar o catálogo de alergias.** As regras das doses ficaram num módulo à
   parte (`prescricao-doses.ts`), e o pacote inicial subiu só 0,3 kB.
5. **A semeadura da API não tinha a lista vazia de prescrições.** O teste da semeadura pegou.
6. **Adiar para o fim do plantão tira a dose da lista.** Ela passa para o plantão seguinte, como
   deve. O e2e adia dentro do plantão.

## Desvios e decisões

- **Uma tabela, não quatro:** o plano pedia `prescricoes`, `itens_prescricao`, `aprazamentos` e
  `administracoes`. Ficou uma tabela com JSONB, porque a prescrição assinada não muda e cada
  gravação já é protegida pela versão (If-Match).
- **Prescrever é assinar:** sem rascunho.
- **Só pela internação:** a prescrição no atendimento da emergência (BL-21.1 cita "ou do
  atendimento") virou o **BL-70**.
- **Quantidade para 24 h** é uma unidade por dose. A conversão da dose para a unidade de
  dispensação precisa da apresentação do medicamento.
- **Sem valores de dose máxima de partida:** a farmácia preenche conferindo na bula.
- **Hora padrão do setor (48.2.1):** não existe. O primeiro horário sugerido é a próxima hora cheia.
- **A notificação de atraso** é do grupo novo "Doses atrasadas", só da Enfermagem.

## Depende de você (👤)

- **48.V.1:** a sessão de validação com o médico, o enfermeiro e o farmacêutico de um plantão real,
  em homologação, antes de usar com pacientes. Os ajustes viram tarefas.
- **Merges,** nesta ordem e cada um com o `verificacoes` verde: 46, 47, o registro do bloqueio da 48
  (`docs/fase-48-bloqueada`), 50 e este. A regra da `main` ainda não foi aplicada no GitHub.
- **Tag `v2.6.0`** depois do merge (e `v2.4.0` e `v2.5.0`, se ainda não foram criadas).
- **A farmácia preenche as doses máximas** que quiser conferidas.
- **NVDA** no plano de cuidados.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
