// LLM conversation message (role/content pair sent to the model)
export interface LLMMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Tool call block returned by the model
export interface LLMToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export type LLMStopReason = 'end_turn' | 'tool_use';

// Response from a single LLM call
export interface LLMResponse {
  stopReason: LLMStopReason;
  text: string | null;
  toolCalls: LLMToolCall[];
}
