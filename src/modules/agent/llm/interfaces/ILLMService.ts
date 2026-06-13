import { LLMMessage, LLMResponse, LLMToolDefinition } from '../../models/AgentDTOs';

/**
 * Contrato do serviço de LLM.
 */
export interface ILLMService {
  chat(
    systemPrompt: string,
    messages: LLMMessage[],
    tools?: LLMToolDefinition[],
    options?: { responseFormat?: Record<string, unknown> },
  ): Promise<LLMResponse>;
}
