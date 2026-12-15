# Spec D — Function Calling: Tools e Fluxos do Morador

## Contexto

Fase 4 ativa o loop de function calling no pipeline LLM. Até aqui, o `ConversationService`
só processa respostas `end_turn`. Esta spec habilita o ciclo completo:
**LLM → tool_use → executar → tool_result → LLM → end_turn → enviar**.

Duas ferramentas entram em produção:
- `registrarAcesso` — libera entrada de visitante, prestador, corretor ou visitante da lista fixa
- `cadastrarVisitanteFixo` — registra visitante frequente no Guardian + Situator

`abrirChamadoTecnico` está **fora do escopo** desta fase.

---

## Escopo

### IN

- Extensão de `ILLMService` e `AgentDTOs` para suportar tool messages
- `OpenAIService` passa tools definitions ao modelo
- `ToolDefinitions.ts` — schemas JSON das ferramentas
- `ToolExecutorService` — dispatcher de tool calls para lógica de domínio
- Loop de tool use em `ConversationService` com safeguard de 5 rounds
- Escalação para atendente humano em caso de falha ou loop esgotado
- Tool `registrarAcesso`: validação de horário + GUEST_LIST + `ISituatorRepository.registerAccess()`
- Tool `cadastrarVisitanteFixo`: upsert em `FrequentVisitorService` + `ISituatorRepository.createPerson()`
- `AgentFactory` atualizado com novas dependências

### OUT

- `abrirChamadoTecnico`
- `SituatorHttpRepository` (Spec C — fase separada)
- Módulo `escalation` completo (Fase 5)
- Adicionar `situatorAccountId` ao modelo `Condominium` (Spec C)
- Sincronização Situator via criação REST de `FrequentVisitor` (apenas via tool por ora)

---

## Requisitos Funcionais

### RF-01 — Loop de tool use no ConversationService

O `ConversationService` deve implementar o ciclo completo de tool calling:

1. Chamar LLM com tools disponíveis
2. Se `stopReason === 'tool_use'`: executar todas as tool calls da resposta
3. Appending na conversa: mensagem do assistant (com tool_calls) + tool_results
4. Chamar LLM novamente com o histórico atualizado
5. Repetir até `stopReason === 'end_turn'` ou limite de rounds atingido
6. Ao receber `end_turn`: salvar mensagem do assistant + enviar ao morador

**Safeguard:** máximo de **5 rounds** por processamento de mensagem. Se o limite for atingido
com `stopReason` ainda em `tool_use`, acionar escalação (RF-04).

**Mensagens de tool no histórico:** são efêmeras — existem apenas dentro do ciclo de
processamento da mensagem atual. **Não são persistidas no banco.** O histórico persistido
continua sendo apenas mensagens `USER` e `ASSISTANT` (texto).

---

### RF-02 — Tool `registrarAcesso`

**Trigger:** morador pede para liberar entrada de alguém.

**Input (JSON Schema):**
```
visitorType: enum [VISITOR, SERVICE_PROVIDER, GUEST_LIST, REAL_ESTATE_AGENT]  — required
visitorName: string — required
unit:        string — required (unidade de destino)
document:    string — optional (RG ou CPF)
```

**Lógica de negócio no `ToolExecutorService`:**

| Passo | Descrição |
|-------|-----------|
| 1 | Se `SERVICE_PROVIDER`: verificar `serviceProviderAllowedHours` de `SituatorCondominiumProcedures`. Fora do horário → retornar erro descritivo |
| 2 | Se `REAL_ESTATE_AGENT`: verificar `realEstateAgentAllowedHours`. Fora do horário → retornar erro descritivo |
| 3 | Se `GUEST_LIST`: verificar se `visitorName` (normalizado) existe em `FrequentVisitorService.findByResidentId()`. Não encontrado → retornar erro descritivo |
| 4 | Chamar `ISituatorRepository.registerAccess()` com `eventCode` mapeado por tipo (ver tabela abaixo) |
| 5 | Retornar `{ success: true, situatorRef, message }` |

**Mapeamento de eventCode por tipo:**
| visitorType | eventCode |
|-------------|-----------|
| VISITOR | `VISITOR_ENTRY` |
| SERVICE_PROVIDER | `SERVICE_PROVIDER_ENTRY` |
| GUEST_LIST | `FREQUENT_VISITOR_ENTRY` |
| REAL_ESTATE_AGENT | `REAL_ESTATE_AGENT_ENTRY` |

**`condominiumAccountId`:** usar `condominiumId` do morador como placeholder nesta fase.
O mapeamento real `condominiumId → situatorAccountId` é responsabilidade da Spec C.

**Output para o LLM:**
```json
{ "success": true, "situatorRef": "uuid", "message": "Acesso de João registrado com sucesso." }
```
ou
```json
{ "success": false, "error": "Prestadores só são permitidos das 08:00 às 18:00. Horário atual: 20:30." }
```

---

### RF-03 — Tool `cadastrarVisitanteFixo`

**Trigger:** morador quer registrar alguém como visitante frequente (familiar, diarista, etc).

**Input (JSON Schema):**
```
name:     string — required
alias:    string — optional (ex: "minha mãe", "faxineira")
phone:    string — optional
document: string — optional (CPF ou RG)
```

**Lógica de negócio no `ToolExecutorService`:**

| Passo | Descrição |
|-------|-----------|
| 1 | Chamar `FrequentVisitorService.upsertByName()` com dados do morador como contexto |
| 2 | Chamar `ISituatorRepository.createPerson()` com `personType: SituatorPersonType.VISITOR` e `integrationId: frequentVisitor.id` |
| 3 | Retornar `{ success: true, message }` |

**Nota:** se `upsertByName` retornar um visitante existente (update), `createPerson` ainda é
chamado com o mesmo `integrationId`. O mock ignora; o `SituatorHttpRepository` (Spec C)
deverá usar `updatePerson` nesse caso — decisão de implementação adiada para Spec C.

**Output para o LLM:**
```json
{ "success": true, "message": "Maria cadastrada como visitante fixa com sucesso." }
```

---

### RF-04 — Escalação para atendente humano

**Triggers:**
1. Falha em qualquer tool call (`success: false` após o LLM já ter informado o morador)
2. Limite de 5 rounds atingido com `stopReason === 'tool_use'`

**Comportamento:**

Para trigger 1 (falha de tool):
- Enviar erro como `tool_result` ao LLM → LLM formula mensagem natural para o morador
- Após o LLM enviar a mensagem: acionar escalação (log + flag de sessão)

Para trigger 2 (loop esgotado):
- Enviar mensagem direta ao morador: `"Não consegui completar sua solicitação. Um atendente irá lhe ajudar em breve."`
- Acionar escalação (log + flag de sessão)

**Implementação Phase 4 (escalation stub):**
- `console.error('[Escalation]', { tenantId, sessionId, reason })`
- TODO: integrar com `EscalationService` na Fase 5

---

## Requisitos Não-Funcionais

### RNF-01 — Extensão de `ILLMService`

A assinatura `chat()` deve aceitar um parâmetro opcional `tools`:
```typescript
chat(systemPrompt: string, messages: LLMMessage[], tools?: LLMToolDefinition[]): Promise<LLMResponse>
```

### RNF-02 — `LLMMessage` como union type

O tipo deve suportar os 3 roles necessários para o loop de tool calling:
```
{ role: 'user';      content: string }
{ role: 'assistant'; content: string | null; toolCalls?: LLMToolCall[] }
{ role: 'tool';      toolCallId: string; content: string }
```

### RNF-03 — CSMR e nenhum `any`

- `ToolExecutorService` é um **service** no padrão CSMR: recebe dependências via construtor, contém lógica de negócio das tools
- Nenhum uso de `any` em toda a implementação desta spec
- `ToolDefinitions.ts` reside em `src/modules/agent/tools/` — pasta dedicada dentro do módulo agent

### RNF-04 — Backward compatibility de `OpenAIService`

`OpenAIService.chat()` sem `tools` (undefined) deve continuar funcionando como antes —
não envia tools ao modelo, não quebra chamadas existentes.

### RNF-05 — `condominiumAccountId` placeholder

Nesta fase, passar `condominiumId` como `condominiumAccountId` no `registerAccess`.
O `SituatorMockRepository` ignora o valor. Não bloqueia Spec C.

---

## Critérios de Aceite

- [ ] `LLMMessage` é union type com suporte a `tool` role
- [ ] `ILLMService.chat()` aceita parâmetro `tools?: LLMToolDefinition[]`
- [ ] `OpenAIService.chat()` passa tools ao modelo quando fornecidas; sem tools mantém comportamento atual
- [ ] `ToolDefinitions.ts` exporta array com 2 tools: `registrarAcesso` e `cadastrarVisitanteFixo`
- [ ] `ToolExecutorService` dispatch correto para as 2 tools; retorna `ToolResult` tipado
- [ ] `ConversationService` implementa loop com max 5 rounds
- [ ] Falha de tool → erro enviado como `tool_result` → LLM informa morador → escalação acionada
- [ ] Loop esgotado → mensagem direta ao morador → escalação acionada
- [ ] `registrarAcesso` com `SERVICE_PROVIDER` fora do horário retorna erro descritivo
- [ ] `registrarAcesso` com `GUEST_LIST` para nome não cadastrado retorna erro descritivo
- [ ] `cadastrarVisitanteFixo` chama `upsertByName` + `createPerson` em sequência
- [ ] `AgentFactory` instancia e injeta `ToolExecutorService` corretamente
- [ ] `tsc --noEmit` passa sem erros

---

## Open Questions

- **OQ-D01:** `registrarAcesso` com `GUEST_LIST` — a busca por nome deve ser case-insensitive?
  Proposta: normalizar `visitorName` para lowercase antes de comparar com `alias` ou `name`.
  Decisão: **adiada para implementação** — confirmar no task de GUEST_LIST lookup.

- **OQ-D02:** Quando `upsertByName` retorna visitante existente (update), deve-se chamar
  `updatePerson` no Situator? **Adiado para Spec C** — mock ignora.
