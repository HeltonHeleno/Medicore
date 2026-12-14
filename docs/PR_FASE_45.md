# Fase 45 — Convênios e procedimentos (BL-14)

- **Branch:** `feat/fase-45-convenios`, sobre a `main` (com as Fases 43 e 44 mescladas)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 45.0 a 45.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-14.1 a BL-14.4, D48

## Resumo

O convênio sai do texto livre. Há agora:

- o cadastro de **operadoras** (com o registro na ANS) e dos **planos**;
- o **convênio do paciente** escolhido da lista (operadora, plano, carteirinha e validade);
- a tabela **TUSS** versionada, com o **procedimento** na consulta e o padrão de cada tipo;
- as **regras de autorização** de cada plano, com o selo "Aguardando autorização" na agenda.

A guia TISS e o faturamento continuam fora (D48). A D48 foi seguida como recomendada (o pedido de
executar a fase).

### Operadoras e planos (BL-14.1)

- **Configurações → Convênios** (aba nova), para Administrador e Gestão (`convenios.editar`).
- **A tabela:** as operadoras (ativas primeiro), o registro na ANS, os planos com os códigos que
  exigem autorização, quantos pacientes têm a operadora e a situação. No celular, vira cartões.
- **As ações:** criar e editar a operadora; novo plano e editar cada plano; desativar (com
  confirmação) e reativar.
- **As regras:**
  - **R-CV1 (nova):** o registro na ANS tem 6 dígitos (aceita pontos e hífen) e é único;
  - **R-CV2 (nova):** a operadora não tem dois planos com o mesmo nome (sem acento e maiúsculas);
  - os códigos que exigem autorização têm 8 dígitos e precisam estar na tabela TUSS em vigor.
- **Desativar não apaga:** quem já tem a carteirinha continua com ela, e a operadora some só dos
  cadastros novos.
- **No banco (migração `0017`):** tabela `operadoras` (os planos em `jsonb`), auditada e no canal
  de tempo real.
- **Dados de demonstração:** duas operadoras **fictícias**, com registros `9999xx` que não existem
  na ANS. As operadoras reais vêm do faturamento (👤).

### Convênio do paciente (BL-14.2)

- **No formulário:** operadora (só as ativas, ou a do próprio paciente), plano, número da
  carteirinha e validade.
  - "Outra (não cadastrada)" mantém o nome em texto livre, como antes.
  - Escolhida a operadora, o nome gravado é o dela.
- **R-CV3 (nova):** a operadora e o plano precisam existir e estar ativos. A exceção é o
  paciente que já tinha essa operadora ou esse plano: ele pode mantê-los.
- **O texto livre de antes** fica "a revisar", com o aviso no formulário e no detalhe. Quando o
  nome bate com uma operadora ativa (sem acento, igual ou contido), aparece o botão
  "Usar {operadora}". Nada é trocado sozinho.
- **No detalhe:** a operadora e o plano.
- **Carteirinha vencida:** o aviso do cadastro já existia. No agendamento, aparece quando a
  validade é **antes do dia da consulta**. É só aviso, não bloqueia.

### Procedimentos (BL-14.3)

- **A tabela TUSS fica no banco, versionada, como o CID-10 (Fase 35):** tabelas `tuss` e
  `tuss_versoes`, só leitura para a aplicação.
- **Importação:** `npm run tuss:importar -w @medicore/api -- <arquivo.csv> <versão>`.
  - O arquivo é o CSV oficial da ANS (`codigo;descricao`).
  - A importação é idempotente: a mesma versão de novo não muda nada.
  - As linhas inválidas são contadas e puladas.
- **A amostra:** o sistema vem com 4 códigos de consulta, os únicos que entram sem conferir a
  tabela oficial:
  - 10101012, consulta em consultório;
  - 10101020, consulta em domicílio;
  - 10101039, consulta em pronto socorro;
  - 10102019, visita hospitalar.

  A tela avisa que é a amostra.

- **Configurações → Procedimentos:** a versão em vigor, a busca por código ou descrição e o
  **procedimento padrão de cada tipo de consulta**. O padrão começa em 10101012, e o exame não
  tem padrão. A tabela nova é `procedimentos_padrao`.
- **Na consulta:** o campo "Procedimento (TUSS)", com a descrição.
  - Vazio, vale o de antes (no reagendamento) ou o padrão do tipo, mostrado no campo.
  - Um código fora da tabela é erro no campo.
  - O detalhe mostra "código — descrição".

### Regras de autorização (BL-14.4)

- **A regra:** cada plano lista os procedimentos que exigem autorização prévia.
- **No agendamento:** o aviso "Requer autorização do convênio (operadora, plano)" e o campo
  "Número da autorização" (opcional).
- **Sem o número,** a consulta fica **"Aguardando autorização"**, com o selo na agenda do dia, na
  semana e no detalhe.
- **"Informar autorização":** no detalhe (`agenda.editar`), grava o número, quando e quem
  informou, e a atividade.
- **No reagendamento com o mesmo procedimento,** o número continua valendo.
- **Na consulta,** `autorizacao` só existe quando o plano exige. Ela guarda a operadora e o plano
  da época.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 489 testes (+8), 96,6% das linhas                                        |
| App                 | 792 testes (+21), 92,4%                                                  |
| API                 | 540 testes (+16), 98,2%                                                  |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 189 e 6 pulados (+4)                                                     |
| e2e, modo API       | 54 (+4)                                                                  |
| Pacote inicial      | 163,8 kB (+1,5; a Onda 3 está em +2,4 de 5); 155,2 kB no modo API (+0,4) |

- **Domínio (`convenios.test.ts`, 8):** busca e CSV da TUSS, sugestão de vínculo, "a revisar" e
  carteirinha vencida, R-CV3, autorização exigida, procedimento (escolhido, de antes, padrão) e
  os esquemas.
- **Serviços nos dois modos:** `convenios.service.test.ts` no app e `servicos/convenios.test.ts`
  na API, 12 cada, com as mesmas asserções:
  - lista e contagem de pacientes;
  - R-CV1, R-CV2, versão, desativar e reativar;
  - os códigos na tabela;
  - o convênio do paciente (nome da operadora, operadora inativa, plano desconhecido, texto
    livre);
  - a busca, a versão e os padrões;
  - o procedimento padrão, a autorização exigida, aguardando e informada, o número mantido no
    reagendamento, o código desconhecido e o particular.
- **API:**
  - `tuss.test.ts` (4): a amostra na migração, a importação idempotente, a versão nova que tira de
    uso o que saiu (sem apagar), a tabela só leitura para a aplicação e as rotas de busca e versão;
  - a migração (18 tabelas), a semeadura, o canal de eventos e a auditoria;
  - a matriz de permissões cobre as rotas novas (Recepção 403 em convênios);
  - o OpenAPI foi regenerado.
- **Telas (`convenios.paginas.test.tsx`, 8):**
  - operadora (R-CV1 no diálogo) e plano (código fora da tabela);
  - desativar com confirmação;
  - procedimentos: aviso da amostra, busca e padrões;
  - paciente "a revisar" com a sugestão;
  - o detalhe com o plano;
  - formulário com o padrão, a carteirinha vencida e "Requer autorização";
  - o selo e "Informar autorização" no detalhe, e o selo na lista do dia.
- **e2e, `cenario24-convenios`** (os dois modos, 4):
  - o ciclo operadora → plano → paciente → consulta aguardando → número informado;
  - os procedimentos;
  - axe na lista, no diálogo do plano, nos procedimentos e no formulário com autorização;
  - 375 px sem rolagem horizontal.

Conferidas as capturas em 375 e 1280 px, claro e escuro, de:

- convênios e o diálogo do plano;
- procedimentos;
- convênio do paciente;
- formulário com autorização;
- detalhe com o selo;
- agenda.

## Achados

1. **A semeadura da API não gravava as operadoras:** só contava. O teste de semeadura pegou;
   corrigido.
2. **O verificador de textos marcava a amostra TUSS** como texto de interface. A pasta
   `packages/dominio/src/dados/` (tabelas de referência, TUSS e CID-10) ficou fora da varredura.
3. **O pacote inicial cresceu 1,5 kB:** são as coleções novas e as operadoras de demonstração no
   modo navegador. As regras de convênio do agendamento e do cadastro carregam sob demanda
   (`services/convenios-regras.ts`).

## Desvios e decisões

- **Gestão também altera os padrões e as regras de autorização** (a especificação diz
  Administrador na BL-14.3 e na BL-14.4). Há uma permissão só, `convenios.editar`.
- **A amostra TUSS só tem consultas:** a BL-14.3 fala também de "exames básicos". Os códigos de
  exame entram com a tabela oficial que o faturamento importa. Nenhum código foi inventado.
- **A migração do texto livre não é automática:** cada paciente fica "a revisar", com a sugestão
  por nome, até alguém escolher a operadora. A revisão em lote virou o item novo **BL-65**.
- **O aviso da carteirinha vencida fica só na tela,** sem regra no servidor (a BL-14.2 pede aviso,
  não bloqueio).
- **A autorização é um campo da consulta** (`{ operadoraId, planoId, numero?, informadaEm?,
autor? }`), não uma situação. As regras da agenda continuam as mesmas.

## Depende de você (👤)

- Merge com o `verificacoes` verde (a regra da Fase 41 ainda não foi aplicada no GitHub).
- **Faturamento:** a lista real das operadoras e dos planos e a tabela TUSS oficial da ANS, para
  importar com `tuss:importar`.
- Tag `v2.4.0` da Fase 44, se ainda não foi criada.
- Leitor de tela (NVDA) nas telas de convênios e no formulário com autorização.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
