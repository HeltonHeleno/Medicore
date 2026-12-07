# Fase 36 — Relatórios gerenciais com exportação (BL-40)

- **Branch:** `feat/fase-36-relatorios` (sobre a `feat/fase-35-cid10`, ainda sem PR mesclado: o relatório por diagnóstico usa o CID)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 36.0 a 36.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-40.1 a BL-40.6, D41, R-RL1 a R-RL3

## Resumo

O menu ganha **Relatórios**: cinco relatórios por período, na tela ou para baixar em CSV, Excel ou PDF:

- leitos;
- emergência;
- farmácia;
- agenda;
- diagnósticos.

Cada um tem um resumo, tabelas com total e um gráfico de barras simples. Os filtros ficam na URL, então o link pode ser compartilhado.

A D41 foi seguida como recomendada (o pedido de executar a fase).

### Um número só para a mesma pergunta (R-RL1)

- Até a Fase 35, as funções de indicador do Painel (ocupação, permanência média, giro e espera por cor) existiam em duas cópias: uma no navegador e outra na API.
- Elas foram para o domínio (`utils/indicadores-operacionais.ts`). Agora o Painel, o mapa e os relatórios usam as mesmas.
- A agenda usa `calcularIndicadores`, a mesma função do detalhe do médico. Os controlados usam a conta do livro de controlados (M28).
- **Os testes conferem:**
  - a ocupação agora do relatório é a do Painel, no total e por setor, no domínio, no navegador, na API e no e2e;
  - os saldos dos controlados batem com o livro.
- **Um relatório tem sempre a mesma forma** (`types/relatorio.ts`) e é gerado por `gerarRelatorio`, no domínio. A tela, a rota da API e as três exportações leem dela.

### Os relatórios

| Relatório                  | Filtros                       | Tabelas                                                                                                                        |
| -------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Leitos** (BL-40.1)       | Período, setor                | Ocupação por setor (agora, média, pico, internações, altas, permanência, giro); ocupação por dia; altas por tipo; higienização |
| **Emergência** (BL-40.2)   | Período, cor                  | Por cor (atendimentos, chamados, tempo médio até o chamado, tempo-alvo, acima do prazo, evasões); por desfecho; por dia        |
| **Farmácia** (BL-40.3)     | Período, medicamento, lista   | Consumo por medicamento (dispensado − devolvido); dispensações por setor; perdas e descartes; controlados (saldos do livro)    |
| **Agenda** (BL-40.4)       | Período, médico, departamento | Por médico; por departamento; cancelamentos por motivo                                                                         |
| **Diagnósticos** (BL-40.5) | Período, setor                | Por capítulo e por categoria do CID-10 (só o principal)                                                                        |

- **Ocupação por dia:** conta os internados à meia-noite; o dia de hoje conta agora. Divide pelos leitos operacionais de hoje, porque a capacidade de cada dia passado não é guardada.
- **Transferências:** os eventos guardam os códigos dos leitos, que não mudam depois do uso (R-ES1). Assim, cada dia de uma internação conta no setor onde o paciente estava.
- **Acima do prazo:** compara o tempo-alvo da cor com o chamado. Sem chamado, compara com o desfecho (uma evasão, por exemplo). Se o paciente ainda espera, compara com agora, como o Painel.
- **Cancelamentos por motivo:** o motivo é texto livre. Os iguais sem acento e maiúsculas se juntam, com até 15 linhas mais "Outros".

### Período (R-RL3) e erros (E-01)

- **Padrão:** os últimos 30 dias. Há atalhos: 7 dias, 30 dias, este mês, mês passado e 12 meses.
- **Recusados no campo:**
  - período de mais de 12 meses;
  - data final depois de hoje;
  - período invertido;
  - item de filtro que não existe mais.

### Exportar (BL-40.6)

- **CSV:**
  - UTF-8 com BOM, separador `;` e `\r\n`;
  - números sem separador de milhar e com vírgula decimal, que o Excel em português lê como número;
  - texto que começa com `=`, `+`, `-` ou `@` ganha um apóstrofo (proteção contra fórmula).
- **XLSX:**
  - a aba "Resumo" traz o cabeçalho e os indicadores; depois, uma aba por tabela;
  - números como número, datas como data do Excel e porcentagem com `%`.
- **PDF:**
  - A4 deitado, Helvetica com acentos (WinAnsi);
  - tabelas que continuam na página seguinte com o cabeçalho repetido;
  - "Página n de N" no rodapé.
- **Cabeçalho:** os três trazem o relatório, os filtros com os nomes e a data de geração.
- **Sem biblioteca:** o XLSX (um ZIP de XMLs, sem compressão) e o PDF foram escritos à mão. A mesma função roda no navegador e na API, sem dependência nova. No navegador, o código da exportação só carrega ao clicar em "Baixar".
- **Modo API:**
  - o arquivo vem da rota `GET /relatorios/:tipo/exportar?formato=…`;
  - cada exportação entra na auditoria (ação `exportacao`, entidade "Relatório"), com o tipo, o formato e os filtros;
  - o aviso diz isso ao usuário.

### Quem vê (D41)

| Ação                           | Perfis                          | Relatórios                                |
| ------------------------------ | ------------------------------- | ----------------------------------------- |
| `relatorios.ver`               | Administrador, Gestão           | Leitos, emergência, agenda e diagnósticos |
| `relatorios.farmacia` **nova** | Administrador, Gestão, Farmácia | Farmácia                                  |

O catálogo mostra só os relatórios que o perfil pode ver. A rota de outro relatório dá 403 (E-20). A matriz de permissões cobre as 10 rotas novas sozinha.

### Dados de exemplo

As internações e os atendimentos encerrados (menos as evasões) ganharam o CID principal do motivo ou da queixa (`CID_DE_EXEMPLO`). Assim, o relatório por diagnóstico mostra algo na demonstração.

O sorteio não muda, e os outros dados ficam iguais. As internações ativas continuam sem CID, como as de antes da Fase 35.

## Desvios do plano

1. **Sem paginação no servidor** (36.0.2): as tabelas são agregadas, com centenas de linhas no máximo.
2. **Sem geração em segundo plano para exportações grandes** (36.6.3): o período vai até 12 meses (R-RL3), e acima disso o pedido é recusado. A fila com aviso depende do sino de notificações (BL-44, Fase 37).
3. **Higienização:** o relatório mostra as que estão em andamento. O sistema não guarda o histórico das concluídas, então criei o **BL-37 (histórico de higienização)** no backlog.
4. **Nenhum relatório lista pacientes.** A R-RL2 (dado pessoal só para Gestão e Administrador) não chega a valer. Mesmo assim, toda exportação é registrada. O livro de controlados com os pacientes continua na Farmácia.
5. **A permissão `relatorios.ver` mudou:** deixou de incluir a Farmácia, que ganhou `relatorios.farmacia` (D41).
6. **Relatórios no menu lateral:** ficam em "Relatórios", ao lado de "Análises" (BL-42, Onda 4), que continua "em construção".

## Achados

1. **Agrupamentos quadráticos:** a média de espera do Painel e os agrupamentos dos relatórios copiavam o array a cada item. Com um ano de dados, isso passava de segundos. Agora acrescentam no lugar, com o mesmo resultado.
2. **Dados de exemplo sem CID:** o relatório por diagnóstico ficava vazio na demonstração. Ver "Dados de exemplo".
3. **Duas regiões com o mesmo nome:** o cartão e a área de rolagem da tabela tinham o mesmo rótulo. A área de rolagem virou "Tabela: …".

## Números

| Indicador                  | Fase 35                             | Fase 36                                              |
| -------------------------- | ----------------------------------- | ---------------------------------------------------- |
| Testes do domínio          | 346                                 | **393**                                              |
| Testes do app              | 659                                 | **670**                                              |
| Testes da API              | 462                                 | **471**                                              |
| Testes de contrato         | 61                                  | 61                                                   |
| Cobertura (linhas)         | domínio 97,5%, app 91,9%, API 98,1% | domínio **97,8%**, app **91,8%**, API **98,1%**      |
| Playwright, modo navegador | 155                                 | **164** (+ cenário 16 e o axe dos relatórios)        |
| Playwright, modo API       | 29 + 1 pulado                       | **30** + 1 pulado (+ cenário 16)                     |
| Pacote inicial (gzip)      | 160,7 kB; 150,8 kB no modo API      | **161,2 kB** (+0,5); **151,2 kB** no modo API (+0,4) |
| Rotas da API               | —                                   | + 10 (5 relatórios e 5 exportações)                  |

**Atenção ao pacote:** na Onda 2, o pacote inicial já subiu **+4,8 kB dos +5 kB** de teto (baseline de 156,4 kB). O que esta fase pôs no pacote inicial foi só o item do menu, as duas rotas e os textos delas; as telas e a exportação carregam sob demanda. As Fases 37 a 40 (sino, configurações, perfil e campo de data) vão precisar de folga.

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, OpenAPI regenerado
- [x] Domínio:
  - os cinco relatórios com dados feitos à mão, cada número conferido;
  - o período (padrão, invertido, futuro, 12 meses, fuso);
  - as estadias com transferência;
  - a mesma conta do Painel;
  - os filtros com nome e item inexistente;
  - CSV, ZIP (CRC), XLSX e PDF (xref, acentos, várias páginas);
  - contrato e cliente.
- [x] Desempenho: um ano com 15 mil internações, 60 mil atendimentos, 80 mil consultas e 150 mil movimentações, cada relatório abaixo de 3 s
- [x] Navegador:
  - ocupação igual à do mapa;
  - controlados iguais ao livro;
  - alta com CID no relatório;
  - erro de período;
  - as três exportações.
- [x] API:
  - contrato dos cinco relatórios;
  - ocupação igual a `/indicadores/leitos`;
  - consultas do período;
  - 422 de período e filtro;
  - um ano abaixo de 3 s;
  - exportações com cabeçalhos e auditoria;
  - Farmácia só vê o da farmácia.
- [x] Telas: catálogo pelo menu, resumo e tabelas, atalho de período, erro no campo, filtro de controlados, baixar, tipo inexistente
- [x] e2e `cenario16`, nos dois modos: ocupação igual à dos leitos → últimos 7 dias → CSV com BOM e o período no nome → PDF. Axe em `/relatorios`, `/relatorios/leitos` e `/relatorios/farmacia`, claro e escuro
- [x] Arquivos conferidos fora do app: XLSX pelo `openpyxl`, PDF pelo `qpdf --check` e `pdftotext`
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (catálogo e os cinco relatórios)
- [ ] 👤 A Gestão confere as colunas; abrir um CSV, um XLSX e um PDF no Excel e no LibreOffice; sessão de uso (~10 min) e CI verde. Mesclar **depois** do PR da Fase 35 e do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
