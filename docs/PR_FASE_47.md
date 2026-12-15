# Fase 47 — Importação e exportação CSV (BL-16)

- **Branch:** `feat/fase-47-csv`, sobre a `feat/fase-46-lembretes`. A Fase 46 ainda não foi mesclada
  (a 45 já está na `main`); mescle o PR dela antes deste.
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 47.0 a 47.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-16.1 a BL-16.3, D50, A20

## Resumo

O Administrador traz pacientes e médicos de uma planilha. Primeiro baixa o modelo e preenche no
Excel. Depois envia o arquivo, vê cada linha conferida e grava só as válidas, de uma vez, com um
relatório para baixar. As listas de pacientes, médicos e consultas ganharam o "Exportar", com os
filtros da tela.

A D50 foi seguida como recomendada (o pedido de executar a fase): nada é gravado sem a pessoa ver o
resultado.

### Baixar o modelo (BL-16.1)

- **Em Configurações › Importação:** escolher Pacientes ou Médicos e "Baixar o modelo".
  - O arquivo traz o cabeçalho e uma linha de exemplo fictícia (o CPF é o de teste, 529.982.247-25).
  - O CSV abre certo no Excel: UTF-8 com BOM, `;` e `\r\n`, como os relatórios (D41).
- **Pacientes:**
  - nome, nome social, CPF, ou outro documento (CNS, passaporte ou RNE) com o número e o país;
  - data de nascimento (`15/03/1985` ou `1985-03-15`) e sexo (aceita `F` e `M`);
  - telefone, e-mail e endereço;
  - convênio e plano (pelo nome), carteirinha e validade;
  - tipo sanguíneo, responsável (para menores, R-P5), observações;
  - "Consentimento LGPD" (`Sim`).
- **Médicos:**
  - nome, tratamento (`Dr.`/`Dra.`), CRM e UF, departamento (pelo nome), telefone, e-mail;
  - duração da consulta;
  - uma coluna por dia da semana, com até três horários: `08:00-12:00 14:00-18:00`.
- **O cabeçalho é comparado sem acento, maiúscula ou pontuação:** "Data de nascimento",
  "DATA_NASCIMENTO" e "dataNascimento" valem igual. Colunas a mais ficam de fora, com aviso. Faltando
  uma obrigatória, o arquivo inteiro é recusado.

### Importar (BL-16.2, D50)

- **O arquivo:**
  - até 5.000 linhas;
  - `;` ou `,`, detectado pelo cabeçalho; aspas e quebras de linha dentro de aspas;
  - UTF-8 (com ou sem BOM) ou o "CSV" do Excel em português (Windows-1252): o navegador tenta um e
    cai para o outro.
- **A pré-visualização** é a mesma função do domínio nos dois modos (`previaImportacao`). Cada linha
  passa pelos esquemas do formulário (o mesmo do cadastro na tela). Cada erro aparece na coluna do
  modelo, um por coluna.
- **Duplicados (A20):**
  - o documento já cadastrado, ou repetido no arquivo: erro;
  - nome parecido com a mesma data de nascimento, no banco ou no arquivo: só aviso, a linha entra;
  - médicos: CRM e e-mail já cadastrados ou repetidos.
- **Convênio:** pelo nome da operadora e do plano cadastrados.
  - O plano é obrigatório quando a operadora tem mais de um.
  - Operadora desconhecida entra como texto livre e fica "a revisar" (R-CV3), com aviso.
- **Sem documento nenhum, a linha não entra:** paciente sem documento é cadastrado na recepção.
- **A tela** mostra o resumo ("2 linhas: 1 válida e 1 com erro."). A tabela traz as linhas com erro
  ou aviso, até 200; o relatório traz todas.
- **Gravar** ("Importar N linhas válidas", com confirmação):
  - a API refaz a conferência dentro da transação;
  - cada linha grava num ponto de salvamento: a que falhar ali (o mesmo CPF gravado por outra pessoa
    no meio tempo) fica de fora sem desfazer as outras;
  - no navegador, a transação das coleções: se o armazenamento encher no meio, nada fica;
  - **uma atividade por arquivo** ("2 cadastros de pacientes importados (CSV)"), não uma por
    cadastro;
  - cada cadastro entra na auditoria pelo gatilho da tabela, com quem importou.
- **O relatório para baixar:** linha, nome, situação (válida ou com erro; depois, importada ou não
  importada), erros e avisos.
- **Rotas:** `POST /importacao/:tipo/previa` e `POST /importacao/:tipo`. O corpo é
  `{ conteudo }`, com até 4 milhões de caracteres (limite de 16 MiB nas duas rotas).

### Exportar listas (BL-16.3)

- **"Exportar" no cabeçalho de Pacientes, Médicos e Agenda,** com os filtros da tela:
  - pacientes: a busca e a situação;
  - médicos: a busca, a situação e o departamento;
  - agenda: o que a tela mostra (o dia, a semana, o mês, "a partir de hoje" ou todas), com o
    médico, o departamento, o paciente e a situação.
- **Colunas:**
  - pacientes: nome, nome social, documento, nascimento, sexo, telefone, e-mail, cidade, UF,
    convênio, situação;
  - médicos: as colunas do modelo e a situação (a lista exportada volta pela importação);
  - consultas: data, início, fim, paciente, médico, departamento, tipo, procedimento, situação,
    encaixe e se o paciente confirmou.
- **O documento sai oculto ("\*\*\*.982.247-\*\*")** para quem não pode ver o CPF (BL-03). Quem pode
  vê-lo recebe o documento completo, e a auditoria registra `cpf_completo`.
- **No modo API** o arquivo vem do servidor (`GET /exportacao/pacientes|medicos|consultas`). A
  exportação entra na auditoria com a lista e os filtros: `exportacao_lista (lista=pacientes busca=…
status=todos cpf_completo)`. No navegador, sem login, o arquivo é gerado na própria tela.

### Permissões

| Ação                                              | Quem                             |
| ------------------------------------------------- | -------------------------------- |
| `cadastros.importar` (Configurações › Importação) | Administrador                    |
| `listas.exportar` (o "Exportar" das três listas)  | Administrador, Recepção e Gestão |

A matriz da especificação ganhou as duas linhas.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 525 testes (+23), 96,3% das linhas                                       |
| App                 | 811 testes (+9), 92,2%                                                   |
| API                 | 565 testes (+10), 97,9%                                                  |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 193 e 9 pulados (+1 e 2 pulados)                                         |
| e2e, modo API       | 60 e 1 pulado (+3)                                                       |
| Pacote inicial      | 164,7 kB (+0,4; a Onda 3 está em +3,3 de 5); 155,9 kB no modo API (+0,3) |

- **Domínio (`importacao.test.ts`, 23):**
  - leitura: `;` e `,`, aspas, aspas dobradas, quebra de linha dentro de aspas, BOM, linha vazia;
  - escrita com BOM e proteção contra fórmula; UTF-8 e Windows-1252;
  - os dois modelos passam na própria pré-visualização; erro na coluna certa;
  - cabeçalho com outro nome; arquivo vazio, só com o cabeçalho, sem as colunas;
  - um erro por coluna (CPF, e-mail, sexo, consentimento), sem documento, CNS sem número, menor sem
    responsável;
  - outro documento, data ISO, sexo abreviado, endereço;
  - A20 contra o banco e dentro do arquivo;
  - operadora e plano pelo nome; sem plano; plano desconhecido; operadora a revisar;
  - **5.000 linhas com vírgula** em menos de 1 s, e 5.001 recusadas;
  - o relatório antes e depois de gravar;
  - médicos: tratamento, departamento, UF, horários, CRM e e-mail repetidos, sem nenhum dia;
  - exportação: CPF oculto e completo; os médicos exportados voltam pela importação; consultas no
    fuso do hospital.
- **API (`importacao.test.ts`, 10):**
  - a pré-visualização segue o contrato e não grava;
  - A20 com um paciente do banco (documento = erro; nome parecido = aviso);
  - gravar só as válidas, uma atividade, a auditoria de cada cadastro; o mesmo arquivo de novo não
    grava;
  - arquivo recusado = E-01;
  - **5.000 linhas com BOM, vírgula e acentos:** conferidas e gravadas; 5.001 recusadas;
  - médicos;
  - exportação: CSV para o Excel, os filtros, o detalhe da auditoria;
  - a Gestão recebe o documento oculto; o Médico não exporta (403); a Recepção não importa (403).
- **App (`importacao.test.tsx`, 7):**
  - o serviço do navegador: pré-visualizar sem gravar, gravar só as válidas, a atividade, de novo;
    médicos; E-01;
  - a exportação das três listas com os filtros;
  - a tela de Importação (modelo, pré-visualização, confirmar, relatório, trocar o tipo) e o
    arquivo recusado;
  - o "Exportar" nas três listas.
- **Contrato, matriz:** as rotas novas no OpenAPI; a matriz confere as permissões novas sozinha. A
  varredura das rotas GET do contrato espera JSON: as exportações ficaram de fora, como as outras.
- **e2e, `cenario26-importacao`:**
  - **nos dois modos:** baixar o modelo, enviar um CSV com BOM, vírgula e acentos, a
    pré-visualização com a linha inválida, axe, importar a válida, o relatório, o paciente na lista e
    "Exportar" com a busca;
  - **só na API:** a Recepção exporta e não vê a importação; o Médico não vê o "Exportar".

Conferidas as capturas em 375 e 1280 px, claro e escuro, de:

- Configurações › Importação, antes e depois de enviar o arquivo e depois de importar ("Resultado
  da importação", com "Não importada" nas linhas recusadas);
- o "Exportar" no cabeçalho das três listas.

## Achados

1. **A20 com todas as linhas do arquivo é quadrático.** Com 5.000 linhas e a mesma data de
   nascimento, a pré-visualização passava de 5 s. Agora só compara nomes de tamanho parecido: a
   distância de edição nunca é menor que a diferença de tamanho, então nomes de tamanhos muito
   diferentes nunca chegam a 85%. Resultado: 5.000 linhas em menos de 1 s.
2. **O CSV do Excel em português sai em Windows-1252.** Lido como UTF-8, "Conceição" vira lixo. O
   navegador tenta UTF-8 e, se falhar, lê como Windows-1252.
3. **A varredura do contrato espera JSON** de toda rota GET; as exportações respondem CSV. Saíram
   da varredura, como as dos relatórios e da auditoria, e têm teste próprio.
4. **O pacote inicial ganhou um arquivo:** o rótulo do documento oculto passou a ser usado pela
   exportação e pelo serviço de pacientes e virou um arquivo à parte (+0,6 kB). Foi para o grupo
   `dominio-base`: +0,4 kB.

## Desvios e decisões

- **Sem o modelo de medicamentos.** O plano (47.1.1) pedia; a especificação (BL-16.1) fala só de
  pacientes e médicos, e ela vale. O catálogo de medicamentos virou o item novo **BL-67**.
- **Permissões novas.** A BL-16.3 diz "usuário com permissão": a exportação ficou com Administrador,
  Recepção e Gestão (`listas.exportar`). O Médico não exporta listas inteiras de pacientes.
- **Nome parecido é aviso, não erro:** gêmeos e homônimos existem. O documento igual é erro.
- **Uma atividade por arquivo,** não uma por cadastro (5.000 atividades encheriam o painel). A
  auditoria continua com cada cadastro.
- **Exportar segue os filtros, não a ordem da tela:** a lista sai em ordem de nome nos dois modos.
- **No modo navegador** não há login: o "Exportar" sai com o CPF completo e não vai para a auditoria.
  Só o aviso do modo API acrescenta "A exportação fica na auditoria".

## Depende de você (👤)

- Abrir e mesclar o PR da Fase 46 e depois o deste, cada um com o `verificacoes` verde (a regra da
  Fase 41 ainda não foi aplicada no GitHub).
- Tags `v2.4.0` (Fase 44) e `v2.5.0` (Fases 45 a 47), se ainda não foram criadas.
- Leitor de tela (NVDA) na tela de Importação.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
