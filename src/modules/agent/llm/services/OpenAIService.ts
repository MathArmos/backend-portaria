import OpenAI from 'openai';
import { ILLMService } from '../interfaces/ILLMService';
import { LLMMessage, LLMResponse, LLMToolCall, LLMToolDefinition } from '../../models/AgentDTOs';
import logger from '../../../../lib/logger';
import { CircuitBreaker } from '../../../../lib/CircuitBreaker';

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

class OpenAIService implements ILLMService {

  private client: OpenAI;
  private readonly breaker: CircuitBreaker;

  constructor() {

    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.breaker = new CircuitBreaker('OpenAI');
  }

  async chat(
    systemPrompt: string,
    messages: LLMMessage[],
    tools?: LLMToolDefinition[],
    options?: { responseFormat?: Record<string, unknown> },
  ): Promise<LLMResponse> {

    const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = messages.map((m) => {

      if (m.role === 'tool') {

        return {
          role: 'tool',
          tool_call_id: m.toolCallId,
          content: m.content,
        };
      }

      if (m.role === 'assistant') {

        const toolCalls = m.toolCalls?.map((tc) => ({
          id: tc.id,
          type: 'function' as const,
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.input),
          },
        }));

        return {
          role: 'assistant',
          content: m.content ?? null,
          tool_calls: toolCalls,
        };
      }

      return { role: 'user', content: m.content };
    });

    const payload: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        ...openaiMessages,
      ],
    };

    if (tools && tools.length > 0) {

      payload.tools = tools.map((t) => ({
        type: 'function' as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
    }

    if (options?.responseFormat) {

      payload.response_format = options.responseFormat as unknown as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming['response_format'];
    }

    const startMs = Date.now();

    const response = await this.breaker.fire(async () => {

      try {

        return await this.client.chat.completions.create(payload);
      } catch (err: unknown) {

        logger.error({ err }, '[OpenAI] chat failed');

        throw err;
      }
    });

    const choice = response.choices[0];

    const stopReason: LLMResponse['stopReason'] =
      choice.finish_reason === 'tool_calls' ? 'tool_use' : 'end_turn';

    logger.debug({
      model: MODEL,
      systemPromptLength: systemPrompt.length,
      messageCount: messages.length,
      toolNames: tools?.map((t) => t.name) ?? [],
      stopReason,
      usage: {
        promptTokens: response.usage?.prompt_tokens ?? 0,
        completionTokens: response.usage?.completion_tokens ?? 0,
        totalTokens: response.usage?.total_tokens ?? 0,
      },
      latencyMs: Date.now() - startMs,
    }, '[OpenAI] chat completed');

    const text = choice.message.content ?? null;

    const toolCalls: LLMToolCall[] = (choice.message.tool_calls ?? [])
      .filter((tc): tc is typeof tc & { type: 'function'; function: { name: string; arguments: string } } => tc.type === 'function')
      .map((tc) => {
        let input: Record<string, unknown>;
        try {
          input = JSON.parse(tc.function.arguments) as Record<string, unknown>;
        } catch {
          console.warn(`[OpenAIService] Failed to parse tool arguments for ${tc.function.name}`);
          input = {};
        }
        return { id: tc.id, name: tc.function.name, input };
      });

    return { stopReason, text, toolCalls };
  }
}

export default OpenAIService;
