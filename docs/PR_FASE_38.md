# Fase 38 — Tela de Configurações (BL-50)

- **Branch:** `feat/fase-38-configuracoes` (sobre a `main`, depois do PR #22 da Fase 37)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 38.0 a 38.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-50.1 a BL-50.4, D43, R-CF1, R-CF2

## Resumo

`/configuracoes` deixa de estar "em construção". Os prazos e limites das regras, que antes só mudavam com uma nova versão, passam a ser editados na tela. Só o Administrador altera; a Gestão vê. Cada mudança tem confirmação com o efeito, histórico e registro na auditoria, e vale a partir da próxima operação.

A D43 foi seguida como recomendada (o pedido de executar a fase).

### Os parâmetros (BL-50.1)

18 parâmetros em 4 grupos. O padrão continua em `config/limites.ts`; a faixa e a unidade ficam em `config/parametros.ts`.

| Grupo          | Parâmetros                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| **Agenda**     | Antecedência máxima (7–730 dias), tolerância para horário passado (0–60 min)                                    |
| **Emergência** | Tempo-alvo de cada cor (vermelho a azul), alerta sem triagem, espera mínima para evasão, alerta de observação   |
| **Leitos**     | Referência da higienização terminal e de isolamento, reserva longa, espera por leito, alerta de ocupação da UTI |
| **Farmácia**   | Lote vencendo, validade curta na entrada, quantidade alta na dispensação                                        |

**Desvios** (novo item BL-38 no backlog):

- a retenção não é editável, porque a rotina A15 está desligada em produção;
- não há grupo "Segurança", porque as regras de sessão e senha mudam com o BL-51;
- não há "duração", porque ela é de cada médico.

### Alterar (BL-50.2, R-CF1, R-CF2)

- **R-CF1:** a tela e o servidor conferem a mesma coisa:
  - o valor é inteiro e está dentro da faixa;
  - os tempos-alvo seguem a ordem: uma cor menos grave não pode ter prazo menor que a mais grave.

  O erro aparece no campo e no resumo. A API responde 422.

- **Confirmação:** a tela mostra o efeito de cada mudança, como "Tempo-alvo do laranja: passa de 10 min para 15 min.".
- **Conflito (R-G1):** cada mudança leva o valor que a tela mostrava. Se outra pessoa mudou antes, a API responde 412 e a tela recarrega os valores atuais.
- **R-CF2:** as regras leem `parametro()` na hora de cada operação.
  - O que já foi gravado não muda. Por exemplo, o prazo de uma triagem feita antes continua o mesmo.
  - Na API, o cache dura 30 s: quem grava recarrega na hora, e as outras instâncias, em até 30 s.
  - Se o banco não responder, a API fica com os últimos valores.

### Histórico, auditoria e o resto das Configurações (BL-50.3, BL-50.4)

- **Histórico:** mostra quem mudou, de quanto para quanto e quando, com filtro por parâmetro. Administrador e Gestão veem.
- **Auditoria:** a tabela `parametros` tem o gatilho da trilha.
- **Abas:**
  - Parâmetros;
  - Histórico;
  - Feriados: os bloqueios do hospital todo, com o diálogo da Fase 31 e o motivo "Feriado" já escolhido;
  - Usuários;
  - Auditoria;
  - atalho para a Estrutura hospitalar.

  Cada aba aparece só para quem pode usá-la. Quem não pode usar nenhuma vê um aviso.

## Mudanças

- **Domínio:**
  - `config/registro-parametros.ts`: só os padrões e a leitura (entra no pacote inicial);
  - `config/parametros.ts`: faixas, grupos, `registrarParametros` e `conferirParametros`;
  - contrato, cliente, tipos e textos (`i18n/pt-BR/configuracoes.ts`);
  - permissões `parametros.ver` (Administrador e Gestão) e `parametros.editar` (Administrador).
  - As regras (fila, agenda, alertas, relatórios) leem o registro.
- **API:**
  - migração `0013_parametros.sql`;
  - `servicos/parametros.ts` e `rotas/parametros.ts`;
  - cache no `onRequest`;
  - os serviços de agenda, emergência, leitos e farmácia leem o registro.
- **App:**
  - `pages/Configuracoes.tsx` com as abas, carregadas sob demanda;
  - `pages/configuracoes/{Parametros,HistoricoParametros,Feriados}.tsx`;
  - `services/parametros.ts` (navegador) e `services/api/parametros.ts`;
  - os parâmetros são carregados depois da primeira pintura (`AppLayout`).
- **e2e:**
  - `cenario18-configuracoes`;
  - axe em `?aba=historico` e `?aba=feriados`;
  - `acesso.spec` abre `?aba=usuarios`;
  - o reinício do modo API também apaga as notificações lidas (sem isso, o cenário 17 falhava na segunda rodada).

## Migração

`0013_parametros.sql` cria `parametros` (com o gatilho da auditoria) e `parametros_historico`.

- **Plano de volta:** `DROP` das duas tabelas. As regras voltam aos padrões.

## Pacote

| Modo      | Antes    | Depois   |                              |
| --------- | -------- | -------- | ---------------------------- |
| Navegador | 160,2 kB | 160,8 kB | +0,6 (teto da Onda 2: 161,4) |
| API       | 151,3 kB | 152,1 kB | +0,8                         |

Na primeira versão, o registro inteiro entrava no pacote inicial pela agenda (+1,4 kB, acima do teto). Ele foi separado em `registro-parametros.ts`, que traz só os padrões e a leitura, junto do `dominio-base`.

## Verificação

- [x] Domínio: 416 testes (97,5% das linhas)
- [x] App: 684 testes (92,0%)
- [x] API: 484 testes (98,2%)
- [x] Contrato: 61 testes
- [x] Lint, i18n e prettier
- [x] e2e no modo navegador: 174 passaram, 1 pulado
- [x] e2e no modo API: 33 passaram, 1 pulado
- [x] `cenario18`: o laranja muda de 10 para 15 min; a triagem seguinte tem prazo de 15 min e a anterior continua com 10; fora da faixa é recusado; o histórico mostra a mudança; a Gestão só lê (modo API)
- [x] axe nas abas Parâmetros, Histórico e Feriados
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas: parâmetros, confirmação, histórico e feriados
- [ ] 👤 Sessão de uso (~10 min) como Administrador e como Gestão, com CI verde. Mesclar **depois** do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
