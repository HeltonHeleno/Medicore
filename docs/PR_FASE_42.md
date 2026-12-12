# Fase 42 — Tempo real entre usuários (BL-06)

- **Branch:** `feat/fase-42-tempo-real` (sobre a `main` com a Fase 41 e a 2.3.0)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 42.0 a 42.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-06.1 a BL-06.4, D45, R-TR1

## Resumo

O que uma pessoa grava aparece na tela das outras **em segundos**, sem recarregar: a fila da
emergência, o mapa de leitos, o estoque, o Painel, a agenda e o sino. Até aqui, no modo API, as
telas operacionais consultavam a API a cada 30 s (D26); agora essa consulta fica só de reserva,
para quando o canal cair.

A D45 foi seguida como recomendada (o pedido de executar a fase): **Server-Sent Events**.

### Como funciona (BL-06.1)

```
gravação (qualquer instância) ──► gatilho medicore_avisar ──► pg_notify (depois do commit)
                                                                 │ LISTEN (uma conexão por instância)
navegador ◄── GET /api/v1/eventos (SSE) ◄── canal da instância ◄─┘
   └─► a tela daquela coleção relê pela API (que confere a permissão e audita)
```

- **No banco** (migração `0015`): um gatilho em cada uma das 15 tabelas que as telas assinam avisa
  `{ tabela, id, versao }`. O PostgreSQL só entrega o aviso **depois do commit** (nunca o de uma
  transação desfeita) e para **todas as instâncias** da API que escutam: é a entrega entre
  instâncias do Cloud Run (42.1.2).
- **R-TR1:** o evento não leva nenhum dado do registro; a tela relê pela API.
- **Na API** (`eventos/canal.ts`): avisos da mesma gravação são juntados numa janela de 100 ms (acima
  de 20 linhas da mesma coleção, um evento só da coleção). Cada evento ganha um número, e os últimos
  500 ficam para quem reconecta com `Last-Event-ID`.
- **Quem recebe:** cada conexão só recebe as coleções que os perfis da sessão podem ler (hoje
  todas exigem `ver`; a tabela fica no domínio, `contrato/eventos.ts`).
- **A sessão** é conferida a cada minuto **sem renová-la**: sair, "encerrar as outras sessões" ou
  usuário desativado fecham o fluxo com `sessao`.

### Telas (BL-06.2, BL-06.3)

- O repositório do modo API liga o canal quando a primeira tela assina e desliga quando a última
  sai. Cada `mudanca` recarrega só as telas daquela coleção.
- **Reserva:** a consulta de 30 s (D26) só roda com o canal fora do ar.
- **Sino:** relógio de 30 s nos dois modos, porque os prazos (espera acima do tempo-alvo,
  observação longa) mudam sem gravação nenhuma.
- **Aviso sonoro opcional** (BL-06.3): em "Meu perfil", "Tocar um aviso sonoro com paciente vermelho
  na fila e pedido de leito novo", **desligado por padrão**. Dois bipes curtos gerados no navegador
  (sem arquivo de áudio). O anúncio escrito do sino continua.

### Reconectar (BL-06.4)

- **Espera crescente:** 1 s, 2 s, 4 s… até 30 s, controlada pelo app (não a reconexão fixa do
  `EventSource`).
- **Nada se perde numa queda curta:** ao reconectar, o app pede o que perdeu (`?desde=<último>`). A
  API manda os eventos do histórico ou, sem ele (outra instância, queda longa), `recarregar`.
- **Faixa "Reconectando ao servidor…"** depois de 10 s fora; quedas curtas não piscam. Some sozinha
  quando a conexão volta.
- **Limite dos proxies:** o Cloud Run e a Vercel cortam conexões de 300 s. A API fecha cada uma aos
  240 s com `renovar`, e o app reconecta na hora, do ponto em que parou.

## Conexões longas no provedor (42.0.1)

- **Cloud Run:** aceita SSE. O workflow passa a dizer `--timeout 300` (explícito) e
  `--concurrency 400`, porque cada aba aberta ocupa uma vaga de concorrência (o padrão é 80; com 3
  instâncias, o tempo real sozinho esgotaria as vagas).
- **Vercel:** o Routing Middleware repassa o corpo em fluxo (teste novo no `proxy-api`).
- Tudo em `docs/backend/PUBLICACAO.md`, seção 7b, com o roteiro para conferir depois de publicar.

## Testes

- **API** (`test/eventos.test.ts`, 15):
  - o canal sem banco: janela, limite, `TRUNCATE`, histórico, reconexão ao banco, assinante fechado;
  - o fluxo HTTP de verdade: 401 sem sessão, evento depois do commit e nenhum no rollback, só
    coleção, id e versão, `Last-Event-ID`, `recarregar`, ping, `renovar`, sessão encerrada, 503
    acima do limite;
  - **duas instâncias no mesmo banco:** a gravação da outra chega aqui;
  - **42.T.2, 200 conexões abertas:** o evento chega a todas em 56 ms, com ~52 kB por conexão
    (servidor e clientes no mesmo processo), uns 10 MB no total, contra os 512 MiB do Cloud Run.
- **App:** o canal com um `EventSource` falso (abrir, avisar, espera crescente, `?desde=`, renovar,
  sessão, reserva de 30 s), a faixa (só depois de 10 s), o modo navegador (sem faixa), o som (só
  ligado, só vermelho e pedido novos, nunca na primeira carga), a preferência e o repasse em fluxo.
- **e2e, `cenario21-tempo-real`** (modo API, **dois navegadores** com sessões diferentes): a chegada
  na fila, o leito bloqueado no mapa e o medicamento renomeado no estoque aparecem no outro em
  **menos de 3 s**. Conferido ao contrário: com o canal desligado, o teste falha.

| Parte               | Resultado                                                                       |
| ------------------- | ------------------------------------------------------------------------------- |
| Domínio             | 462 testes (+4), 97,6% das linhas                                               |
| App                 | 741 testes (+13), 92,2%                                                         |
| API                 | 508 testes (+15), 98,2%                                                         |
| Contrato            | 61 testes                                                                       |
| e2e, modo navegador | 176 e 6 pulados (os 4 do cenário 21 são do modo API)                            |
| e2e, modo API       | 41 (+5: o cenário 21 e o cenário 4 com aviso, que antes era pulado)             |
| Pacote inicial      | 161,8 kB (+0,4; Onda 3 a partir de 161,4, teto +5); 153,8 kB no modo API (+1,0) |

Capturas da faixa e da preferência em 375 e 1280 px, claro e escuro, conferidas; axe sem violações
com a faixa aberta e em "Meu perfil".

### Testes de duas abas no modo API

Com o canal, a segunda aba fica sabendo da mudança na hora, como já acontecia no modo navegador:

- **cenário 4, "a segunda é avisada":** deixou de ser pulado no modo API;
- **variantes "sem o aviso"** (cenário 4, teste 2, e cenário 8): bloqueiam também o canal daquela
  aba, como já bloqueavam o evento `storage`.

## Desvios e decisões

- **Relê o que perdeu, não tudo:** o plano (42.4.1) dizia "ao voltar, recarrega tudo"; a
  especificação (BL-06.4, que prevalece) diz "relê o que mudou desde o último evento". Feito pelo
  histórico; sem ele, recarrega tudo.
- **O sino continua com o relógio de 30 s** (os prazos andam sem gravação); a especificação não
  pedia, mas sem ele as notificações por prazo deixariam de aparecer no modo API.
- **Som** só para o vermelho novo e o pedido de leito novo, como a BL-06.3; a preferência fica em
  "Meu perfil", na conta como as outras; o som toca onde o MediCore estiver aberto (o sino lê as
  preferências sincronizadas da conta).
- **Uma conexão por aba:** com HTTP/2 (Vercel) não há o limite de 6 conexões do HTTP/1.1.

## Achado: a inatividade de 30 min não expira com o app aberto (BL-63)

Qualquer requisição renova a sessão. Desde a Fase 28, a recarga automática a cada 30 s (D26) e o
relógio do sino renovam a sessão sozinhos, então a expiração por 30 min sem uso (D29) só acontece
com o app fechado. Esta fase não muda isso (o relógio do sino continua). Proposta no backlog:
requisições automáticas não renovam o último uso.

## Depende de você (👤)

- Merge com o `verificacoes` verde (a regra da Fase 41 ainda não foi aplicada no GitHub).
- Depois de publicar a API: conferir o tempo real com dois navegadores (`PUBLICACAO.md`, 7b).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
