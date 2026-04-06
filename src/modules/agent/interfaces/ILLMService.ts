import { LLMMessage, LLMResponse } from '../models/AgentDTOs';

/**
 * Contrato do serviço de LLM.
 * Implementação concreta pendente — ver Fase 3 (LLM integration).
 * Modelo escolhido: claude-haiku-4-5-20251001 (tempo real) via @anthropic-ai/sdk.
 */
export interface ILLMService {
  chat(systemPrompt: string, messages: LLMMessage[]): Promise<LLMResponse>;
}
