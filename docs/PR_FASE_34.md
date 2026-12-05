# Fase 34 — Estrutura hospitalar editável (BL-30)

- **Branch:** `feat/fase-34-estrutura` (sobre a `feat/fase-33-alergias`, ainda sem PR mesclado)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 34.0 a 34.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-30.1 a BL-30.4, D39, R-ES1, R-ES2

## Resumo

Setores, quartos e leitos passam a ser cadastrados pela tela, sem código e sem migração de banco. O NIR pode abrir um setor novo, criar os leitos de um quarto de uma vez, desativar o leito que entra em reforma e reativá-lo depois. Nada é excluído: o que sai de uso é desativado, com o motivo, e continua no histórico.

A D39 foi seguida como recomendada (o pedido de executar a fase).

### Setores (BL-30.1, BL-30.3, BL-30.4)

- **Os setores viram dados:** a tabela `setores` (migração `0010`) nasce com os 4 de antes (UTI, Enfermaria, Apartamento e Observação), com os mesmos ids, e os leitos ganham a chave estrangeira para o setor. No navegador, a coleção nova nasce dos mesmos 4.
- **Campos:** nome (único sem diferença de maiúsculas e acentos, E-02), tipo (internação ou observação), ordem no mapa e o departamento dos médicos, que aparecem primeiro ao escolher o responsável na internação (L1 passo 6).
- **O tipo só muda sem leitos**, para não mexer na ocupação de quem já está internado.
- **Desativar** pede motivo e só vale sem leito ativo (R-ES2). O setor desativado sai do mapa, dos filtros, da escolha do setor e da ocupação; os pedidos de leito para ele são recusados no campo.
- **Reativar** devolve o setor ao mapa; os leitos dele continuam desativados até serem reativados um a um.

### Quartos e leitos (BL-30.2 a BL-30.4)

- **"Novo quarto"** cria N leitos de uma vez (até 20), com o quarto, o perfil e o isolamento. Os códigos são sugeridos pelo prefixo e pelo quarto (`UCO-501A`, `UCO-501B`; sem quarto, `UCO-01`, `UCO-02`) e podem ser editados. O código repetido aparece no campo certo.
- **R-ES1:** o código é único e **não muda depois do primeiro uso**. Conta como uso: estar ou ter estado ocupado ou reservado, uma internação nele ou passando por ele numa transferência, ou uma observação da emergência. Quarto, perfil e isolamento continuam editáveis.
- **R-ES2 (E-16):** só se desativa leito livre ou bloqueado. Ocupado, reservado ou em higienização dá "Só é possível desativar um leito livre ou bloqueado". O status novo `desativado` tira o leito do mapa, dos leitos compatíveis (A11), da observação da emergência e da ocupação (A13). Nenhuma regra que exige "livre" consegue usá-lo.
- **Reativar** volta como livre (BL-30.4), desde que o setor esteja ativo.
- **INV-11:** leito em uso só em setor existente e ativo, conferida pela rotina A17.

### Onde aparece

- **Página `/leitos/estrutura`**, aberta pelo botão "Estrutura" no mapa de leitos:
  - um cartão por setor, com a tabela dos leitos;
  - a opção "Mostrar desativados", para ver o histórico.
  - Todos os perfis veem a página; mexer na estrutura pede a permissão nova `estrutura.editar` (NIR, Gestão e Administrador).
- **O resto do sistema lê os setores cadastrados:** o mapa (grade, resumo e filtro), a escolha de leitos, internar, as internações, os pedidos de leito, a emergência e os indicadores. O mapa agrupa por quarto todo setor com quartos de mais de um leito, não só a enfermaria. A emergência reconhece a observação pelo **tipo** do setor, não mais pelo id.
- **Auditoria:** a trilha registra setores e leitos pelos gatilhos do banco, como nas outras tabelas, e as atividades "Setor … criado" e "Leito … desativado" vão para o Painel.
- **10 rotas novas:** `/setores` e `/estrutura` (leitura), mais 8 de gravação (setor: criar, editar, desativar e reativar; leitos: criar, editar, desativar e reativar).

## Desvios do plano

1. **Sem a tabela `quartos`.** O quarto continua um campo do leito; o "Novo quarto" cria os leitos com o mesmo quarto. A especificação (BL-30.2) só pede o quarto como campo do leito.
2. **A tela fica em Gestão de leitos → Estrutura (`/leitos/estrutura`)**, não em Configurações. Configurações é só do Administrador, e o NIR e a Gestão também mexem na estrutura. A 38.4.1 reúne os links em Configurações.
3. **Sem o "sexo do setor"** do plano (34.1.1). A especificação (BL-30.1), que prevalece, não pede esse campo.
4. **R-ES1 e R-ES2 seguem a especificação.** O plano trocava os números. Reativar volta como "livre" (BL-30.4), e não "livre, a higienizar". A ocupação conta só os leitos ativos (34.3.2), como o plano pedia.
5. **O leito não muda de setor.** Para mudar um leito de setor, desativa-se o leito e cria-se outro no setor novo; o histórico fica com o código antigo.
6. **Os departamentos continuam fixos** (`config/departamentos.ts`); o setor só aponta para um deles.
7. **O alerta de ocupação da UTI continua ligado ao setor `uti`.** Se ele for desativado, o alerta some.

## Achados

1. **Erro de tela só no build do modo API:** "Algo deu errado nesta tela". Os diálogos e os textos da estrutura ficavam num pacote que importava o do módulo de leitos, e o do módulo importava o deles. Com esse ciclo, os textos chegavam vazios. Solução: a estrutura vai no pacote do módulo de leitos (`vite.config.ts`), e as listas de tipos e perfis passam para `schemas/estrutura.ts`. O cenário 14 no modo API pegou o erro.
2. **Os compatíveis listavam o leito desativado** como "não livre". Agora ele nem aparece como opção.
3. **A semeadura num banco novo colidia com os setores da migração.** Agora ela mantém os setores que já existem.

## Números

| Indicador                  | Fase 33                             | Fase 34                                              |
| -------------------------- | ----------------------------------- | ---------------------------------------------------- |
| Testes do domínio          | 322                                 | **333**                                              |
| Testes do app              | 642                                 | **651**                                              |
| Testes da API              | 446                                 | **453**                                              |
| Testes de contrato         | 61                                  | 61                                                   |
| Cobertura (linhas)         | domínio 96,9%, app 91,6%, API 98,0% | domínio **97,5%**, app **91,7%**, API **98,1%**      |
| Playwright, modo navegador | 151                                 | **154** (+ cenário 14 e o axe da estrutura)          |
| Playwright, modo API       | 27 + 1 pulado                       | **28** + 1 pulado (+ cenário 14)                     |
| Pacote inicial (gzip)      | 160,4 kB; 150,5 kB no modo API      | **160,7 kB** (+0,3); **150,7 kB** no modo API (+0,2) |
| Rotas da API               | —                                   | + 10 (2 leituras e 8 gravações da estrutura)         |

Na Onda 2, o pacote inicial já subiu +4,3 kB dos +5 kB de teto (baseline de 156,4 kB).

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, OpenAPI regenerado
- [x] Domínio: consultas, as 8 operações, R-ES1 (uso por internação, transferência e observação), R-ES2, esquemas que dão o mesmo resultado ao validar de novo, erros e INV-11
- [x] Serviços no navegador e os mesmos contra a API e o banco: setor com 4 leitos e internação, ocupação recalculada, E-02, E-16, R-ES1, setor desativado recusado no pedido de leito, versão (R-G1)
- [x] Migração `0010` (os 4 setores antes da chave estrangeira), semeadura com 72% de ocupação, trilha da auditoria de setor e leito, matriz de permissões (Farmácia recebe 403)
- [x] Telas: do mapa à estrutura, novo setor (nome repetido), novo quarto (código repetido no campo certo), desativar, mostrar desativados, reativar, E-16, código travado, setor com leitos ativos, o setor novo no mapa
- [x] e2e: setor com 4 leitos → internar → ocupação de 25% → o ocupado não desativa → desativar um livre → 33% (`cenario14`, nos dois modos); axe em `/leitos/estrutura`
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (estrutura e novo quarto)
- [ ] 👤 Sessão de uso (~10 min) e CI verde; mesclar **depois** do `verificacoes` terminar (e depois do PR da Fase 33)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
