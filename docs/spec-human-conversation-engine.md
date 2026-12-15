# Spec I — Human Conversation Engine (HCE)

## Overview

Transform Guardian Agent from a single-message chatbot into a human-like conversational attendant.
Responses are split into multiple WhatsApp messages delivered with realistic read receipts and
inter-message delays, personalized per condominium via configurable personality profiles.

**Motivation:** This is the key differentiator for the client deal. The attendant must feel like a
real person: it greets, it pauses, it confirms before answering, it never dumps all information in
one robotic paragraph.

**Interfaces affected:** `ILLMService`, `ConversationService`, `SystemPromptBuilder`,
`MetaSenderService`, `AgentDTOs`, `Condominium` model, `ToolDefinitions`, `ToolExecutorService`.

---

## Requirements

### HCE-01 — Structured LLM output (MessageSequence)

The LLM's final turn MUST return a JSON object matching the `MessageSequence` schema instead of a
plain text string. The schema is enforced via OpenAI Structured Outputs
(`response_format: { type: "json_schema", strict: true }`).

```
MessageSequence {
  messages: Array<{ text: string }>
  awaitingConfirmation: boolean
}
```

`awaitingConfirmation: true` means the last message is a question — the conversation is NOT closed
and no session state should change.

### HCE-02 — Read receipt before dispatch

Before sending the first message in any sequence, Guardian MUST mark the incoming message as read
via `MetaSenderService.sendReadReceipt(wamid)`. This shows the resident a "seen" state while the
agent "types" its response.

### HCE-03 — Adaptive inter-message delay

The pause between messages is calculated as:

```
pauseMs = clamp(
  Math.ceil(text.length / personality.typingSpeedCps) * 1000,
  MIN_PAUSE_MS,   // 800 ms
  MAX_PAUSE_MS    // 4 500 ms
)
```

The pause is applied **after** the previous message is sent, **before** the next one.

### HCE-04 — PersonalityProfile type

Each `Condominium` MAY have a `personalityJson` JSON column storing a `PersonalityProfile`.
If absent, the system default `DEFAULT_FORMAL` profile is used.

```typescript
interface PersonalityProfile {
  agentName: string;              // shown in system prompt as the agent's name
  tone: 'formal' | 'friendly' | 'casual';
  useEmojis: boolean;
  typingSpeedCps: number;         // characters per second (controls inter-message delay)
  askBeforeAnswering: boolean;    // probe DB first, confirm with resident before revealing
  maxMessagesPerResponse: number; // hard cap: 2–5
}
```

### HCE-05 — Three built-in default personality presets

| Key | agentName | tone | useEmojis | typingSpeedCps | askBeforeAnswering | maxMessages |
|---|---|---|---|---|---|---|
| `DEFAULT_FORMAL` | "Porteiro" | formal | false | 25 | false | 3 |
| `DEFAULT_FRIENDLY` | "Mari" | friendly | true | 35 | true | 4 |
| `DEFAULT_CASUAL` | "Carlos" | casual | true | 45 | true | 5 |

### HCE-06 — Personality injection into system prompt

`SystemPromptBuilder.build()` MUST accept `PersonalityProfile` as a new parameter and inject a
`## Personalidade` section containing:

- The agent's name (used as self-identification)
- Tone directive (formal / amigável / descontraído)
- Emoji policy
- Instruction to split response into N messages (max `maxMessagesPerResponse`), each
  being a short, natural conversational fragment
- If `askBeforeAnswering = true`: instruct LLM to use proactive lookup tools first, then
  ask the resident to confirm before revealing the full answer

### HCE-07 — Structured output schema enforced at compile time

`AgentDTOs.ts` MUST export a constant `MESSAGE_SEQUENCE_JSON_SCHEMA` of type
`Record<string, unknown>` that matches the OpenAI JSON Schema format for `MessageSequence`.
`OpenAIService.chat()` passes this as `response_format` when provided in the call options.

### HCE-08 — responseFormat option on ILLMService.chat()

`ILLMService.chat()` gains an optional fourth parameter:

```typescript
options?: { responseFormat?: Record<string, unknown> }
```

`OpenAIService` passes it to the API payload when present.

### HCE-09 — Two new proactive lookup tools

Added to `AGENT_TOOLS` and handled in `ToolExecutorService`:

**`consultarSolicitacoesPendentes`** — queries open `Ticket`s (status ≠ CLOSED/RESOLVED) for the
current resident. Returns array of `{ id, type, description, createdAt, status }`.

**`consultarVisitantesFixos`** — returns the resident's frequent visitors list.
Returns array of `{ name, alias, phone }`.

Both tools exist to enable the "ask before answering" pattern: LLM calls the tool silently,
gets the data, then phrases a confirmation question to the resident instead of dumping facts.

### HCE-10 — ConversationService integration

Step 10 of `processMessageWithLock` changes from:

```typescript
await this.metaSenderService.sendTextOrFallback(job.from, assistantText, this.redis);
```

to:

```typescript
const sequence = JSON.parse(assistantText) as MessageSequence;
await this.messageDispatcherService.dispatch({
  to: job.from,
  wamid: job.wamid,
  sequence,
  personality,
  redis: this.redis,
});
```

The `personality` is resolved from `condominium.personalityJson` or falls back to `DEFAULT_FORMAL`.

### HCE-11 — Assistant message persistence

The concatenated text of all messages in the sequence (joined by `\n`) MUST be saved as the
ASSISTANT `Message` record. This ensures the full reply is available in context on subsequent turns.

### HCE-12 — 24h window handling

The `sendTextOrFallback` logic migrates to `MessageDispatcherService`. The 24h window check
applies **only to the first message** in a sequence. Subsequent messages always use `sendText()`
directly (the window is now open since the first message was sent).

### HCE-13 — ESCALATED / AWAITING_FOLLOWUP bypass

Sessions in `ESCALATED` or `AWAITING_FOLLOWUP` state bypass HCE entirely. These paths continue
using `metaSenderService.sendText()` directly (unchanged).

### HCE-14 — Condominium API accepts personalityProfile

`PUT /condominiums/:id` body schema (Yup) accepts an optional `personalityProfile` object.
`CondominiumService.update()` serializes it to `personalityJson` before persisting.

---

## Non-Goals

- Real-time streaming (chunked token delivery) — not supported by Meta Cloud API
- Per-resident personality override
- Voice messages
- Message editing or deletion after send
- Typing bubble indicator (not available in Meta Cloud API; read receipt achieves similar effect)
