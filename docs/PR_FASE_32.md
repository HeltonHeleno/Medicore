# Fase 32 — Pacientes sem CPF (BL-13)

- **Branch:** `feat/fase-32-documentos` (sobre a `main` com a Fase 31)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 32.0 a 32.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-13.1 a BL-13.4, D37, A20, R-ID1, R-ID2

## Resumo

O hospital passa a atender quem não tem CPF sem perder o controle dos cadastros: o estrangeiro com passaporte, o recém-nascido e quem chega à emergência sem identificação. Quando a mesma pessoa acaba com dois cadastros, o sistema sugere a duplicidade e une os dois numa transação só.

A D37 foi seguida como recomendada (o pedido de executar a fase): **um documento principal** por paciente, como diz a especificação.

**Primeiro commit:** a CI da `main` estava vermelha de novo depois do merge da Fase 31.

- **Job da API:** o GitHub trocou o `ubuntu-latest` para o Ubuntu 26.04, que não tem o `postgresql-client-16`. O job ficou em `ubuntu-24.04`. Um `pg_dump` mais novo não serve, porque grava comandos que o PostgreSQL 16 recusa.
- **Cenário 11 no modo API:** o "Desfazer" do menu "⋯" agora é escolhido pelo teclado, dentro de uma nova tentativa (o menu fecha quando a página rola).

### Documento principal (BL-13.1, D37, R-ID1)

- **Uma identificação por paciente:**
  - o **CPF** continua o padrão e todos os cadastros atuais ficam nele;
  - **outro documento:**
    - o **CNS**, com o dígito verificador conferido;
    - o **passaporte**, com o país emissor;
    - o **RNE/CRNM**;
  - **sem documento**, com o motivo: recém-nascido, não identificado ou outro (com descrição).
- **Unicidade (R-ID1):** o mesmo tipo + número não se repete; o mesmo número em tipos diferentes pode. No banco, o número vai cifrado e "tipo:número" tem índice cego único. Uma restrição garante uma identificação só por cadastro.
- **Formulário:**
  - o campo "Documento principal" troca os campos de baixo;
  - o documento em uso é conferido ao sair do campo, com o link "Abrir cadastro existente";
  - sem documento, o telefone deixa de ser obrigatório.
- **Listas e busca:**
  - a coluna "Documento" mostra o CPF oculto, "CNS \*\*\* \*\*\*\* \*\*\*\* 2348", "Passaporte \*\*\*\*3456" ou o selo do motivo;
  - a busca acha pelo CNS, passaporte ou RNE inteiros.
- **Ocultação:** quem não vê o CPF completo também não vê o documento completo. A ocultação vale na ficha, na lista e na prévia da união. Ao editar sem ver, o número oculto volta como o gravado.

### Recém-nascido (BL-13.2)

- **"Cadastrar recém-nascido"** no menu do detalhe de uma paciente ativa.
- **Dados que vêm da mãe:** responsável, telefone, convênio e endereço. Também cria o vínculo com a mãe.
- **Dados que a tela pede:** data e hora do nascimento, sexo e o aceite da responsável.
- **Nome:** em branco vira "RN de {mãe}", e gêmeos ganham número ("RN de Maria Souza (2)"). O nome definitivo é editado depois.
- **No detalhe do bebê:** o selo "Recém-nascido" e o link para a mãe.

### Não identificado (BL-13.3)

- **Na emergência:** no diálogo "Identificar paciente", o botão **"Cadastrar como não identificado"** cria o cadastro "Não identificado 0001" e o liga ao atendimento, na mesma transação.
- **Dados do cadastro:**
  - a descrição, o sexo e a idade aproximada do atendimento;
  - a data de nascimento estimada (1º de janeiro do ano);
  - **sem consentimento**: ele é pedido quando a pessoa for identificada.
- **Identificar:** o detalhe mostra o aviso **"Identificar"**, que abre a edição. Quando o documento entra, o consentimento é registrado e a atividade "Paciente identificado" aparece no Painel.
- **Cadastro já existente:** se o CPF ou o documento digitado já for de outro cadastro, o formulário oferece **"Unir com o cadastro existente"**.

### Duplicados e união (A20, BL-13.4, R-ID2)

- **A20 — "Possíveis duplicados" no detalhe:** cadastros com o mesmo documento, ou com o nome ≥ 85% parecido (sem acento) e a mesma data de nascimento. Gêmeos (mesma mãe, nomes diferentes) e cadastros já unidos ficam de fora.
- **Página `/pacientes/:id/unir`:**
  - os dois cadastros lado a lado, com "Trocar qual fica";
  - a escolha campo a campo, só nos que diferem;
  - alergias e observações dos dois somadas;
  - o resumo do que passa: consultas, internações, atendimentos, dispensações, pedidos de leito e recém-nascidos;
  - os conflitos.
- **Na união:**
  - os registros passam para o cadastro que fica;
  - o outro fica inativo, com "unido a" e o aviso "Abrir o cadastro que ficou", e não pode ser reativado;
  - o consentimento e o óbito de qualquer um dos dois passam para o que fica.
- **Conflitos que impedem:** internação ativa nos dois (E-14), atendimento aberto nos dois, pedido de leito aberto nos dois e consultas agendadas no mesmo horário.
- **A regra fica escrita uma vez, no domínio** (`executarUniao`), e os dois modos só dizem como ler e mover os registros. Na API, ela roda na unidade de trabalho `SERIALIZABLE`, nas áreas de internação e estoque.
- **Permissão nova `pacientes.unir`:** Administrador e Recepção.

## Desvios do plano

1. **Um documento principal, não "vários por paciente".** O plano de execução (32.1.2) pedia vários, mas a especificação (BL-13.1, D37) pede um principal, e ela prevalece. Por isso também não há a tabela `documentos_paciente`: o CPF segue na própria coluna (com toda a cifra e a unicidade da Fase 30), e os outros tipos ficam na coluna `documento`.
2. **Sem a "certidão de nascimento" como tipo.** O recém-nascido entra como "sem documento — recém-nascido" e ganha o CPF ou o CNS depois, pela edição.
3. **"Cadastrar recém-nascido" aparece para qualquer paciente ativa**, não só para a internada. A regra no serviço é a mãe existir e estar ativa.
4. **A união não pode ser desfeita pela tela.** A trilha da auditoria guarda o antes e o depois de cada registro movido.

## Achados

1. **CI da `main` vermelha de novo** (runner 26.04, ver o Resumo).
2. **O esquema do paciente precisa dar o mesmo resultado quando roda duas vezes.** O formulário valida e manda os dados já validados ao serviço, que valida de novo, e no modo API a rota valida mais uma vez. Sem o campo `identificacao`, a 2ª validação voltava ao CPF. Agora o tipo é deduzido do que os dados trazem, e um teste cobre os quatro tipos.
3. **O pacote inicial subiu 2,2 kB na 1ª medição.** As listas importavam as regras dos documentos (A20, CNS) por causa do rótulo oculto. O mínimo (tipo, normalização e número oculto) foi para `utils/identificacao.ts`, e o resto vem sob demanda. Ficou em +1,4 kB.
4. **Sair da edição para a união pede "Descartar alterações?"**, porque o CPF digitado fica para trás. É o comportamento certo: a identificação vem da união.

## Números

| Indicador                  | Fase 31                             | Fase 32                                                                                 |
| -------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| Testes do domínio          | 263                                 | **307**                                                                                 |
| Testes do app              | 607                                 | **630**                                                                                 |
| Testes da API              | 422                                 | **439**                                                                                 |
| Testes de contrato         | 61                                  | 61                                                                                      |
| Cobertura (linhas)         | domínio 96,3%, app 91,6%, API 97,8% | domínio **96,9%**, app **91,6%**, API **98,0%**                                         |
| Playwright, modo navegador | 143                                 | **148** (+ cenário 12 e o axe da união)                                                 |
| Playwright, modo API       | 25 + 1 pulado                       | **26** + 1 pulado (+ cenário 12)                                                        |
| Pacote inicial (gzip)      | 157,6 kB; 149,2 kB no modo API      | **159,4 kB** (+1,4 contra a `main` medida aqui, 158,0); **150,1 kB** no modo API (+0,9) |
| Rotas da API               | —                                   | + 6 (documento em uso, duplicados, recém-nascido, prévia, união, não identificado)      |

Na Onda 2, o pacote inicial já subiu +3,0 kB dos +5 kB de teto (baseline de 156,4 kB).

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`
- [x] A20 com nomes com e sem acento, nome social, gêmeos e a mesma mãe; CNS com os dígitos de verdade
- [x] Testes de serviço no navegador e os mesmos contra a API e o banco (14 casos, com o critério da BL-13: internar um recém-nascido e um estrangeiro), mais cifra, índice cego e a restrição de uma identificação só
- [x] União: invariantes verdes depois de unir; contagens do resumo; E-14; versão; o documento do outro passando para o que fica
- [x] Permissões pela matriz automática (prévia e união só de Administrador e Recepção); ocultação do documento para a Enfermagem e a edição sem ver
- [x] e2e: não identificado na emergência → identificar com o CPF de quem já tem cadastro → unir (`cenario12`, nos dois modos); axe em `/pacientes/:id/unir`
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (formulário, detalhe com o menu, diálogo do recém-nascido, união)
- [ ] 👤 Sessão de uso (~10 min) e CI verde; mesclar **depois** do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
