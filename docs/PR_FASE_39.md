# Fase 39 — Meu perfil (BL-51)

- **Branch:** `feat/fase-39-perfil` (sobre a `main`, depois do PR #23 da Fase 38)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 39.0 a 39.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-51.1 a BL-51.4, R-AU1, R-AU2, R-AU3

## Resumo

`/perfil` deixa de estar "em construção". Cada pessoa cuida da própria conta: dados e foto, senha, segundo fator, sessões abertas e preferências. A fase não tem decisão própria: valem a D29 (senha, MFA e sessão) e a D30 (perfis).

### Dados e foto (BL-51.1)

- **Nome de exibição e telefone:** o nome de exibição aparece no cabeçalho e no Painel. O telefone é cifrado como o dos cadastros (Fase 30).
- **Só o Administrador muda** o nome do cadastro e o e-mail (que é o login).
- **Foto:**
  - o arquivo pode ter até 1 MB; o navegador o recorta num quadrado de 256 px antes de enviar;
  - a API confere o tipo pelos primeiros bytes;
  - a imagem fica numa tabela fora da trilha da auditoria; a trilha registra só a troca (`foto_em`).

### Senha (BL-51.2)

- A senha atual é conferida, e os erros contam no bloqueio do e-mail (R-AU3).
- A nova segue as regras do convite (R-AU1) e não pode ser igual à atual.
- As outras sessões são encerradas; esta continua aberta.

### Segundo fator e sessões (BL-51.3)

- **Ativar, trocar, gerar códigos novos e desligar** pedem a senha.
- **O segredo novo só vale depois do primeiro código** (10 min). Até lá, o anterior continua valendo: errar não tira o acesso.
- **Desligar:** só quando o perfil não exige (R-AU2; Administrador e Gestão exigem).
- **Quem ligou o MFA por escolha** também passa pelo código ao entrar. Antes, o login só pedia o código quando o perfil exigia.
- **Sessões abertas:** dispositivo ("Chrome no Windows", só o resumo do User-Agent), entrada e último uso. Dá para encerrar uma ou "as outras"; a atual sai por "Sair".
- **Conta de demonstração:** não tem senha nem segundo fator para trocar.

### Preferências (BL-51.4)

- **Tema, página inicial, densidade das tabelas e idioma.** O idioma só tem o português até o BL-52.
- **Com login, ficam na conta** e valem em outro navegador. O botão de tema do cabeçalho continua valendo até as preferências da conta mudarem. Uma conta que nunca escolheu tema não muda o tema do navegador.
- **Sem login (modo navegador),** ficam neste navegador. A página mostra só as preferências e os avisos.
- **Página inicial:** abre no lugar do Painel na primeira abertura de cada aba.
- **Densidade compacta:** linhas mais baixas nas tabelas, aplicada já na primeira pintura.
- **Avisos (Fase 37):** as preferências das notificações viraram um componente, também usado em "Meu perfil".

## Mudanças

- **Domínio:**
  - `config/preferencias.ts`, `utils/dispositivo.ts`;
  - contrato, cliente, tipos e textos (`i18n/pt-BR/perfil.ts`);
  - a sessão traz o nome de exibição, a versão da foto e as preferências.
- **API:**
  - migração `0014_perfil.sql`;
  - `acesso/perfil.ts` e `rotas/perfil.ts` (13 rotas `/perfil`);
  - a sessão nova guarda o dispositivo.
- **App:**
  - `pages/Perfil.tsx` e `components/perfil/*`;
  - `services/perfil.ts` (navegador) e `services/api/perfil.ts`;
  - cabeçalho com o nome de exibição e a foto;
  - classe `tabela-dados` com a densidade compacta.
- **e2e:**
  - `cenario19-perfil`;
  - o reinício do modo API devolve as contas de demonstração sem personalização e encerra as sessões dos testes anteriores.
- **Outros:** as iniciais do avatar ignoram palavras sem letra ("(demonstração)" virava "(").

## Migração

`0014_perfil.sql` cria:

- no usuário: `nome_exibicao`, `telefone`, `foto_em` e `preferencias`;
- na sessão: `dispositivo`;
- as tabelas `usuarios_fotos` e `mfa_pendentes`.

**Plano de volta:** apagar as duas tabelas e as colunas novas.

## Pacote

| Modo      | Antes    | Depois   |                              |
| --------- | -------- | -------- | ---------------------------- |
| Navegador | 160,8 kB | 161,3 kB | +0,5 (teto da Onda 2: 161,4) |
| API       | 152,1 kB | 152,7 kB | +0,6                         |

Na primeira medição, as preferências no pacote inicial passaram do teto (+0,9 kB). A correção:

- as preferências são aplicadas por um módulo carregado sob demanda;
- a densidade é lida direto no `main.tsx`;
- as máscaras foram para o `dominio-base`.

**A Onda 2 está em +4,9 dos +5 kB.** A Fase 40 (campo de data) precisa caber em 0,1 kB, ou o teto precisa de justificativa.

## Verificação

- [x] Domínio: 434 testes (97,5% das linhas)
- [x] App: 702 testes (91,9%)
- [x] API: 493 testes (98,2%)
- [x] Contrato: 61 testes
- [x] Lint, i18n e prettier
- [x] e2e no modo navegador: 175 passaram, 2 pulados
- [x] e2e no modo API: 35 passaram, 1 pulado
- [x] Testes da API: telefone cifrado, foto conferida e fora da trilha, troca de senha que encerra só as outras sessões, R-AU3 pela senha atual, MFA pendente (o antigo vale até a confirmação; expira), códigos novos, desligar, sessões de outra pessoa intocáveis, preferências num login novo
- [x] axe em `/perfil` (claro e escuro) e no `cenario19`
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (inclusive o diálogo do segundo fator)
- [ ] 👤 Sessão de uso (~10 min) com uma conta real (não de demonstração): trocar a senha, ligar o MFA, entrar em outro navegador. CI verde. Mesclar **depois** do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
