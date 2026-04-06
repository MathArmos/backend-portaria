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
