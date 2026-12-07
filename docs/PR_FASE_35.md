# Fase 35 — CID-10 na internação e na emergência (BL-23)

- **Branch:** `feat/fase-35-cid10` (sobre a `main`, depois do PR #19)
- **Plano:** `PLANO_EXECUCAO_MELHORIAS.md`, tarefas 35.0 a 35.F
- **Especificação:** `PLANO_MELHORIAS_MEDICORE.md`, BL-23.1 a BL-23.3, D40, R-CID1

## Resumo

O diagnóstico passa a ser codificado pelo CID-10, além do texto livre. O médico busca pelo código ("J18.9", "j189") ou pela descrição sem acento ("pneumonia"). O sistema grava o código e a descrição da tabela no CID principal e em até 5 secundários. Alta, transferência e pedido de leito da emergência não seguem sem o CID principal. É o que a BL-40.5 (relatório por diagnóstico) precisa.

A D40 foi seguida como recomendada (o pedido de executar a fase).

### A tabela (BL-23.1)

- **Fonte:** os arquivos CSV do DATASUS, **versão 2008**, de domínio público.
  - 22 capítulos, 275 grupos e 14.233 códigos, dos quais 12.451 são escolhíveis: as subcategorias e as categorias sem subdivisão.
  - Para a tabela embutida no domínio (`packages/dominio/src/dados/cid10.json`), a fonte foi copiada como JSON compacto pelo `scripts/gerar-cid10.ts`.
- **No navegador:** a tabela é carregada **sob demanda**, num pedaço próprio de 166 kB gzip, só quando uma tela de CID abre. O pacote inicial não muda.
- **No banco:** a migração `0011` cria quatro tabelas: `cid10`, `cid10_capitulos`, `cid10_grupos` e `cid10_versoes`.
  - O `migrar` importa a tabela embutida se ainda não há versão.
  - A CLI `npm run cid10:importar -w @medicore/api -- <pasta> "<versão>"` importa uma pasta mais nova do DATASUS.
  - A importação é idempotente. Um código que sai na versão nova fica `vigente=false`, e nada é apagado, porque os diagnósticos antigos apontam para ele.
  - O papel da aplicação **só lê** essas tabelas (REVOKE); um INSERT dá 42501.
- **Busca:** `GET /cid10?busca=` (até 20 resultados, permissão de leitura) e `GET /cid10/versao`.
  - Ordem dos resultados: código exato, prefixo do código, descrição que começa com o termo, palavra que começa com o termo, depois o que contém o termo.
  - Leva menos de 200 ms, conferido nos testes do domínio e da API.

### Informar o CID (BL-23.2, R-CID1)

| Onde                                       | CID principal                               |
| ------------------------------------------ | ------------------------------------------- |
| Alta (L3), inclusive óbito                 | **Obrigatório**                             |
| Desfecho da emergência: transferência (E5) | **Obrigatório**                             |
| Pedir leito da emergência (E6)             | **Obrigatório** (é o desfecho "internação") |
| Internar (L1)                              | Opcional; já vem da solicitação de leito    |
| Editar internação (L7)                     | Opcional; sem informar, mantém o atual      |
| Solicitação eletiva (L9)                   | Opcional                                    |
| Desfecho da emergência: alta e óbito (E5)  | Opcional                                    |
| Evasão                                     | Sem CID                                     |

- **Regras de validação** (no domínio, iguais nos dois modos):
  - o código existe na tabela;
  - o código é escolhível ("J18" tem subcategorias, então pede "J18.x");
  - um código com asterisco não pode ser o principal;
  - a restrição de sexo do DATASUS é respeitada (ex.: O80.0 só para o sexo feminino, N40 só para o masculino). Com sexo "outro" ou "não informado" a regra não é conferida, e um atendimento provisório usa o sexo informado nele.
- **Secundários:** até 5, sem repetir o principal ou outro secundário.
- **O texto livre continua.** O motivo da internação e a observação da alta não mudam.

### Mostrar o CID (BL-23.3)

- Os detalhes da internação e do atendimento mostram "CID principal" e "CIDs secundários" no formato "J18.9 — Pneumonia não especificada".
- A internação ganha o evento **"CID alterado"** (de → para), na alta e na edição.
- Os eventos de pedido de leito e de desfecho da emergência mostram "CID …".
- A leitura do detalhe já entra na auditoria de acesso (BL-03). A gravação do diagnóstico entra pela trilha das tabelas `internacoes`, `solicitacoes` e `atendimentos`.

## Desvios do plano

1. **Fonte da tabela:** os CSV do DATASUS versão 2008, obtidos de uma cópia pública no GitHub, porque o site do DATASUS não é acessível daqui. 👤 Confirme a versão, ou importe a mais nova com `cid10:importar`.
2. **CID obrigatório também no pedido de leito da emergência (E6).** A D40 pede o CID "no desfecho de internação", e na emergência a internação começa pelo pedido de leito.
3. **Opcional em L1, L7, L9 e na alta/óbito da emergência.** A D40 só torna obrigatório na alta e nos desfechos de internação e transferência.
4. **Regras de asterisco e de sexo** acrescentadas. Vêm da própria tabela do DATASUS e evitam códigos inválidos para faturamento.
5. **A tabela CID-10 não é auditada.** É dado de referência, só leitura para a aplicação.
6. **A versão da tabela é lida na subida da API.** Depois de um `cid10:importar`, reinicie a API.
7. **Numeração:** o plano fala em L6, E7 e E8; no sistema são L3 (alta), E5 (desfecho) e E6 (pedir leito).

## Achados

1. **A tabela era pedida mesmo sem CID informado.** Isso carregava 1 MB à toa ao internar ou editar sem diagnóstico. Agora o serviço só pede a tabela quando há um principal.
2. **A carga da tabela na subida da API derrubava o servidor quando o banco não respondia.** Agora uma falha vira aviso no log, e a próxima requisição tenta de novo.
3. **i18n:** os códigos das falhas viraram `cid_*` (snake_case), como nas fases 33 e 34.

## Números

| Indicador                  | Fase 34                             | Fase 35                                                     |
| -------------------------- | ----------------------------------- | ----------------------------------------------------------- |
| Testes do domínio          | 333                                 | **346**                                                     |
| Testes do app              | 651                                 | **659**                                                     |
| Testes da API              | 453                                 | **462**                                                     |
| Testes de contrato         | 61                                  | 61                                                          |
| Cobertura (linhas)         | domínio 97,5%, app 91,7%, API 98,1% | domínio **97,5%**, app **91,9%**, API **98,1%**             |
| Playwright, modo navegador | 154                                 | **155** (+ cenário 15)                                      |
| Playwright, modo API       | 28 + 1 pulado                       | **29** + 1 pulado (+ cenário 15)                            |
| Pacote inicial (gzip)      | 160,7 kB; 150,7 kB no modo API      | **160,7 kB** (sem mudança); **150,8 kB** no modo API (+0,1) |
| Rotas da API               | —                                   | + 2 (`/cid10`, `/cid10/versao`)                             |

Na Onda 2, o pacote inicial segue em +4,3 kB dos +5 kB de teto. A tabela é um pedaço carregado sob demanda.

## Verificação

- [x] `lint`, `format:check`, `i18n:verificar`, `typecheck`, OpenAPI regenerado
- [x] Domínio:
  - tabela (contagens, escolhíveis, asterisco, sexo);
  - busca ("pneumo" acha J18.9, sem acento, menos de 200 ms);
  - `resolverDiagnostico` com cada falha;
  - esquemas (obrigatório, repetido, secundário sem principal);
  - leitor dos CSV do DATASUS.
- [x] Serviços no navegador e os mesmos contra a API e o banco:
  - alta com e sem CID, óbito;
  - internar com o CID da solicitação, editar mantendo o CID;
  - pedir leito, transferência e evasão.
- [x] Migração `0011`, importação idempotente e versão nova (`fora`), papel da aplicação recusado (42501), rotas `/cid10` (busca vazia dá 422)
- [x] Telas: a alta sem CID mostra o erro no campo; o CID escolhido aparece no detalhe; pedir leito com CID
- [x] e2e: alta sem CID recusada → busca "pneumo" → J18.9 + E11.9 → detalhe (`cenario15`, nos dois modos); cenários 5, 6, 9 e 10 com CID; axe com a busca aberta e um secundário
- [x] Telas em 375 e 1280 px, claro e escuro, com capturas conferidas (busca aberta, diálogo de alta, detalhe e histórico)
- [ ] 👤 Confirmar a versão da tabela; sessão de uso (~10 min) e CI verde; mesclar **depois** do `verificacoes` terminar

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01TpSdmCvMp9hkqHxXnLjuub
