---
name: qg-bobgrow
description: >
  Gerencia o QG de operações da BobGrow via pipeline "IA Mission Control" no GoHighLevel.
  Use quando o usuário mencionar QG, mission control, kanban, criar demandas, consultar pipeline,
  mover cards, atribuir responsáveis, atualizar campos de oportunidades, calendários, tasks,
  associações, pagamentos, conversas, enviar mensagens, ou qualquer operação relacionada
  à gestão de tarefas e comunicação da BobGrow.
---

# QG BobGrow - IA Mission Control

Skill central de operações da BobGrow. Orquestra demandas, tarefas, comunicação e equipe através do pipeline "IA Mission Control" no GoHighLevel (GHL).

## Quando Ativar

Ative esta skill quando o usuário mencionar:
- QG, quartel general, mission control, kanban
- Criar/nova demanda, task, tarefa, card
- Pipeline, colunas, stages, mover card
- Atribuir responsável, delegar
- Status de demandas, pendências, backlog
- Campos customizados de oportunidade
- Calendários, agendamentos, appointments, reuniões
- Conversas, mensagens, SMS, email, WhatsApp
- Pagamentos, invoices, cobranças, assinaturas
- Associações entre contatos, empresas e oportunidades
- Qualquer operação no GoHighLevel relacionada ao pipeline

## Autenticação

**App Misto (Company + Sub-Account)** — Client ID: `698a1a22a45fcb7b972e508b-mlktrma3`

Token Company (agência) fica em:
- **Mac local:** `~/.bobgrow/ghl_tokens.json` (sincronizado automaticamente do servidor a cada 6h)
- **Servidor Hetzner:** `/root/.openclaw/workspace/.bobgrow_mixed_tokens.json`

Detecte o ambiente automaticamente: se existir `~/.bobgrow/ghl_tokens.json`, use-o; caso contrário, use o path do servidor via SSH.

### ⚠️ REGRAS CRÍTICAS DE AUTENTICAÇÃO

1. **SEMPRE renovar o token ANTES de qualquer chamada API** — tokens expiram em 24h
2. **Existem 2 tipos de token — NUNCA confunda:**

| Token | Quando usar | Como obter |
|-------|------------|-----------|
| **Company** | Listar locations, snapshots, SaaS config, companies | `refreshMixedToken()` |
| **Location** | TUDO RELACIONADO A UMA SUB-ACCOUNT: contatos, oportunidades, calendários, conversas, pagamentos, blogs, etc. | `getLocationToken(tokenData, locationId)` |

3. **Se receber erro 401 (Unauthorized):**
   - Provavelmente o token expirou → rode `refreshMixedToken()` e tente novamente
   - Se ainda falhar → pode ser scope incorreto ou token Company sendo usado onde precisa Location
4. **Se receber erro 429 (Rate Limit):** espere 10 segundos e tente novamente (máx 3 retries)
5. **NUNCA use Company token para operações de Sub-Account** — vai retornar 401

### Fluxo Correto de Autenticação

**Detectar ambiente automaticamente:**
- Se `~/.bobgrow/ghl_tokens.json` existir → ambiente local (Mac), ler token direto do arquivo
- Caso contrário → ambiente servidor, usar `require('/root/.openclaw/workspace/refresh_mixed_token.js')`

```javascript
// === AMBIENTE LOCAL (Mac) — token sincronizado automaticamente ===
const fs = require('fs');
const os = require('os');
const localTokenPath = require('path').join(os.homedir(), '.bobgrow', 'ghl_tokens.json');

let companyTokenData;
if (fs.existsSync(localTokenPath)) {
  // Mac local: token é sincronizado do servidor a cada 6h via launchd
  companyTokenData = JSON.parse(fs.readFileSync(localTokenPath, 'utf8'));
} else {
  // Servidor: usar refresh_mixed_token.js
  const { refreshMixedToken } = require('/root/.openclaw/workspace/refresh_mixed_token.js');
  companyTokenData = await refreshMixedToken();
}

// PASSO 2: Para operações em Sub-Account, obter Location token
const LOCATION_ID = 'UfUNZ4pYUlUcMvu7sAju'; // BobGrow QG
// No Mac local, obter location token via API diretamente:
const locResponse = await fetch('https://services.leadconnectorhq.com/oauth/locationToken', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + companyTokenData.access_token,
    'Version': '2021-07-28',
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: new URLSearchParams({
    companyId: companyTokenData.companyId,
    locationId: LOCATION_ID
  }).toString()
});
const locationData = await locResponse.json();
const locationToken = locationData.access_token;

// PASSO 3: Usar locationToken nas chamadas API
const response = await fetch('https://services.leadconnectorhq.com/contacts/', {
  headers: {
    'Authorization': 'Bearer ' + locationToken,
    'Version': '2021-07-28',
    'Content-Type': 'application/json'
  }
});

// PASSO 4: Tratar erros
if (response.status === 401) {
  // Token expirou — forçar re-sync do servidor e tentar novamente
  // No Mac: executar `scp root@178.156.248.165:/root/.openclaw/workspace/.bobgrow_mixed_tokens.json ~/.bobgrow/ghl_tokens.json`
  // No servidor: const newTokenData = await refreshMixedToken();
}
if (response.status === 429) {
  // Rate limit — esperar e retry
  await new Promise(r => setTimeout(r, 10000));
  // ... retry
}
```

### Script de Refresh via CLI

```bash
# Renovar token e obter location token do QG
node /root/.openclaw/workspace/refresh_mixed_token.js
```

### Diagnóstico de Problemas de Token

| Erro | Causa provável | Solução |
|------|---------------|---------|
| 401 Unauthorized | Token expirado | `refreshMixedToken()` e retry |
| 401 "not allowed to access this scope" | Usando Company token em endpoint de Sub-Account | Usar `getLocationToken()` |
| 401 "No Authorization header" | Header faltando | Verificar `Authorization: Bearer {token}` |
| 403 Forbidden | App não tem o scope necessário | Verificar scopes do app, pode precisar reautorizar |
| 429 Too Many Requests | Rate limit excedido | Esperar 10s e retry (máx 3x) |
| "Invalid client credentials" | client_id ou client_secret incorreto | Verificar no arquivo de tokens |
| "refresh_token expired" | Refresh token expirou (>30 dias sem uso) | Precisa reautorizar OAuth do zero |

### Para reautorizar OAuth (último recurso):

```bash
# Gerar novo link OAuth com 148 scopes
curl -s http://localhost:3500/oauth/link/bobgrow | python3 -c "import json,sys; print(json.load(sys.stdin)['url'])"
```
Clicar no link → selecionar location → autorizar. Tokens novos são salvos automaticamente.

### Location IDs das Sub-Accounts

| Sub-Account | Location ID |
|-------------|-------------|
| BobGrow QG (Mission Control) | `UfUNZ4pYUlUcMvu7sAju` |
| Instituto Max Tovar (IMXT) | `z01g1Q3GzRTrGOw90oPf` |
| Unilumini | `cGlJmSzmTvPd6VCpirN2` |
| **Porque Paraguai** | `Cl4Ad10mSOLFgHYl8zyn` |
| Porque Paraguai (Pipeline) | Pipeline ID: `VhLYv0Wj2ZT3H2gjmnaC` |

Headers padrão para todas as requisições:
```
Authorization: Bearer {access_token}
Version: 2021-07-28
Accept: application/json
Content-Type: application/json
```

Base URL: `https://services.leadconnectorhq.com`

**Rate Limits:** 100 requests / 10 segundos por location. Headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

---

## Pipeline: Porque Paraguai — Assessoria Paraguai

**Pipeline ID:** `VhLYv0Wj2ZT3H2gjmnaC`
**Location ID:** `Cl4Ad10mSOLFgHYl8zyn`

| Coluna | Stage ID |
|--------|----------|
| LEAD | `f4439596-8d1a-4c15-84b8-341b335d0863` |
| QUALIFICAÇÃO | `22fae7dc-926c-4452-bad3-a15884f10ab6` |
| CONTRATADO | `1a2b179b-bfa4-4de4-956a-042a58c467e4` |
| EM ANDAMENTO | `bb0eee17-7fa4-4976-b680-913fe6661b8f` |
| DOCS PRONTOS | `b7c2a08f-e77b-49ab-9969-d80ef6710a23` |
| FINALIZADO | `c2259c85-42e2-4483-ba8e-f32e34be8185` |

---

## Pipeline: IA Mission Control

**Pipeline ID:** `3QNjqYLjoEQqs7npaoGT`
**Location ID:** `UfUNZ4pYUlUcMvu7sAju`

| Coluna | Stage ID | Descrição |
|--------|----------|-----------|
| INBOX | `9f130afd-6da5-4e86-849b-88ee2938ec5f` | Novas demandas entram aqui |
| PLANNING | `82513299-a1c6-415b-891f-fe5be71c15d2` | Em planejamento/análise |
| IN PROGRESS | `30863dbd-a7eb-4023-9001-d16c6ef091cf` | Em execução |
| REVIEW | `b3f407e8-9725-4d5c-ae60-e0b1e5d2bed6` | Aguardando revisão/aprovação |
| DONE | `4a9921f1-be9b-4d36-bd40-9b18247332b3` | Concluído |
| BLOCKED | `751cf6da-6e5a-4259-89de-0b82e455513a` | Bloqueado/impedido |

---

## Equipe

> ⚠️ **Dados de equipe removidos desta versão pública.**
>
> Para obter o mapeamento de usuários (nome → ID), use `ghl_list_users` com o `locationId` do seu QG:
>
> ```json
> { "locationId": "SEU_LOCATION_ID" }
> ```
>
> Ou, se estiver rodando no Hetzner, leia de `~/.openclaw/workspace/users_map.json`.

---

## Campos Customizados

| Campo | Tipo | ID | Opções/Formato | Field Key |
|-------|------|----|----------------|-----------|
| Prioridade | SINGLE_OPTIONS | `b8pqpWHXnnSiRRXT1Ww8` | Urgente, Alta, Media, Baixa | opportunity.prioridade |
| Tipo Demanda | SINGLE_OPTIONS | `bKRRRpD2I6a6xMBno5WM` | Campanha MKT, Automacao, Blog, Social Media, Email Marketing, Landing Page, Integracao, Outro | opportunity.tipo_demanda |
| Status Prazo | SINGLE_OPTIONS | `zwLCUShcJSeJBep7xJDz` | No Prazo, Atencao, Atrasado, Concluido | opportunity.status_prazo |
| Deadline Cliente | DATE | `9oOgjxf1rrSoaDt2PoWp` | ISO 8601 | opportunity.deadline_cliente |
| Deadline Interno | DATE | `wdjJE4CrS57YZDulQkmi` | ISO 8601 | opportunity.deadline_interno |
| Sub-Account Cliente | TEXT | `ihiekywXhrohvFNj53DL` | Nome da sub-conta | opportunity.subaccount_cliente |
| Output Link | TEXT | `noGREOv8EM7XIuU6DxHa` | URL do resultado | opportunity.output_link |
| IA Instruction | LARGE_TEXT | `o5PhcfOXnBDoy3Sen6bP` | Brief completo para o agente executar | opportunity.ia_instruction |
| Task Status | TEXT | `zRyYL4ubjSFrxjt2mfMk` | Status livre (uso humano) | opportunity.task_status |


### Campos de Contexto IA (arquitetura de demandas)

O contexto de cada demanda é isolado no card (oportunidade), não no contato:
- **Proprietário** (nativo) = agente responsável pela execução (ex: Wanda, Loki)
- **Seguidores** (nativo) = Bob deve estar como seguidor para monitorar
- **IA Instruction** (id: `o5PhcfOXnBDoy3Sen6bP`) = briefing completo do que deve ser feito
- **Task Status** (id: `zRyYL4ubjSFrxjt2mfMk`) = ciclo IA: `ia:pendente` → `ia:em_execucao` → `ia:concluido`
- **Resultado** = o agente adiciona uma nota no card via `POST /opportunities/{id}/notes`

**NOTA:** A API GHL não suporta criar campos de oportunidade programaticamente. Os campos `IA Status` e `IA Resultado` foram criados como campos de contato (inúteis para oportunidades). Use `Task Status` como indicador de estado do agente.

**Formato correto para atualizar campos customizados de oportunidade:**
```javascript
PUT /opportunities/{id}
body: { customFields: [{ id: 'zRyYL4ubjSFrxjt2mfMk', field_value: 'ia:pendente' }] }
// Use 'id' (não 'key') e 'field_value' (não 'fieldValue')
```

---

## MÓDULO 1: OPORTUNIDADES (Cards do Pipeline)

Os cards do Mission Control SÃO oportunidades. Este é o módulo central.

### Operações de Oportunidades

#### 1.1 Criar Demanda (via script)

```bash
node /root/.openclaw/workspace/skills/qg-bobgrow/scripts/create_demand.js \
  "Nome do Cliente" \
  "email@cliente.com" \
  "Título da Demanda" \
  "Nome do Responsável" \
  "Nota detalhada sobre a demanda" \
  "2026-03-15T12:00:00" \
  '{"Prioridade":"Alta", "Tipo Demanda":"Automacao"}'
```

O script automaticamente:
- Renova o token OAuth
- Busca o contato pelo email
- Cria a oportunidade na coluna INBOX
- Preenche campos customizados
- Cria nota atrelada ao contato
- Cria task com prazo fatal

#### 1.2 Criar Demanda (via API direta)

```
POST /opportunities/
Body: {
  "pipelineId": "3QNjqYLjoEQqs7npaoGT",
  "pipelineStageId": "{stage_id}",
  "locationId": "UfUNZ4pYUlUcMvu7sAju",
  "name": "Título da demanda",
  "contactId": "{contact_id}",
  "assignedTo": "{user_id}",
  "status": "open",
  "customFields": [
    { "id": "{field_id}", "value": "{valor}" }
  ]
}
```

#### 1.3 Consultar Pipeline (Kanban)

```
GET /opportunities/search?location_id=UfUNZ4pYUlUcMvu7sAju&pipeline_id=3QNjqYLjoEQqs7npaoGT
```

Filtros adicionais: `&pipeline_stage_id={stageId}`, `&status=open`, `&assigned_to={userId}`, `&q={busca}`, `&getNotes=true`, `&getTasks=true`

Paginação: `&limit=100&startAfter={cursor}`

#### 1.4 Mover Card entre Colunas

```
PUT /opportunities/{opportunityId}
Body: { "pipelineStageId": "{novo_stage_id}" }
```

#### 1.5 Atualizar Campos Customizados

```
PUT /opportunities/{opportunityId}
Body: {
  "customFields": [
    { "id": "{field_id}", "value": "{valor}" }
  ]
}
```

#### 1.6 Atribuir Responsável

```
PUT /opportunities/{opportunityId}
Body: { "assignedTo": "{userId}" }
```

#### 1.7 Upsert (Criar ou Atualizar)

```
POST /opportunities/upsert
```
Cria ou atualiza baseado em `pipelineId` + `contactId`. Retorna `{ "new": true/false }`.

#### 1.8 Atualização em Massa de Status

```
PUT /opportunities/status
Body: { "ids": ["opp1", "opp2"], "status": "won", "locationId": "UfUNZ4pYUlUcMvu7sAju" }
```

#### 1.9 Notas

```
GET  /opportunities/{id}/notes          — Listar notas
POST /opportunities/{id}/notes          — Adicionar nota { "body": "texto", "userId": "id" }
PUT  /opportunities/{id}/notes/{noteId} — Atualizar nota
DELETE /opportunities/{id}/notes/{noteId} — Deletar nota
```

#### 1.10 Followers

```
POST   /opportunities/{id}/followers — { "followers": ["user_id_1", "user_id_2"] }
DELETE /opportunities/{id}/followers — Remover seguidores
```

#### 1.11 Statuses de Oportunidade

| Status | Descrição |
|--------|-----------|
| `open` | Ativo, em andamento |
| `won` | Concluído com sucesso |
| `lost` | Perdido |
| `abandoned` | Abandonado |

**Status é independente do stage** — um card pode estar em qualquer stage com qualquer status.

---

## MÓDULO 2: TASKS

Tasks são SEMPRE vinculadas a um contato. Não existe task "solta".

### Operações de Tasks

```
GET    /contacts/{contactId}/tasks           — Listar tasks do contato
GET    /contacts/{contactId}/tasks/{taskId}  — Obter task
POST   /contacts/{contactId}/tasks           — Criar task
PUT    /contacts/{contactId}/tasks/{taskId}  — Atualizar task
DELETE /contacts/{contactId}/tasks/{taskId}  — Deletar task
```

### Campos da Task

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `title` | string | Sim | Título da task |
| `body` | string | Não | Descrição/detalhes |
| `dueDate` | ISO 8601 | Sim | Data de vencimento |
| `completed` | boolean | Não | Status (default: false) |
| `assignedTo` | string | Não | User ID do responsável |

### Relação Task-Oportunidade

NÃO existe endpoint `POST /opportunities/{id}/tasks`. A relação é indireta:
1. `GET /opportunities/{oppId}` → extrair `contactId`
2. `POST /contacts/{contactId}/tasks` → criar task

### Limitações de Tasks
- Sem bulk operations — iteração individual
- Sem busca/filtro server-side — filtrar client-side
- Sem tasks recorrentes
- Status binário: `completed` / `incompleted`
- Sem subtasks

---

## MÓDULO 3: CALENDÁRIOS

### Operações de Calendários

```
GET    /calendars/                          — Listar calendários
GET    /calendars/{calendarId}              — Obter calendário
POST   /calendars/                          — Criar calendário
PUT    /calendars/{calendarId}              — Atualizar calendário
DELETE /calendars/{calendarId}              — Deletar calendário
GET    /calendars/{calendarId}/free-slots   — Slots disponíveis
```

### Tipos de Calendário

| Tipo | Descrição |
|------|-----------|
| `personal` | Um único usuário |
| `round_robin` | Distribui entre membros por prioridade/disponibilidade |
| `collective` | Todos os membros precisam estar disponíveis |
| `class_booking` | Múltiplos participantes por slot |
| `service_calendar` | Baseado em serviços com duração e preço |
| `event` | Eventos únicos ou recorrentes com data fixa |

### Appointments

```
GET    /calendars/events                              — Listar appointments
GET    /calendars/events/appointments/{eventId}       — Obter appointment
POST   /calendars/events/appointments                 — Criar appointment
PUT    /calendars/events/appointments/{eventId}       — Atualizar appointment
DELETE /calendars/events/appointments/{eventId}       — Deletar appointment
POST   /calendars/events/block-slots                  — Bloquear horário
```

### Status de Appointment

| Status | Descrição |
|--------|-----------|
| `new` | Recém-criado |
| `confirmed` | Confirmado |
| `showed` | Compareceu |
| `noshow` | Não compareceu |
| `cancelled` | Cancelado |
| `invalid` | Inválido |

### Free Slots

```
GET /calendars/{id}/free-slots?startDate={epoch_ms}&endDate={epoch_ms}&timezone={IANA}
```

---

## MÓDULO 4: CONVERSAS

Módulo central de comunicação. Toda interação com contatos passa por aqui.

### Operações de Conversas

```
GET    /conversations/search                    — Buscar conversas (filtros: all, read, unread, starred, recents)
GET    /conversations/{conversationId}          — Obter conversa
POST   /conversations/                          — Criar conversa
PUT    /conversations/{conversationId}          — Atualizar (starred, read, assignedTo)
DELETE /conversations/{conversationId}          — Deletar conversa
```

### Operações de Mensagens

```
GET    /conversations/{conversationId}/messages — Listar mensagens
GET    /conversations/messages/{messageId}      — Obter mensagem
POST   /conversations/messages                  — Enviar mensagem
POST   /conversations/messages/upload           — Upload de anexo
PUT    /conversations/messages/{messageId}/status — Atualizar status entrega
DELETE /conversations/messages/{messageId}/schedule — Cancelar agendada
```

### Canais de Mensagem

| Canal | Valor API | Notas |
|-------|-----------|-------|
| SMS | `SMS` | Padrão |
| Email | `Email` | Suporta HTML, subject, CC/BCC |
| WhatsApp | `WhatsApp` | Templates obrigatórios para primeiro contato |
| Facebook | `FB` | Messenger |
| Instagram | `IG` | DM |
| Google Business | `GMB` | Google Business Messages |
| Live Chat | `Live_Chat` | Widget GHL |
| Custom | `Custom` | Requer `conversationProviderId` |
| Chamada | `Call` | Registros de chamadas |

### Enviar Mensagem

```json
POST /conversations/messages
{
  "type": "SMS",
  "contactId": "{contact_id}",
  "message": "Texto da mensagem"
}
```

Para Email:
```json
{
  "type": "Email",
  "contactId": "{contact_id}",
  "subject": "Assunto",
  "html": "<p>Corpo HTML</p>",
  "emailFrom": "remetente@email.com"
}
```

Para WhatsApp (primeiro contato — template obrigatório):
```json
{
  "type": "WhatsApp",
  "contactId": "{contact_id}",
  "templateId": "{template_id}"
}
```

### Status de Entrega

`pending` → `sent` → `delivered` → `read` (ou `failed` / `undelivered`)

### Custom Channels

```
POST   /conversations/providers              — Criar canal customizado
PUT    /conversations/providers/{providerId} — Atualizar
DELETE /conversations/providers/{providerId} — Deletar
GET    /conversations/providers              — Listar canais
```

---

## MÓDULO 5: ASSOCIAÇÕES

### Tipos de Relação

| Relação | Como funciona |
|---------|---------------|
| Contato → Oportunidade | Via `contactId` na oportunidade (obrigatório) |
| Contato → Empresa | Via `companyName`/`companyId` no contato |
| Oportunidade → Múltiplos Contatos | Via Associations API |
| Empresa → Oportunidade | Via contatos compartilhados |

### Operações

```
GET    /associations/                  — Listar associações
POST   /associations/                  — Criar associação
DELETE /associations/{associationId}   — Deletar associação
```

Objeto:
```json
{
  "locationId": "UfUNZ4pYUlUcMvu7sAju",
  "sourceType": "Contact",
  "sourceId": "{contact_id}",
  "targetType": "Opportunity",
  "targetId": "{opportunity_id}",
  "relationType": "primary"
}
```

**sourceType/targetType:** `Contact`, `Opportunity`, `Company`

### Companies API

```
GET    /companies/              — Listar empresas
GET    /companies/{companyId}   — Obter empresa
POST   /companies/              — Criar empresa
PUT    /companies/{companyId}   — Atualizar
DELETE /companies/{companyId}   — Deletar
```

---

## MÓDULO 6: PAGAMENTOS

### Invoices

```
POST   /invoices/                          — Criar invoice
GET    /invoices/{invoiceId}               — Obter invoice
PUT    /invoices/{invoiceId}               — Atualizar
DELETE /invoices/{invoiceId}               — Deletar
GET    /invoices/                          — Listar invoices
POST   /invoices/{invoiceId}/send          — Enviar para cliente
POST   /invoices/{invoiceId}/void          — Anular
POST   /invoices/{invoiceId}/record-payment — Registrar pagamento manual
```

**Status:** `draft` → `sent` → `viewed` → `partially_paid` → `paid` (ou `void`, `overdue`)

### Products & Prices

```
POST   /products/                           — Criar produto
GET    /products/{productId}                — Obter
PUT    /products/{productId}                — Atualizar
DELETE /products/{productId}                — Deletar
GET    /products/                           — Listar
POST   /products/{productId}/price          — Criar preço
GET    /products/{productId}/price/{priceId} — Obter preço
PUT    /products/{productId}/price/{priceId} — Atualizar preço
DELETE /products/{productId}/price/{priceId} — Deletar preço
```

**Tipos de Produto:** `PHYSICAL`, `DIGITAL`, `SERVICE`
**Tipos de Preço:** `one_time`, `recurring` (intervalos: `day`, `week`, `month`, `year`)
**Valores monetários em centavos** (ex: R$99,00 = 9900)

### Subscriptions

```
GET    /payments/subscriptions          — Listar
GET    /payments/subscriptions/{id}     — Obter
POST   /payments/subscriptions/         — Criar
PUT    /payments/subscriptions/{id}     — Atualizar
DELETE /payments/subscriptions/{id}     — Cancelar
```

**Status:** `active`, `past_due`, `canceled`, `trialing`, `paused`, `unpaid`

### Orders & Transactions

```
GET /payments/orders                — Listar orders
GET /payments/orders/{orderId}      — Obter order
GET /payments/transactions          — Listar transações
GET /payments/transactions/{id}     — Obter transação
```

### Coupons

```
POST   /payments/coupons        — Criar
GET    /payments/coupons/{id}   — Obter
PUT    /payments/coupons/{id}   — Atualizar
DELETE /payments/coupons/{id}   — Deletar
GET    /payments/coupons        — Listar
```

---

## WEBHOOKS — Todos os Módulos

| Módulo | Eventos |
|--------|---------|
| Oportunidades | `OpportunityCreate`, `OpportunityStatusUpdate`, `OpportunityStageUpdate`, `OpportunityDelete`, `OpportunityAssignedToUpdate`, `OpportunityMonetaryValueUpdate` |
| Notas | `NoteCreate`, `NoteUpdate`, `NoteDelete` |
| Tasks | `TaskCreate`, `TaskComplete`, `TaskDelete` |
| Calendários | `AppointmentCreate`, `AppointmentUpdate`, `AppointmentDelete`, `AppointmentStatusUpdate` |
| Conversas | `InboundMessage`, `OutboundMessage`, `ConversationUnreadUpdate`, `ConversationProviderInbound`, `NoteAdded` |
| Pagamentos | `PaymentReceived`, `InvoiceCreated`, `InvoiceSent`, `InvoicePaid`, `InvoiceVoided`, `OrderCreated`, `OrderCompleted`, `SubscriptionCreated`, `SubscriptionCancelled`, `SubscriptionPaymentFailed`, `RefundIssued` |

---

## SCOPES OAuth NECESSÁRIOS

| Scope | Módulo |
|-------|--------|
| `opportunities.readonly/write` | Oportunidades/Pipeline |
| `contacts.readonly/write` | Contatos |
| `contacts.tasks.readonly/write` | Tasks |
| `calendars.readonly/write` | Calendários |
| `calendars/events.readonly/write` | Appointments |
| `conversations.readonly/write` | Conversas |
| `conversations/message.readonly/write` | Mensagens |
| `payments.readonly/write` | Pagamentos |
| `invoices.readonly/write` | Invoices |
| `products.readonly/write` | Produtos |
| `associations.readonly/write` | Associações |
| `locations/customFields.readonly/write` | Campos customizados |
| `blogs/post.write` | Blog (criar post) |
| `blogs/post-update.write` | Blog (atualizar post) |
| `blogs/author.readonly` | Blog (autores) |
| `blogs/category.readonly` | Blog (categorias) |
| `blogs/check-slug.readonly` | Blog (verificar slug) |

---

## VISÃO INTEGRADA

```
┌─────────────────────────────────────────────────┐
│              MISSION CONTROL (Pipeline)          │
│  INBOX → PLANNING → IN PROGRESS → REVIEW → DONE │
├─────────────────────────────────────────────────┤
│  Card (Oportunidade)                             │
│  ├── contactId → CONTATO                         │
│  │   ├── Tasks do contato                        │
│  │   ├── Conversas (SMS/Email/WhatsApp/etc.)     │
│  │   ├── Appointments do contato                 │
│  │   ├── Invoices do contato                     │
│  │   ├── Orders/Subscriptions                    │
│  │   └── companyId → EMPRESA                     │
│  ├── assignedTo → AGENTE RESPONSÁVEL             │
│  ├── customFields → Prioridade, Tipo, Deadlines  │
│  ├── notes → Histórico de ações                  │
│  ├── followers → Agentes que acompanham          │
│  └── status → open/won/lost/abandoned            │
│                                                   │
│  ASSOCIATIONS (grafo de relações)                │
│  ├── Contact ↔ Opportunity (1:N)                 │
│  ├── Contact ↔ Company (N:N)                     │
│  └── Opportunity ↔ Multiple Contacts             │
│                                                   │
│  WEBHOOKS (automação reativa)                    │
│  ├── Stage change → notificar agente             │
│  ├── Task complete → atualizar status            │
│  ├── Payment received → mover card               │
│  ├── Appointment showed → atualizar pipeline     │
│  └── Inbound message → processar e responder     │
└─────────────────────────────────────────────────┘
```

## Fluxos Operacionais

**1. Demanda → Entrega:**
INBOX → PLANNING → IN PROGRESS (task assigned) → TaskComplete → REVIEW → Aprovado → DONE (won)

**2. Demanda → Pagamento:**
INBOX → PLANNING (orçamento) → Criar invoice → Enviar → PaymentReceived → IN PROGRESS

**3. Demanda → Reunião:**
PLANNING → Criar appointment → AppointmentStatusUpdate (showed) → IN PROGRESS

**4. Demanda → Comunicação:**
Card no pipeline → identificar contato → enviar mensagem (SMS/Email/WhatsApp) → InboundMessage webhook → atualizar card

**5. Recorrente:**
Subscription ativa → SubscriptionPaymentFailed → Card no BLOCKED → Resolver → Retorna ao fluxo

## Boas Práticas

### Autenticação (CRÍTICO)
- **SEMPRE renovar token** antes de cada operação API (tokens expiram em 24h)
- **SEMPRE usar Location token** para operações de Sub-Account (não Company token)
- **Se 401:** renovar token e tentar novamente antes de reportar erro
- **Se 429:** esperar 10s e retry (máx 3x)

### Operações
- **Sempre definir Prioridade** ao criar demanda
- **Sempre definir Deadline** (interno ou cliente)
- **Notas detalhadas** — toda demanda deve ter contexto suficiente para execução autônoma
- **Status Prazo** deve ser atualizado conforme o card avança
- **IA Instruction** deve conter instruções claras quando a demanda envolve agentes de IA

### Comunicação
- **WhatsApp:** templates obrigatórios para primeiro contato (não enviar mensagem livre)
- **Email:** sempre incluir `subject` e `html` (não apenas `message`)
- **SMS:** verificar se o número está em formato E.164

### Pagamentos
- **Valores monetários em centavos** (ex: R$99,00 = 9900)
- **Moeda:** sempre especificar `currency` (ex: "BRL", "USD")

### Paginação
- **Opportunities:** cursor-based (`startAfter={cursor}`, `limit=100`)
- **Payments/Orders:** offset-based (`page=1`, `limit=50`)
- **Contacts:** offset-based (`startAfter=N`, `limit=100`)

### Rate Limits
- **Burst:** 100 requests / 10 segundos por location
- **Diário:** 200.000 requests / dia por app
- **Monitorar:** verificar header `X-RateLimit-Remaining` antes de operações em massa

---

## MÓDULO 7 — BLOG (GHL Blog API)

**Base URL:** `https://services.leadconnectorhq.com`
**Scopes disponíveis:** `blogs/post.write`, `blogs/post-update.write`, `blogs/author.readonly`, `blogs/category.readonly`, `blogs/check-slug.readonly`, `blogs/list.readonly`, `blogs/posts.readonly`
**Blog BobGrow QG:** `BoBGrow_News` — ID: `0XltytxwEVZ8krks02Lc` (location: `UfUNZ4pYUlUcMvu7sAju`)

### Endpoints

#### Criar post no blog
```
POST /blogs/posts
Authorization: Bearer {locationToken}
Content-Type: application/json
Version: 2021-07-28

Body: {
  "title": "Título do post",
  "blogId": "0XltytxwEVZ8krks02Lc",  // BoBGrow_News (BobGrow QG)
  "locationId": "{locationId}",
  "authorId": "{authorId}",     // obter via GET /blogs/authors
  "categoryIds": ["{catId}"],   // obter via GET /blogs/categories
  "description": "Meta description",
  "rawHTML": "<p>Conteúdo HTML do post</p>",
  "imageUrl": "https://...",    // imagem de capa
  "slug": "url-amigavel-do-post",
  "status": "DRAFT" | "PUBLISHED",
  "publishedAt": "2026-03-03T10:00:00Z"
}
```

#### Atualizar post existente
```
PUT /blogs/posts/{postId}
Authorization: Bearer {locationToken}
Version: 2021-07-28

Body (OBRIGATÓRIO incluir blogId e locationId mesmo no PUT):
{
  "blogId": "0XltytxwEVZ8krks02Lc",
  "locationId": "UfUNZ4pYUlUcMvu7sAju",
  "title": "...",
  "status": "DRAFT" | "PUBLISHED",
  "description": "...",
  "imageUrl": "...",
  "tags": ["tag1", "tag2"]
}
```

> ⚠️ **LIMITAÇÃO DESCOBERTA (03/03/2026)**: o campo `rawHTML` é aceito sem erro mas não persiste conteúdo.
> O conteúdo HTML do blog deve ser editado via interface GHL (page builder).
> A API gerencia apenas **metadados** (título, status, tags, description, imageUrl).
> Campos rejeitados com 422: `htmlContent`, `content`, `authorId`, `categoryIds`, `slug`.

#### Listar autores (para obter authorId)
```
GET /blogs/authors?locationId={locationId}
Authorization: Bearer {locationToken}
Version: 2021-07-28
```

#### Listar categorias (para obter categoryIds)
```
GET /blogs/categories?locationId={locationId}
Authorization: Bearer {locationToken}
Version: 2021-07-28
```

#### Verificar se slug já existe
```
GET /blogs/check-url-slug-exists?urlSlug={slug}&locationId={locationId}
Authorization: Bearer {locationToken}
Version: 2021-07-28
```

### Fluxo de publicação de post (Vision)

1. **Renovar token** via script de renovação
2. **Buscar autores**: `GET /blogs/authors` → pegar `authorId` do Vision ou BobGrow
3. **Buscar categorias**: `GET /blogs/categories` → pegar `categoryIds` relevantes
4. **Verificar slug**: `GET /blogs/check-url-slug-exists` → garantir URL única
5. **Criar post**: `POST /blogs/posts` com `status: "DRAFT"` para revisão
6. **Publicar**: `PUT /blogs/posts/{postId}` com `status: "PUBLISHED"` após aprovação

### Boas práticas de blog

- **Sempre criar como DRAFT primeiro** — aguardar revisão antes de publicar
- **rawHTML**: campo aceito pela API mas **não persiste** via PUT — conteúdo HTML deve ser inserido via GHL Blog Editor (UI)
- **slug**: lowercase, hífens, sem acentos, max 80 chars
- **imageUrl**: obrigatório para SEO e aparência — usar Canva ou Veo3 para criar imagem de capa
- **publishedAt**: agendar com data futura para publicação programada
- **OAuth reautorizado** em 03/03/2026 — todos os escopos de blog ativos, incluindo `blogs/list.readonly` e `blogs/posts.readonly`


---

## MÓDULO 8 — VOICE AI

Gerenciar agentes de voz programaticamente. Permite criar, configurar e monitorar agentes de atendimento por voz.

**Scopes:** `voice-ai-agents.readonly`, `voice-ai-agents.write`, `voice-ai-agent-goals.readonly`, `voice-ai-agent-goals.write`, `voice-ai-dashboard.readonly`

### Agentes de Voz

```
GET    /voice-ai/agents                    — Listar agentes de voz
POST   /voice-ai/agents                    — Criar agente de voz
GET    /voice-ai/agents/{agentId}          — Obter agente
PATCH  /voice-ai/agents/{agentId}          — Atualizar agente
DELETE /voice-ai/agents/{agentId}          — Deletar agente
```

### Ações do Agente

```
GET    /voice-ai/agents/{agentId}/actions         — Listar ações
POST   /voice-ai/agents/{agentId}/actions         — Criar ação
PUT    /voice-ai/agents/{agentId}/actions/{id}     — Atualizar ação
DELETE /voice-ai/agents/{agentId}/actions/{id}     — Deletar ação
```

### Goals (Objetivos)

```
GET    /voice-ai/agents/{agentId}/goals           — Listar goals
POST   /voice-ai/agents/{agentId}/goals           — Criar goal
PUT    /voice-ai/agents/{agentId}/goals/{id}       — Atualizar goal
DELETE /voice-ai/agents/{agentId}/goals/{id}       — Deletar goal
```

### Call Logs

```
GET /voice-ai/call-logs?locationId={id}&startDate={iso}&endDate={iso}&limit=50
```

### Campos do Agente de Voz

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `name` | string | Nome do agente |
| `locationId` | string | Location ID |
| `voice` | string | Voz selecionada |
| `prompt` | string | System prompt do agente |
| `firstMessage` | string | Mensagem inicial da chamada |
| `model` | string | Modelo IA (ex: gpt-4, claude) |
| `temperature` | number | 0-1, criatividade |
| `maxDuration` | number | Duração máxima em segundos |
| `transferNumber` | string | Número para transferência |

---

## MÓDULO 9 — CONVERSATION AI

Controle programático sobre bots de conversa do GHL (IA nativa).

**Scopes:** `conversation-ai.readonly`, `conversation-ai.write`

### Agentes de Conversa

```
GET    /conversation-ai/agents                    — Listar agentes
POST   /conversation-ai/agents                    — Criar agente
GET    /conversation-ai/agents/{agentId}           — Obter agente
PUT    /conversation-ai/agents/{agentId}           — Atualizar agente
DELETE /conversation-ai/agents/{agentId}           — Deletar agente
```

### Ações do Agente

```
GET    /conversation-ai/agents/{agentId}/actions         — Listar ações
POST   /conversation-ai/agents/{agentId}/actions         — Criar ação
PUT    /conversation-ai/agents/{agentId}/actions/{id}     — Atualizar
DELETE /conversation-ai/agents/{agentId}/actions/{id}     — Deletar
```

### Follow-up Settings

```
POST /conversation-ai/agents/{agentId}/followup-settings
Body: {
  "enabled": true,
  "followUpDelay": 3600,
  "followUpMessage": "Oi, tudo bem? Ainda tem interesse?",
  "maxFollowUps": 3
}
```

### Gerações (respostas geradas)

```
GET /conversation-ai/generations/{generationId}
```

### Campos do Agente de Conversa

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `name` | string | Nome do agente |
| `locationId` | string | Location |
| `prompt` | string | System prompt |
| `model` | string | Modelo IA |
| `channels` | array | Canais ativos (SMS, WhatsApp, etc) |
| `isActive` | boolean | Ativado/desativado |
| `tone` | string | Tom de conversa |
| `persona` | string | Persona do agente |

---

## MÓDULO 10 — CUSTOM OBJECTS

Estruturas de dados completamente customizáveis além de Contact/Opportunity/Company.

**Scopes:** `objects/schema.readonly`, `objects/schema.write`, `objects/record.readonly`, `objects/record.write`

### Schemas (definição da estrutura)

```
GET    /objects/{objectKey}/schema              — Obter schema
POST   /objects/{objectKey}/schema              — Criar schema
PUT    /objects/{objectKey}/schema              — Atualizar schema
```

### Records (registros)

```
GET    /objects/{objectKey}/records/{recordId}   — Obter registro
POST   /objects/{objectKey}/records              — Criar registro
PUT    /objects/{objectKey}/records/{recordId}   — Atualizar registro
DELETE /objects/{objectKey}/records/{recordId}   — Deletar registro
POST   /objects/{objectKey}/records/search       — Buscar registros
```

### Exemplo de Schema

```json
POST /objects/my_custom_object/schema
{
  "locationId": "UfUNZ4pYUlUcMvu7sAju",
  "labels": { "singular": "Projeto", "plural": "Projetos" },
  "fields": [
    { "key": "project_name", "label": "Nome", "type": "TEXT", "required": true },
    { "key": "budget", "label": "Orçamento", "type": "NUMBER" },
    { "key": "status", "label": "Status", "type": "SINGLE_OPTIONS", "options": ["Ativo", "Pausado", "Concluído"] },
    { "key": "start_date", "label": "Início", "type": "DATE" }
  ]
}
```

### Associações com Custom Objects

```json
POST /associations/
{
  "sourceType": "Custom",
  "sourceKey": "my_custom_object",
  "sourceId": "{record_id}",
  "targetType": "Contact",
  "targetId": "{contact_id}",
  "locationId": "UfUNZ4pYUlUcMvu7sAju"
}
```

---

## MÓDULO 11 — PROPOSALS / DOCUMENTS & CONTRACTS

Automatizar envio de documentos, contratos e propostas.

**Scopes:** `documents_contracts/list.readonly`, `documents_contracts/sendLink.write`, `documents_contracts_template/list.readonly`, `documents_contracts_template/sendLink.write`

### Documentos

```
GET  /documents/                           — Listar documentos
POST /documents/{documentId}/send          — Enviar documento para contato
```

### Templates

```
GET  /documents/templates/                 — Listar templates de documentos
POST /documents/templates/{templateId}/send — Enviar a partir de template
```

### Enviar Documento

```json
POST /documents/{documentId}/send
{
  "contactId": "{contact_id}",
  "locationId": "UfUNZ4pYUlUcMvu7sAju",
  "sendMethod": "email",
  "subject": "Seu contrato - BobGrow"
}
```

---

## MÓDULO 12 — SOCIAL PLANNER

Gerenciar posts em redes sociais programaticamente.

**Scopes:** `socialplanner/post.readonly`, `socialplanner/post.write`, `socialplanner/account.readonly`, `socialplanner/account.write`, `socialplanner/csv.readonly`, `socialplanner/csv.write`, `socialplanner/category.readonly`, `socialplanner/tag.readonly`, `socialplanner/statistics.readonly`

### ⚠️ ATENÇÃO — Formato correto dos endpoints (confirmado em produção 2026-03-22)

O `locationId` vai no **PATH**, não como query param. Formato errado causa 404/401.

### Posts

```
GET    /social-media-posting/{locationId}/posts                — Listar posts agendados
POST   /social-media-posting/{locationId}/posts                — Criar/agendar post
GET    /social-media-posting/{locationId}/posts/{postId}        — Obter post
PUT    /social-media-posting/{locationId}/posts/{postId}        — Atualizar post
DELETE /social-media-posting/{locationId}/posts/{postId}        — Deletar post
```

### Contas Conectadas

```
GET /social-media-posting/{locationId}/accounts   ← locationId no PATH, não como query param!
```

### Estatísticas

```
GET /social-media-posting/{locationId}/statistics?startDate={iso}&endDate={iso}
```

### CSV Bulk Import

```
POST /social-media-posting/{locationId}/csv
```

### Plataformas Suportadas

Google Business, Facebook, Instagram, LinkedIn, Twitter/X, TikTok

### Criar Post

```json
POST /social-media-posting/{locationId}/posts
{
  "accountIds": ["instagram_account_id_aqui"],
  "type": "post",
  "summary": "Texto do post",
  "media": [
    {"url": "https://assets.cdn.filesafe.space/...", "type": "image/jpeg"}
  ],
  "scheduleDate": "2026-03-25T14:00:00Z",
  "status": "scheduled",
  "userId": "YOUR_USER_ID"
}
```

> **Nota:** Campo de mídia é `"media"` (NÃO `"medias"`) com objeto `{url, type}`.
> Campo `"userId"` é obrigatório — usar `YOUR_USER_ID`.
> Para publicar imediatamente: `"status": "published"` (sem `scheduleDate`).
> Para agendar: `"status": "scheduled"` + `"scheduleDate": "2026-03-23T14:00:00.000Z"`.
> Buscar accountId via: `GET /social-media-posting/{locationId}/accounts`

---

## MÓDULO 13 — WORKFLOWS

Listar e gerenciar workflows da location.

**Scope:** `workflows.readonly`

```
GET /workflows?locationId={id}   — Listar todos os workflows
```

### Adicionar contato a workflow

```
POST /contacts/{contactId}/workflow/{workflowId}
Body: { "eventStartTime": "2026-03-25T10:00:00Z" }
```

### Remover contato de workflow

```
DELETE /contacts/{contactId}/workflow/{workflowId}
```

---

## MÓDULO 14 — SUB-ACCOUNTS (LOCATIONS)

Gerenciar sub-contas da agência.

**Scopes:** `locations.readonly`, `locations.write`

```
GET    /locations/search                   — Buscar locations (Company token)
GET    /locations/{locationId}             — Obter detalhes
POST   /locations/                         — Criar sub-conta
PUT    /locations/{locationId}             — Atualizar
DELETE /locations/{locationId}             — Deletar
GET    /locations/{locationId}/customFields — Campos customizados
GET    /locations/{locationId}/customValues — Valores customizados
GET    /locations/{locationId}/tags         — Tags disponíveis
GET    /locations/{locationId}/templates    — Templates
```

---

## MÓDULO 15 — MEDIA STORAGE

Upload e gerenciamento de arquivos na biblioteca de mídia.

**Scopes:** `medias.readonly`, `medias.write`

```
GET    /medias?locationId={id}              — Listar arquivos
POST   /medias/upload-file                  — Upload de arquivo
DELETE /medias/{mediaId}                    — Deletar arquivo
```

### Upload

```
POST /medias/upload-file
Content-Type: multipart/form-data
Fields: file (binary), locationId, name
```

---

## MÓDULO 16 — CONTACTS (Sub-recursos adicionais)

Endpoints de contato que faltavam na skill original.

### Appointments do Contato

```
GET /contacts/{contactId}/appointments   — Listar appointments
```

### Campanhas

```
POST   /contacts/{contactId}/campaigns/{campaignId}   — Adicionar a campanha
DELETE /contacts/{contactId}/campaigns/{campaignId}   — Remover de campanha
```

### Workflow

```
POST   /contacts/{contactId}/workflow/{workflowId}    — Adicionar a workflow
DELETE /contacts/{contactId}/workflow/{workflowId}    — Remover de workflow
```

### Bulk Operations

```
POST /contacts/bulk/business                          — Vincular em massa a empresa
```

---

## BOAS PRÁTICAS ATUALIZADAS (2026)

### Retry com Exponential Backoff

Para erros 5xx ou rate limit (429), implementar retry:

```javascript
async function ghlRequest(url, options, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    const res = await fetch(url, options);
    if (res.ok) return res;
    if (res.status === 429 || res.status >= 500) {
      const delay = Math.pow(2, i) * 500; // 500ms, 1s, 2s
      console.log(`Retry ${i+1}/${maxRetries} in ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
      continue;
    }
    return res; // 4xx errors — don't retry
  }
  throw new Error('Max retries exceeded');
}
```

### Rate Limits Completos

| Tipo | Limite | Nota |
|------|--------|------|
| Burst | 100 requests / 10 segundos | Por location |
| Diário | 200.000 requests / dia | Por recurso |
| Bulk | Varia por endpoint | Consultar headers |

**Headers de rate limit:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1711108800
```

### Cache Recomendado

Cachear por 5-15 minutos:
- Lista de pipelines e stages (muda raramente)
- Lista de campos customizados
- Lista de usuários/equipe
- Lista de calendários
- Configurações de location

Não cachear:
- Oportunidades (mudam frequentemente)
- Conversas/mensagens
- Status de appointments

### Daily Limit de 200k

Monitorar consumo diário. Para operações em massa, usar:
1. Batch de 10-20 registros por vez
2. Delay de 100ms entre batches
3. Verificar `X-RateLimit-Remaining` antes de cada batch

---

## WEBHOOKS ATUALIZADOS — Módulos Novos

| Módulo | Eventos |
|--------|---------|
| Voice AI | `VoiceAICallStarted`, `VoiceAICallEnded`, `VoiceAICallTransferred` |
| Conversation AI | `ConversationAIResponseGenerated`, `ConversationAIHandoff` |
| Custom Objects | `CustomObjectRecordCreated`, `CustomObjectRecordUpdated`, `CustomObjectRecordDeleted` |
| Proposals | `DocumentSent`, `DocumentViewed`, `DocumentSigned` |
| Social Planner | `SocialPostPublished`, `SocialPostFailed` |


---

## MÓDULO 17 — BRAND BOARDS

Gerencia identidade visual (logos, cores, fontes) das locations.

**Scopes:** `brand-boards/design-kit.readonly`, `brand-boards/design-kit.write`

```
GET    /brand-boards/                — Listar brand boards da location
POST   /brand-boards/               — Criar brand board
GET    /brand-boards/:id             — Obter brand board
PUT    /brand-boards/:id             — Atualizar brand board
DELETE /brand-boards/:id             — Deletar brand board
```

Campos: `locationId`, `name`, `logos`, `colors`, `fonts`

---

## MÓDULO 18 — BUSINESS (Negócios)

Empresas vinculadas a contatos.

**Scopes:** `businesses.readonly`, `businesses.write`

```
GET    /businesses/                  — Listar businesses
POST   /businesses/                  — Criar business
GET    /businesses/:businessId       — Obter business
PUT    /businesses/:businessId       — Atualizar business
DELETE /businesses/:businessId       — Deletar business
```

Campos: `locationId`, `name`, `address`, `phone`, `email`, `website`

---

## MÓDULO 19 — CAMPAIGNS

**Scope:** `campaigns.readonly` (apenas leitura)

```
GET /campaigns/?locationId={id}     — Listar todas as campaigns
```

**Webhook:** `CampaignStatusUpdate`

**Nota:** API pública somente leitura. Gerenciamento via UI do GHL.

Adicionar/remover contato de campaign:
```
POST   /contacts/{contactId}/campaigns/{campaignId}   — Adicionar
DELETE /contacts/{contactId}/campaigns/{campaignId}   — Remover
```

---

## MÓDULO 20 — COMPANIES (Agência)

**Scope:** `companies.readonly` (Agency-level)

```
GET /companies/:companyId           — Obter dados da agência
```

Campos response: `id`, `name`, `email`, `phone`, `address`, `website`, `logoUrl`, `domain`

**Nota:** Apenas GET disponível publicamente. CRUD de sub-accounts via `/locations/`.

---

## MÓDULO 21 — CUSTOM FIELDS V2

Nova versão da API de campos customizados. Suporta Custom Objects e Company.

**Scopes:** `locations/customFields.readonly`, `locations/customFields.write`

### Campos

```
GET    /custom-fields/?locationId={id}&objectKey={key}  — Listar campos
POST   /custom-fields/                                   — Criar campo
GET    /custom-fields/:id                                — Obter campo
PUT    /custom-fields/:id                                — Atualizar campo
DELETE /custom-fields/:id                                — Deletar campo
```

### Pastas de Campos

```
GET    /custom-fields/folder?locationId={id}     — Listar pastas
POST   /custom-fields/folder                     — Criar pasta
PUT    /custom-fields/folder/:id                 — Atualizar pasta
DELETE /custom-fields/folder/:id                 — Deletar pasta
```

### Tipos de campo suportados

`text`, `numeric`, `selection` (dropdown, radio, checkbox), `date`, `time`, `signature`, `file_upload`

**File upload:** máx 50MB (PDF, DOCX, JPG, PNG, GIF, CSV, XLSX, MP4, ZIP, SVG)

### API Legada (ainda funcional)

```
GET    /locations/:locationId/customFields       — Listar
POST   /locations/:locationId/customFields       — Criar
GET    /locations/:locationId/customFields/:id   — Obter
PUT    /locations/:locationId/customFields/:id   — Atualizar
DELETE /locations/:locationId/customFields/:id   — Deletar
```

---

## MÓDULO 22 — COURSES

Gerenciar cursos e memberships.

**Scope:** `courses.readonly`, `courses.write`

```
GET    /courses/?locationId={id}     — Listar cursos
POST   /courses/                     — Criar curso
GET    /courses/:courseId             — Obter curso
PUT    /courses/:courseId             — Atualizar curso
DELETE /courses/:courseId             — Deletar curso
```

---

## MÓDULO 23 — EMAIL (Builder / Templates / Campaigns)

**Scopes:** `emails/builder.readonly`, `emails/builder.write`, `emails/schedule.readonly`

### Templates

```
GET    /emails/templates?locationId={id}              — Listar templates
POST   /emails/templates                              — Criar template
PUT    /emails/templates/:templateId                  — Atualizar template
PUT    /emails/templates/:templateId/settings         — Atualizar configurações
DELETE /emails/templates/:templateId                  — Deletar template
```

### Campaigns de Email

```
GET    /emails/campaigns?locationId={id}              — Listar email campaigns
POST   /emails/campaigns/bulk-action                  — Ação em massa
```

### Estatísticas

```
GET /emails/statistics?locationId={id}&startDate={iso}&endDate={iso}
```

Métricas: `delivered`, `opened`, `clicked`, `bounced`, `unsubscribed`

**Nota:** GET retorna metadados (name, type, previewUrl). O editorData do Design Editor não é exposto via API.

---

## MÓDULO 24 — FORMS

**Scopes:** `forms.readonly`, `forms.write`

```
GET  /forms/?locationId={id}                  — Listar forms
GET  /forms/:formId                           — Obter form
GET  /forms/submissions?locationId={id}       — Listar submissions
POST /forms/:formId/submissions               — Enviar resposta
POST /forms/upload-custom-files               — Upload de arquivo (max 50MB)
```

Filtros submissions: `formId`, `contactId`, `startAt`, `endAt`, `skip`, `limit`

---

## MÓDULO 25 — TRIGGER LINKS

Links que disparam automações de workflow quando clicados.

**Scopes:** `links.readonly`, `links.write`

```
GET    /trigger-links/?locationId={id}       — Listar trigger links
POST   /trigger-links/                       — Criar trigger link
GET    /trigger-links/:linkId                — Obter trigger link
PUT    /trigger-links/:linkId                — Atualizar
DELETE /trigger-links/:linkId                — Deletar
```

Campos: `name`, `locationId`, `redirectURL`, `triggerAction`

---

## MÓDULO 26 — FUNNELS

**Scopes:** `funnels/funnel.readonly`, `funnels/page.readonly`, `funnels/pagecount.readonly`, `funnels/redirect.readonly`, `funnels/redirect.write`

```
GET /funnels/funnel/list?locationId={id}              — Listar funnels
GET /funnels/:funnelId/pages                          — Listar páginas
GET /funnels/:funnelId/pages/count                    — Contagem de páginas
GET /funnels/lookup/redirect?locationId={id}          — Listar redirects
POST /funnels/lookup/redirect                         — Criar redirect
PUT  /funnels/lookup/redirect/:redirectId             — Atualizar redirect
DELETE /funnels/lookup/redirect/:redirectId            — Deletar redirect
```

Filtros funnels: `type`, `name`, `page`, `limit`

**Nota:** API predominantemente read-only. Page builder via UI.

---

## MÓDULO 27 — SAAS CONFIGURATOR

Gerenciar planos SaaS da agência.

**Scopes:** `saas/company.read`, `saas/company.write`, `saas/location.read`, `saas/location.write`
**Auth:** Agency Token exclusivamente. Rate limit: 10 req/s.

```
GET  /saas/agency/plans                                — Listar planos SaaS
GET  /saas/agency/plan/:planId                         — Detalhes de um plano
GET  /saas/agency/sub-accounts                         — Sub-accounts em SaaS
GET  /saas/location/:locationId/subscription           — Subscription de location
POST /saas/bulk-enable                                 — Habilitar SaaS em massa
```

---

## MÓDULO 28 — SNAPSHOTS

Templates/backups de configuração de sub-accounts.

**Scopes:** `snapshots.readonly`, `snapshots.write`
**Auth:** Agency Token

```
GET  /snapshots/                    — Listar snapshots
GET  /snapshots/:id                 — Obter snapshot
POST /snapshots/share/link          — Gerar link de compartilhamento
```

---

## MÓDULO 29 — SURVEYS

**Scope:** `surveys.readonly`

```
GET /surveys/?locationId={id}                          — Listar surveys
GET /surveys/submissions?locationId={id}               — Listar submissions
```

Filtros: `formId`, `contactId`, `startAt`, `endAt`, `page`, `limit`

**Webhook:** `SurveySubmitted`

**Nota:** API exclusivamente read-only.

---

## MÓDULO 30 — USERS

**Scopes:** `users.readonly`, `users.write`

```
GET    /users/?locationId={id}       — Listar usuários
POST   /users/                       — Criar usuário
GET    /users/:userId                — Obter usuário
PUT    /users/:userId                — Atualizar
DELETE /users/:userId                — Deletar
GET    /users/search?locationId={id}&query={q}  — Buscar
```

Campos: `firstName`, `lastName`, `email`, `phone`, `role`, `locationIds[]`, `permissions`

**Webhooks:** `UserCreate`, `UserDelete`, `UserUpdate`

---

## MÓDULO 31 — LC EMAIL

Sistema de email nativo do HighLevel.

**Scope:** `lc-email.readonly`

```
GET /lc-email/provider/:locationId              — Obter configuração
PUT /lc-email/provider/:locationId              — Atualizar configuração
```

### Webhook: LCEmailStats

Disparado para cada email enviado. Eventos:
- `delivered`, `opened`, `clicked`, `permanent_fail`, `temporary_fail`, `complained`

Payload: `recipient`, `recipient-domain`, `delivery-status`, `envelope`, `tags`, `campaigns`

---

## MÓDULO 32 — CUSTOM MENUS

Criar links de menu customizado nas locations (como o Mission Control no GHL).

**Scope:** `custom-menu-link.readonly`, `custom-menu-link.write`
**Auth:** Agency Token

```
GET    /custom-menus/                         — Listar menus
POST   /custom-menus/                         — Criar menu
GET    /custom-menus/:customMenuId             — Obter menu
PUT    /custom-menus/:customMenuId             — Atualizar
DELETE /custom-menus/:customMenuId             — Deletar
```

Campos: `name`, `url`, `icon`, `companyId`, `showInLocations`, `openInNewTab`

**Uso BobGrow:** Instalar automaticamente o link do Mission Control em cada sub-account do cliente!

---

## MÓDULO 33 — KNOWLEDGE BASE

Base de conhecimento para agentes de IA.

**Scopes:** `knowledge-bases.readonly`, `knowledge-bases.write`

```
GET    /knowledge-base/?locationId={id}              — Listar KBs
POST   /knowledge-base/                              — Criar KB
GET    /knowledge-base/:id                           — Obter KB
PUT    /knowledge-base/:id                           — Atualizar
DELETE /knowledge-base/:id                           — Deletar
```

### Web Crawler e FAQs

```
POST   /knowledge-base/:id/crawl                    — Iniciar web crawler
GET    /knowledge-base/:id/faqs                      — Listar FAQs
POST   /knowledge-base/:id/faqs                      — Criar FAQ
PUT    /knowledge-base/:id/faqs/:faqId               — Atualizar FAQ
DELETE /knowledge-base/:id/faqs/:faqId               — Deletar FAQ
```

**Limite:** Máximo 15 knowledge bases por location.
**Integração:** Usado pelos AI Agents (Voice AI + Conversation AI) para respostas automáticas.

---

## MÓDULO 34 — PHONE SYSTEM

Gerenciar números de telefone.

**Scopes:** `phonenumbers.read`, `numberpools.read`

```
GET    /phone-system/available-numbers?areaCode={code}&type={local|tollfree}  — Disponíveis
POST   /phone-system/buy-number                      — Comprar número
GET    /phone-system/numbers?locationId={id}          — Listar números
DELETE /phone-system/numbers/:numberId                — Liberar número
POST   /phone-system/verify                           — Verificar número externo
GET    /phone-system/country-codes                    — Códigos de país
```

---

## MÓDULO 35 — STORE / ECOMMERCE

Loja virtual integrada. Complementa o Módulo 6 (Pagamentos).

**Scopes:** `store/shipping.readonly`, `store/shipping.write`, `store/setting.readonly`, `store/setting.write`, `products/collection.readonly`, `products/collection.write`

### Coleções

```
GET    /products/collections?locationId={id}         — Listar coleções
POST   /products/collections                         — Criar coleção
GET    /products/collections/:collectionId            — Obter coleção
PUT    /products/collections/:collectionId            — Atualizar
DELETE /products/collections/:collectionId            — Deletar
```

### Shipping (Frete)

```
GET    /store/shipping?locationId={id}               — Listar configurações de frete
POST   /store/shipping                               — Criar configuração
PUT    /store/shipping/:id                           — Atualizar
DELETE /store/shipping/:id                           — Deletar
```

### Settings da Loja

```
GET    /store/settings?locationId={id}               — Obter configurações
PUT    /store/settings                               — Atualizar configurações
```

**Webhooks:** `OrderCreate`, `OrderUpdate`, `ProductCreate`, `ProductUpdate`

---

## MÓDULO 36 — AI AGENT STUDIO

Hub centralizado para Voice AI + Conversation AI. Ver Módulos 8 e 9 para endpoints detalhados.

**Scopes:** `agent-studio.readonly`, `agent-studio.write`

### Endpoints Adicionais

```
GET  /agent-studio/agents?locationId={id}             — Listar todos os agentes (voice + chat)
POST /agent-studio/agents                             — Criar agente unificado
GET  /agent-studio/agents/:agentId                    — Obter agente
PUT  /agent-studio/agents/:agentId                    — Atualizar
```

**Nota:** AI Agent Studio é a interface unificada. Por trás, usa os mesmos endpoints dos Módulos 8 (Voice AI) e 9 (Conversation AI).

---

## MÓDULO 37 — DEVELOPER MARKETPLACE

Gerenciar instalações e OAuth do app.

**Scopes:** `oauth.readonly`, `oauth.write`, `marketplace-installer-details.readonly`

```
GET  /oauth/installedLocations?companyId={id}         — Locations com app instalado
POST /oauth/token                                     — Trocar code por token
POST /oauth/token (grant_type=refresh_token)          — Renovar token
GET  /marketplace/installed-location                  — Detalhes da instalação
```

### OAuth Token Exchange

```
POST /oauth/token
Content-Type: application/x-www-form-urlencoded
Body: client_id={id}&client_secret={secret}&grant_type=authorization_code&code={code}&redirect_uri={uri}
```

### Refresh Token

```
POST /oauth/token
Content-Type: application/x-www-form-urlencoded
Body: client_id={id}&client_secret={secret}&grant_type=refresh_token&refresh_token={token}
```

---

## TABELA COMPLETA DE SCOPES (148)

| Categoria | Scopes |
|-----------|--------|
| Locations | locations.readonly, locations.write |
| OAuth | oauth.readonly, oauth.write |
| SaaS | saas/company.read, saas/company.write, saas/location.read, saas/location.write |
| Snapshots | snapshots.readonly, snapshots.write |
| Companies | companies.readonly |
| Custom Menus | custom-menu-link.readonly, custom-menu-link.write |
| Users | users.readonly, users.write |
| Agent Studio | agent-studio.readonly, agent-studio.write |
| Associations | associations.readonly, associations.write, associations/relation.readonly, associations/relation.write |
| Blogs | blogs/post.write, blogs/post-update.write, blogs/check-slug.readonly, blogs/category.readonly, blogs/author.readonly, blogs/posts.readonly, blogs/list.readonly |
| Brand Boards | brand-boards/design-kit.readonly, brand-boards/design-kit.write |
| Businesses | businesses.readonly, businesses.write |
| Calendars | calendars.readonly, calendars.write, calendars/events.readonly, calendars/events.write, calendars/groups.readonly, calendars/groups.write, calendars/resources.readonly, calendars/resources.write |
| Campaigns | campaigns.readonly |
| Contacts | contacts.readonly, contacts.write |
| Conversation AI | conversation-ai.readonly, conversation-ai.write |
| Conversations | conversations.readonly, conversations.write, conversations/message.readonly, conversations/message.write, conversations/reports.readonly, conversations/livechat.write |
| Courses | courses.readonly, courses.write |
| Custom Fields | locations/customFields.readonly, locations/customFields.write |
| Emails | emails/builder.readonly, emails/builder.write, emails/schedule.readonly |
| Forms | forms.readonly, forms.write |
| Funnels | funnels/funnel.readonly, funnels/page.readonly, funnels/pagecount.readonly, funnels/redirect.readonly, funnels/redirect.write |
| Invoices | invoices.readonly, invoices.write, invoices/schedule.readonly, invoices/schedule.write, invoices/template.readonly, invoices/template.write, invoices/estimate.readonly, invoices/estimate.write |
| Knowledge Base | knowledge-bases.readonly, knowledge-bases.write |
| LC Email | lc-email.readonly |
| Links | links.readonly, links.write |
| Custom Values | locations/customValues.readonly, locations/customValues.write |
| Tasks | locations/tasks.readonly, locations/tasks.write, recurring-tasks.readonly, recurring-tasks.write |
| Tags | locations/tags.readonly, locations/tags.write |
| Templates | locations/templates.readonly |
| Charges | charges.readonly, charges.write |
| Marketplace | marketplace-installer-details.readonly, marketplace-external-auth-migration.write |
| Media | medias.readonly, medias.write |
| Objects | objects/schema.readonly, objects/schema.write, objects/record.readonly, objects/record.write |
| Opportunities | opportunities.readonly, opportunities.write |
| Payments | payments/orders.readonly, payments/orders.write, payments/orders.collectPayment, payments/integration.readonly, payments/integration.write, payments/transactions.readonly, payments/subscriptions.readonly, payments/coupons.readonly, payments/coupons.write, payments/custom-provider.readonly, payments/custom-provider.write |
| Phone | phonenumbers.read, numberpools.read |
| Products | products.readonly, products.write, products/prices.readonly, products/prices.write, products/collection.readonly, products/collection.write |
| Documents | documents_contracts/list.readonly, documents_contracts/sendLink.write, documents_contracts_template/list.readonly, documents_contracts_template/sendLink.write |
| Social Planner | socialplanner/oauth.readonly, socialplanner/oauth.write, socialplanner/post.readonly, socialplanner/post.write, socialplanner/account.readonly, socialplanner/account.write, socialplanner/csv.readonly, socialplanner/csv.write, socialplanner/category.readonly, socialplanner/tag.readonly, socialplanner/statistics.readonly, socialplanner/category.write, socialplanner/tag.write |
| Store | store/shipping.readonly, store/shipping.write, store/setting.readonly, store/setting.write |
| Surveys | surveys.readonly |
| Twilio | twilioaccount.read |
| Voice AI | voice-ai-dashboard.readonly, voice-ai-agents.readonly, voice-ai-agents.write, voice-ai-agent-goals.readonly, voice-ai-agent-goals.write |
| WordPress | wordpress.site.readonly |
| Workflows | workflows.readonly |
