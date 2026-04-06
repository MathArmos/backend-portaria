import OpenAI from 'openai';
import { ILLMService } from '../interfaces/ILLMService';
import { LLMMessage, LLMResponse, LLMToolCall } from '../models/AgentDTOs';

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

class OpenAIService implements ILLMService {

  private client: OpenAI;

  constructor() {

    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  async chat(systemPrompt: string, messages: LLMMessage[]): Promise<LLMResponse> {

    const response = await this.client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
    });

    const choice = response.choices[0];

    const stopReason: LLMResponse['stopReason'] =
      choice.finish_reason === 'tool_calls' ? 'tool_use' : 'end_turn';

    const text = choice.message.content ?? null;

    const toolCalls: LLMToolCall[] = (choice.message.tool_calls ?? []).map((tc) => ({
      id: tc.id,
      name: tc.function.name,
      input: JSON.parse(tc.function.arguments) as Record<string, unknown>,
    }));

    return { stopReason, text, toolCalls };
  }
}

export default OpenAIService;
