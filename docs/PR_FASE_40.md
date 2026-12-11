# Fase 40 — Campo de data próprio (BL-17)

- **Branch:** `feat/fase-40-campo-data` (sobre a `feat/fase-39-perfil`, ainda sem PR mesclado)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 40.0 a 40.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-17.1 a BL-17.3, D44

## Resumo

Nenhum campo de data ou hora nativo sobra no app. O campo nativo muda de formato com o idioma do navegador (`mm/dd/aaaa` e AM/PM em inglês); os novos são sempre `dd/mm/aaaa` e `hh:mm` (24 h), com um calendário acessível.

A D44 foi seguida como recomendada (o pedido de executar a fase): componente próprio, sem biblioteca.

### Os campos (BL-17.1, BL-17.2)

| Campo             | Mostra             | Valor (igual ao nativo) |
| ----------------- | ------------------ | ----------------------- |
| `EntradaData`     | `dd/mm/aaaa`       | `AAAA-MM-DD`            |
| `EntradaHora`     | `hh:mm` (24 h)     | `HH:mm`                 |
| `EntradaDataHora` | `dd/mm/aaaa hh:mm` | `AAAA-MM-DDTHH:mm`      |

- **Serviços, esquemas e API não mudam:** o valor continua o mesmo dos campos nativos.
- **Digitação:**
  - só os números; as barras e os dois-pontos entram sozinhos, e o cursor fica no lugar;
  - o formato interno colado (`2026-11-23`) também vale.
- **Validação:**
  - nos formulários, o texto incompleto vai para a validação, que mostra "Informe uma data válida";
  - nos filtros, o filtro só muda quando a data está completa.
- **Acessibilidade:** o formato esperado é lido junto do campo.

### O calendário

- **Padrão de seletor de data do WAI-ARIA:**
  - grade com o mês no título;
  - semana começando no domingo;
  - cada dia com o nome por extenso ("segunda-feira, 23 de novembro de 2026");
  - hoje marcado (`aria-current`).
- **Teclado:**
  - setas: dia e semana;
  - Page Up/Page Down: mês (com Shift, o ano);
  - Home/End: começo e fim da semana;
  - Enter ou espaço: escolhe;
  - Esc: fecha e devolve o foco ao botão;
  - Tab: fica dentro do calendário.
- **Faixa (`min`/`max`):** os dias fora ficam riscados, não recebem foco e não se escolhem. A regra continua no esquema.
- **Carregado sob demanda:** é um pedaço à parte, que só chega quando alguém abre.
- **Posição:** fixa junto do campo (embaixo, ou em cima sem espaço). Dentro de um diálogo não é cortado, e o Esc fecha só o calendário.

### Onde foi trocado (BL-17.3)

19 arquivos: 19 campos de data, 4 de data e hora e 5 de hora.

- **Formulários (react-hook-form, com `ControleData`, `ControleHora` e `ControleDataHora`):**
  - paciente: nascimento, validade do convênio, hora de nascimento;
  - recém-nascido;
  - consulta;
  - chegada da emergência;
  - internar e editar internação;
  - entrada de lote.
- **Diálogos:**
  - alta;
  - desfecho;
  - bloqueio de leito;
  - pedido eletivo;
  - bloqueio de agenda.
- **Filtros:**
  - agenda;
  - relatórios;
  - auditoria;
  - histórico da emergência;
  - movimentações;
  - controlados.
- **A grade de horários do médico.**

**Desvio:** os `type="time"` também foram trocados (fora do BL-17.2), porque o nativo mostra AM/PM em navegador em inglês.

## Pacote

| Modo      | Antes    | Depois   |               |
| --------- | -------- | -------- | ------------- |
| Navegador | 161,3 kB | 161,4 kB | +0,1 (só CSS) |
| API       | 152,7 kB | 152,8 kB | +0,1          |

**A Onda 2 fecha exatamente no teto (+5,0 kB).** O Encerramento 2 deve registrar isso, e a Onda 3 começa com um teto novo.

## Verificação

- [x] Domínio: 458 testes (97,6% das linhas)
- [x] App: 710 testes (92,1%)
- [x] API: 493 testes (98,2%)
- [x] Contrato: 61 testes
- [x] Lint, i18n e prettier
- [x] e2e no modo navegador: 176 passaram, 2 pulados (os cenários com datas usam `fill` no formato interno e continuam verdes)
- [x] e2e no modo API: 36 passaram, 1 pulado
- [x] Testes do componente: máscara, valor, parcial, react-hook-form, teclado do calendário, faixa, "Hoje", Esc, Tab, clique fora e calendário dentro de um diálogo
- [x] `cenario20` com o navegador em inglês (`en-US`): nenhum campo nativo em cinco formulários; digitar só números; escolher o dia na agenda pelo teclado; axe com o calendário aberto
- [x] Busca por `type="date"`, `"datetime-local"` e `"time"` no código das telas: nenhum resultado
- [x] Telas em 375 e 1280 px, claro e escuro (formulário e diálogo), com capturas conferidas; o título do mês ficou numa linha só
- [ ] 👤 Teste no Safari e no Firefox (ou BrowserStack)
- [ ] 👤 Sessão de uso e CI verde. Mesclar **depois** do PR da Fase 39 e do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
