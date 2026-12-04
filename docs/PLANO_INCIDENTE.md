# Plano de resposta a incidente de segurança

> **MINUTA (Fase 30, BL-04.6): depende da aprovação da Gestão, da TI e do jurídico.** Quando aprovado, registre aqui a data e quem aprovou, e preencha os contatos da seção 1.

**Incidente** é qualquer evento que possa comprometer a confidencialidade, a integridade ou a disponibilidade de dados pessoais. Exemplos: acesso indevido a cadastros, vazamento de uma cópia do banco, conta de usuário roubada, chave exposta, perda de dados.

## 1. Quem chamar

| Papel                                      | Nome | Contato | Substituto |
| ------------------------------------------ | ---- | ------- | ---------- |
| Coordenador do incidente (TI)              |      |         |            |
| Encarregado de dados (DPO)                 |      |         |            |
| Gestão do hospital                         |      |         |            |
| Jurídico                                   |      |         |            |
| Responsável técnico (Google Cloud, Vercel) |      |         |            |

## 2. Os cinco passos

### 2.1 Detectar e abrir o registro (hora zero)

De onde costuma vir o alerta:

- o Sentry, com erros da API, falha de cópia, falha de integridade da auditoria ou violação de invariante;
- a conferência de integridade da trilha;
- o aviso de um usuário ou de um paciente;
- o aviso de um fornecedor.

Abra o registro do incidente (seção 4) **na hora**, mesmo sem ter certeza. A data em que o hospital **soube** que houve dado pessoal comprometido é a que conta para os prazos.

### 2.2 Conter (primeiras horas)

Use o que se aplica ao caso:

| Situação                                   | O que fazer                                                                                                            | Onde                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Conta de usuário comprometida              | Desativar a conta (encerra as sessões); redefinir o segundo fator                                                      | Configurações → Usuários     |
| Muitas contas, ou sessão roubada           | Encerrar **todas** as sessões: `UPDATE sessoes SET encerrada_em = now() WHERE encerrada_em IS NULL` (dono das tabelas) | Cloud SQL Studio             |
| Credencial do banco exposta                | Trocar a senha do usuário no Cloud SQL e a versão do segredo; publicar de novo                                         | `docs/backend/PUBLICACAO.md` |
| Conta de serviço ou chave de dados exposta | Tirar o papel `cryptoKeyDecrypter` da conta exposta; criar outra conta                                                 | `docs/OPERACAO.md`, seção 3  |
| Ataque em andamento                        | Tirar a API do ar (`gcloud run services update … --max-instances 0`) ou bloquear por IP no Cloud Armor                 | Google Cloud                 |
| Dado apagado ou corrompido                 | **Não** apagar nada; restaurar em ambiente isolado para comparar                                                       | `docs/OPERACAO.md`, seção 2  |

Preserve as evidências: não apague logs nem a trilha de auditoria (ela já é só de inclusão).

### 2.3 Avaliar (até 2 dias úteis)

Com a trilha de auditoria (Configurações → Auditoria, filtros por pessoa e período, exportação CSV), levante:

- **quais dados:** categorias e quantidade de titulares, incluindo crianças, adolescentes e idosos;
- **se estavam cifrados:** CPF, telefone e e-mail ficam cifrados no banco (BL-04.2). Uma cópia do banco sem a chave do KMS não os expõe, mas nome, data de nascimento e dados clínicos não são cifrados;
- **o risco aos titulares:** dado de saúde é dado sensível (LGPD, art. 5º, II);
- **a causa e as medidas** de segurança que existiam antes.

Decisão do Encarregado com o jurídico: o incidente **pode trazer risco ou dano relevante** aos titulares? Se sim, há comunicação obrigatória.

### 2.4 Comunicar (prazo: 3 dias úteis)

Pela Resolução CD/ANPD nº 15/2024, quando houver risco ou dano relevante:

- **ANPD:** em até **3 dias úteis** da ciência, pelo formulário do site da ANPD. Informações que faltarem vão numa comunicação complementar em até **20 dias úteis**.
- **Titulares:** no mesmo prazo, em linguagem simples, de forma **direta e individual** quando for possível identificá-los (telefone, e-mail, mensagem). A comunicação diz:
  - o que aconteceu e quais dados;
  - os riscos;
  - o que o hospital fez;
  - o que a pessoa pode fazer;
  - a data da ciência;
  - um contato.
- **Comprovação:** depois de comunicar os titulares, informe à ANPD que isso foi feito e como.

Modelos de texto para a ANPD e para os titulares: ⚖️ a preparar com o jurídico.

### 2.5 Registrar e aprender (até 30 dias)

- Feche o registro (seção 4), com a linha do tempo e as decisões.
- Faça uma revisão sem culpados: o que permitiu o incidente e o que muda (tarefa no backlog, com prazo).
- Guarde o registro por **pelo menos 5 anos**, tenha havido comunicação ou não.

## 3. Ensaio

Uma vez por ano, simule um incidente, por exemplo "uma cópia do banco foi parar fora do hospital", seguindo este plano do começo ao fim, e meça os tempos.

## 4. Registro de incidentes

| Nº  | Ciência (data e hora) | Descrição | Dados e titulares | Risco relevante? | ANPD (data) | Titulares (data) | Medidas | Fechado em |
| --- | --------------------- | --------- | ----------------- | ---------------- | ----------- | ---------------- | ------- | ---------- |
|     |                       |           |                   |                  |             |                  |         |            |
