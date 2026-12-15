# Fase 46 — Lembretes por WhatsApp, SMS ou e-mail (BL-15)

- **Branch:** `feat/fase-46-lembretes`, sobre a `feat/fase-45-convenios`. A Fase 45 ainda não foi
  mesclada; mescle o PR dela antes deste.
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 46.0 a 46.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-15.0 a BL-15.4, D49, R-LB1, R-LB2

## Resumo

O lembrete da consulta sai 48 h e 24 h antes, por WhatsApp, SMS ou e-mail. Só vai para quem aceitou
(R-LB1) e só das 8h às 20h (R-LB2). O paciente confirma, cancela ou pede para não receber mais, por
mensagem ("1", "2", "SAIR") ou pelo link. Quando o lembrete não é entregue, vira "ligar para o
paciente" no sino da Recepção.

A D49 foi seguida como recomendada (o pedido de executar a fase). **O provedor e os modelos de
mensagem dependem de você (👤 46.0.1, 46.0.2):** o código fala com ele por um contrato neutro e,
sem ele, nada sai. Nos testes e no e2e, o provedor é simulado.

### Consentimento de contato (BL-15.1, R-LB1)

- **No cadastro do paciente (seção Contato):** "Lembretes de consulta", com uma caixa por canal
  (WhatsApp, SMS, e-mail).
  - O e-mail pede o e-mail do paciente; WhatsApp e SMS pedem o telefone.
  - Ao salvar, o sistema grava os canais, quando e quem marcou (`consentimentoContato`). Salvar
    os mesmos canais não muda o registro.
  - Desmarcar tudo revoga: o registro fica, com a lista vazia.
- **No detalhe:** "Aceita por SMS — registrado em 14/12/2026 por Ana", ou "Não aceita lembretes".
- **O paciente sai por conta própria:** "SAIR" na resposta ou o botão do link. Isso revoga o
  consentimento (autor "Paciente (lembrete)"), grava a atividade e para os lembretes dele que
  estavam na fila.
- **Nos dois modos.** O envio, porém, é só do servidor.

### Enviar (BL-15.2, A26)

- **A26 (nova):** os lembretes que nascem agora.
  - Valem as consultas agendadas, de paciente ativo e com um canal aceito e com destino.
  - Entre as antecedências já alcançadas (48 h, 24 h), vale a menor.
  - Nada se repete para a mesma consulta, antecedência e horário. Nada sai com menos de 12 h
    depois de outro lembrete da mesma consulta, nem com menos de 2 h para a consulta.
  - **R-LB2:** só das 8h às 20h, no fuso do hospital.
- **O canal:** o primeiro aceito, na ordem WhatsApp, SMS, e-mail. Na hora do envio o canal é
  conferido de novo; se o paciente trocou, vai pelo próximo aceito.
- **O texto:** data, hora, médico, endereço do hospital, as respostas ("1/2/SAIR", fora do e-mail)
  e o link. **Nunca o motivo da consulta nem o nome do paciente.**
- **A fila no banco (tabela `lembretes`, migração `0018`):**
  - um índice único impede duplicar, mesmo com várias instâncias;
  - cada instância pega até 50 com `FOR UPDATE SKIP LOCKED`;
  - falha: nova tentativa em 5, 30 e 120 min; depois, "Não entregue";
  - a consulta mudou (reagendada, cancelada): o lembrete é cancelado, e a reagendada ganha os dela;
  - preso em "enviando" há mais de 10 min (instância caiu): volta à fila.
- **Quando roda:** a cada volta do relógio das rotinas (15 min) e a cada chamada do Cloud
  Scheduler. Não é rotina do dia.
- **Provedores** (`LEMBRETES_PROVEDOR`):
  - `http`: o contrato neutro, `POST` com token e resposta `{ id }` (`PUBLICACAO.md`, 7c);
  - `simulado`: caixa em memória, para desenvolvimento, testes e demonstração. A API recusa subir
    com ele na produção;
  - o e-mail vai pelo Resend da Fase 28, quando houver.
- **Auditoria e tempo real:** a tabela é auditada e está no canal de tempo real.

### Confirmar ou cancelar (BL-15.3)

- **Pelo retorno do provedor:** `POST /lembretes/retorno`, assinado com HMAC-SHA256 do corpo.
  - Assinatura errada: 403. Sem o segredo configurado, a rota não existe.
  - A entrega só avança (enviado → entregue → lido); retorno repetido ou atrasado não muda nada.
  - "1", "sim" ou "confirmo" confirmam; "2", "cancelar" ou "não" cancelam; "SAIR" revoga. Vale
    só a primeira resposta.
- **Pelo link (`/lembrete/:token`):** página pública, fora do layout e sem login.
  - O token de 32 bytes é a credencial; só o hash fica no banco.
  - A página mostra o médico, a data e a hora, sem o paciente e sem o motivo.
  - Os botões: Confirmar presença; Cancelar a consulta, com uma segunda confirmação; Não quero
    mais receber lembretes.
  - `Cache-Control: no-store`.
- **Confirmada:** a consulta ganha `confirmacao` (quando, por onde, canal), com o selo
  "Confirmada pelo paciente" na agenda do dia e no detalhe e a linha "Confirmação".
- **Cancelada:** motivo "Cancelada pelo paciente (lembrete)". O horário liberado vai para a lista
  de espera, como qualquer cancelamento (Fase 44).
- **Quem fez:** sem sessão, o autor é "Paciente (lembrete)" na auditoria, e a rotina é "Lembretes
  (rotina do servidor)". Para isso, o contexto da requisição ganhou o campo `autor`.

### Acompanhar (BL-15.4)

- **Card "Lembretes" no detalhe da consulta:** para cada lembrete, quando (48 h ou 24 h antes),
  canal, situação, última mudança e resposta. No celular, vira cartões; no modo navegador, só o
  aviso de que os lembretes são do servidor.
- **Lembrete não entregue** de consulta ainda por vir: notificação "Lembrete não entregue: ligar
  para o paciente" no grupo agenda (Recepção), sem o nome do paciente.
- **Relatório da agenda, seção "Faltas com e sem lembrete" (46.4.1):** consultas realizadas e
  faltas, e a taxa de faltas, com lembrete entregue, sem lembrete e confirmadas pelo paciente.

## Testes

| Parte               | Resultado                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| Domínio             | 502 testes (+13), 96,6% das linhas                                       |
| App                 | 802 testes (+10), 92,3%                                                  |
| API                 | 555 testes (+15), 98,0%                                                  |
| Contrato            | 61 testes                                                                |
| e2e, modo navegador | 192 e 7 pulados (+3 e 1 pulado)                                          |
| e2e, modo API       | 57 e 1 pulado (+3 e 1 pulado)                                            |
| Pacote inicial      | 164,3 kB (+0,5; a Onda 3 está em +2,9 de 5); 155,6 kB no modo API (+0,4) |

- **Domínio (`lembretes.test.ts`, 13):**
  - canal e destino; o registro do consentimento (mantém, troca, revoga) e o texto dele;
  - o esquema exige o destino do canal;
  - A26: a janela, a menor antecedência, perto demais, não repetir, 12 h entre dois, reagendada,
    inativo;
  - o texto sem motivo nem nome; as respostas; as tentativas; o retorno que só avança;
  - o aviso de ligar; a seção do relatório.
- **API (`lembretes.test.ts`, 10, e `lembretes-provedor.test.ts`, 3):**
  - o consentimento;
  - só com consentimento, o SMS com o texto certo, sem repetir e sem o token na resposta;
  - a rotina a cada volta; fora da janela nada sai;
  - as tentativas até "Não entregue" e o aviso para a Recepção;
  - consulta cancelada antes do envio;
  - retorno: 403, só avança, "1" confirma, a segunda resposta não vale;
  - link: página sem o paciente, cancelar, 409, 404;
  - SAIR revoga e para a fila;
  - auditoria com "Paciente (lembrete)";
  - os provedores `http` (contrato, erros sem o telefone), e-mail, por canal e simulado;
  - a configuração (simulado nunca na produção).
- **Serviços nos dois modos (`lembretes.service.test.ts` no app e `servicos/lembretes.test.ts` na
  API, 2 cada, com as mesmas asserções):** o consentimento.
- **Contrato, matriz, eventos, migração:**
  - as rotas novas no OpenAPI; o retorno é documentado com um segredo de exemplo;
  - a matriz trata o retorno como a rota das rotinas: só existe com o segredo;
  - 19 tabelas com eventos; 19 migrações.
- **Telas (`lembretes.paginas.test.tsx`, 7):**
  - consentimento com o erro do e-mail e o registro no detalhe; "não aceita";
  - o selo, a confirmação e o card na consulta;
  - a página do link: modo navegador, confirmar, cancelar com a segunda confirmação e o conflito,
    link inválido.
- **e2e, `cenario25-lembretes`:**
  - **nos dois modos:** consentimento e card, com axe no formulário; e 375 px na página do link;
  - **só no navegador:** o aviso da página do link;
  - **só na API:** a rotina envia o SMS, o card mostra o envio, o link não mostra o paciente, axe
    na página do link, confirmar, e o selo e a resposta na consulta.

Conferidas as capturas em 375 e 1280 px, claro e escuro, de:

- o formulário com os canais e o detalhe do paciente;
- a página do link (aberta, cancelar e confirmado);
- a consulta com o selo e o card.

## Achados

1. **O pacote inicial subiu 2,1 kB na primeira medição:** o serviço de pacientes, que está no
   pacote inicial, puxava as contas e os textos dos lembretes. Agora a regra do consentimento fica
   num módulo mínimo (`utils/consentimento-contato`), junto com os tipos dos lembretes, no grupo
   `dominio-base`. Ficou em +0,5 kB.
2. **Não existe cor "success" no tema:** o selo e a mensagem de confirmação saíam brancos no escuro
   (as capturas pegaram). Passaram a usar a cor primária. `CardAlergias` usa a mesma classe
   inexistente; fica para quem mexer nele.
3. **Teste instável no cenário 22 (calendário, Fase 43):** no modo API, o "Mover para…" pelo
   teclado falhou uma vez em três rodadas. O menu abria antes de a semana terminar de recarregar
   pelo tempo real e se fechava. O teste agora reabre o menu enquanto ele não estiver aberto;
   verde nos dois modos.
4. **A rotina não tinha autor:** a resposta do paciente, sem sessão, ficava como "Usuário de
   demonstração" na auditoria. Resolvido com o `autor` no contexto da requisição.

## Desvios e decisões

- **O provedor é um contrato neutro (`http`)**, não um fornecedor escolhido. A escolha e os modelos
  são 👤 (46.0.1, 46.0.2); um adaptador do provedor traduz, se ele não falar este contrato.
- **Horário fixo das 8h às 20h (D49).** A BL-15.1 fala em "canais aceitos e horários"; a
  preferência de horário de cada paciente virou o item novo **BL-66**.
- **48 h e 24 h** (o plano, 46.2.1); a especificação fala só de 24 h. Valem as duas, sem dois
  avisos com menos de 12 h entre eles.
- **"Antes × depois" (46.4.1) virou "com × sem lembrete"** no mesmo período: compara grupos
  comparáveis, e não depende de uma data de corte.
- **"Tarefa de ligar" (BL-15.4) é a notificação da Recepção**, derivada como as outras (D42).
- **Modo navegador:** o consentimento é gravado, mas os lembretes são do servidor. O card e a
  página do link avisam.
- **O destino não é guardado no lembrete:** vem do cadastro (cifrado) na hora do envio.

## Depende de você (👤)

- Merge do PR da Fase 45 e depois deste, cada um com o `verificacoes` verde (a regra da Fase 41
  ainda não foi aplicada no GitHub).
- **Provedor de mensagens:**
  - contratar o provedor (WhatsApp Business oficial, SMS) com o contrato de operador de dados;
  - aprovar com ele os modelos de mensagem;
  - configurar as variáveis e os segredos (`PUBLICACAO.md`, 7c);
  - passar a ele o segredo do retorno.
- Tag `v2.4.0` da Fase 44, se ainda não foi criada. A **2.5.0** (Fases 45 e 46) fica só na tag,
  como a 2.4.
- Leitor de tela (NVDA) no formulário do paciente e na página do link.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
