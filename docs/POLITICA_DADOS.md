# Política de guarda e descarte de dados

> **MINUTA (Fase 30, BL-04.5): depende da aprovação do jurídico.** Os prazos marcados com ⚖️ são propostas. Quando aprovada, troque esta nota por "Aprovada em <data> por <nome, cargo>" e registre a decisão no `PLANO_MELHORIAS_MEDICORE.md`.

## 1. A quem se aplica

Aos dados pessoais tratados pelo MediCore no ambiente de **produção** (dados reais de pacientes, médicos e equipe). Os ambientes de homologação e demonstração **só têm dados fictícios**, e dados de demonstração nunca vão para a produção (D27): o banco de produção nasce vazio e a semeadura recusa `AMBIENTE=producao`.

## 2. Prazos de guarda

| Dado                                           | Exemplos no MediCore                                                                                              | Prazo                                                                                                                | Base                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **Prontuário** (registros clínicos)            | internações e seus eventos, atendimentos da emergência (triagem, reavaliações, desfecho), dispensações, consultas | **mínimo de 20 anos a partir do último registro**                                                                    | Lei 13.787/2018, art. 6º; Resolução CFM 1.821/2007 |
| Cadastro do paciente                           | nome, CPF, contato, convênio, responsável, alergias, consentimento                                                | enquanto houver prontuário dele                                                                                      | acompanha o prontuário                             |
| Cadastro de médicos e da equipe (usuários)     | nome, CRM, e-mail, perfis                                                                                         | enquanto houver vínculo + ⚖️ 5 anos                                                                                  | obrigações trabalhistas e de responsabilidade      |
| **Trilha de auditoria** (acessos e alterações) | quem viu ou mudou cada registro (BL-03)                                                                           | ⚖️ **5 anos** para os acessos; o que é registro clínico segue o prontuário                                           | D32 (a validar)                                    |
| Registro de incidentes de segurança            | `docs/PLANO_INCIDENTE.md`                                                                                         | **mínimo de 5 anos**                                                                                                 | Resolução CD/ANPD nº 15/2024                       |
| Estoque da farmácia                            | lotes, movimentações                                                                                              | ⚖️ 5 anos                                                                                                            | fiscal e sanitário (confirmar com a farmácia)      |
| Sessões, convites, tentativas de login         | dados técnicos de acesso                                                                                          | até 12 h (sessão), 48 h (convite), 30 min (link de senha); as linhas antigas podem ser apagadas depois de ⚖️ 90 dias | segurança                                          |
| Cópias de segurança (backup)                   | PITR, cópia diária                                                                                                | 7 dias (PITR) e 35 dias (cópia), com bloqueio de retenção                                                            | D33, `docs/OPERACAO.md`                            |

### O que muda no sistema por causa desta política

- **A retenção A15 não roda na produção** (Fase 30). Os prazos dela (internações e dispensações depois de 30 dias, atendimentos depois de 7) vieram do limite do armazenamento do navegador (D15) e apagariam o prontuário. Nos ambientes de dados fictícios ela continua.
- **A trilha de auditoria ainda não apaga nada.** O descarte dela entra quando o prazo for aprovado, como rotina feita pelo dono das tabelas (o usuário da aplicação não apaga a trilha, BL-03.5).
- **Backups:** o descarte é automático (fim do PITR; regra de ciclo do bucket depois de 36 dias).

## 3. Descarte

Depois do prazo, o dado é **eliminado** de forma que não possa ser recuperado, ou **anonimizado** se for preciso para estatística. O descarte:

1. é aprovado pelo encarregado (DPO) e, no caso do prontuário, pela comissão de revisão de prontuários;
2. é registrado: o quê, quantos registros, o período, quem aprovou e quando (Lei 13.787/2018, art. 6º, § 4º);
3. alcança os backups pelo próprio ciclo deles: um backup não é restaurado para "recuperar" dado descartado.

Em vez da eliminação, o prontuário pode ser **entregue ao paciente** (Lei 13.787/2018, art. 6º, § 2º).

## 4. Direitos do titular

O titular pode pedir a confirmação e o acesso aos dados, a lista de quem os acessou e uma cópia (LGPD, art. 18). No MediCore, o Administrador gera o relatório em **Paciente → ⋯ → Pedido do titular (LGPD)** (BL-03.4). A geração fica na auditoria.

Pedidos de eliminação **não se aplicam ao prontuário** enquanto durar o prazo legal (LGPD, art. 16, I: cumprimento de obrigação legal).

## 5. Responsáveis

| Papel               | Quem                                                                                                    | O que faz                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Controlador         | ⚖️ o hospital                                                                                           | define as finalidades e aprova esta política                     |
| Encarregado (DPO)   | ⚖️ a definir                                                                                            | ponto de contato com titulares e com a ANPD; aprova descartes    |
| Operadores          | Google Cloud (São Paulo), Vercel, Resend (e-mail, opcional), Sentry (monitoramento, sem dados pessoais) | contratos de operador de dados (D23, RS-21)                      |
| Responsável técnico | ⚖️ a definir                                                                                            | backup, teste de restauração mensal, chaves (`docs/OPERACAO.md`) |

## 6. Revisão

Uma vez por ano, ou quando a lei, a ANPD ou o CFM mudarem as regras.
