// ─── Personality ─────────────────────────────────────────────────────────────

export interface PersonalityProfile {
  agentName: string;
  tone: 'formal' | 'friendly' | 'casual';
  useEmojis: boolean;
  typingSpeedCps: number;
  askBeforeAnswering: boolean;
  maxMessagesPerResponse: number;
}

export const DEFAULT_FORMAL: PersonalityProfile = {
  agentName: 'Porteiro',
  tone: 'formal',
  useEmojis: false,
  typingSpeedCps: 25,
  askBeforeAnswering: false,
  maxMessagesPerResponse: 3,
};

export const DEFAULT_FRIENDLY: PersonalityProfile = {
  agentName: 'Mari',
  tone: 'friendly',
  useEmojis: true,
  typingSpeedCps: 35,
  askBeforeAnswering: true,
  maxMessagesPerResponse: 4,
};

export const DEFAULT_CASUAL: PersonalityProfile = {
  agentName: 'Carlos',
  tone: 'casual',
  useEmojis: true,
  typingSpeedCps: 45,
  askBeforeAnswering: true,
  maxMessagesPerResponse: 5,
};

// ─── MessageSequence ──────────────────────────────────────────────────────────

export interface MessageSequence {
  messages: Array<{ text: string }>;
  awaitingConfirmation: boolean;
}

export const MESSAGE_SEQUENCE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'json_schema',
  json_schema: {
    name: 'MessageSequence',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        messages: {
          type: 'array',
          maxItems: 2,
          items: {
            type: 'object',
            properties: {
              text: { type: 'string' },
            },
            required: ['text'],
            additionalProperties: false,
          },
        },
        awaitingConfirmation: { type: 'boolean' },
      },
      required: ['messages', 'awaitingConfirmation'],
      additionalProperties: false,
    },
  },
};

// ─── LLM conversation message union type ─────────────────────────────────────

// LLM conversation message union type
export interface LLMUserMessage {
  role: 'user';
  content: string;
}

export interface LLMAssistantMessage {
  role: 'assistant';
  content: string | null;
  toolCalls?: LLMToolCall[];
}

export interface LLMToolResultMessage {
  role: 'tool';
  toolCallId: string;
  content: string;
}

export type LLMMessage = LLMUserMessage | LLMAssistantMessage | LLMToolResultMessage;

// Tool call block returned by the model
export interface LLMToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

// Tool definition sent to the model
export interface LLMToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type LLMStopReason = 'end_turn' | 'tool_use';

// Response from a single LLM call
export interface LLMResponse {
  stopReason: LLMStopReason;
  text: string | null;
  toolCalls: LLMToolCall[];
}
