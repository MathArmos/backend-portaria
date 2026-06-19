import {
  GoogleGenAI,
  Content,
  Part,
  FunctionCall,
  FunctionDeclaration,
  GenerateContentConfig,
  GenerateContentResponse,
  Schema,
  Tool,
} from '@google/genai';
import { ILLMService } from '../interfaces/ILLMService';
import { LLMMessage, LLMResponse, LLMToolCall, LLMToolDefinition } from '../../models/AgentDTOs';
import logger from '../../../../lib/logger';
import { CircuitBreaker } from '../../../../lib/CircuitBreaker';

const MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
const LOCATION = process.env.GEMINI_LOCATION ?? 'southamerica-east1';
const THINKING_BUDGET = parseInt(process.env.GEMINI_THINKING_BUDGET ?? '0', 10);
// The @google/genai SDK applies no default request timeout; without one a hung
// upstream would stall the worker indefinitely (GR-4.2).
const TIMEOUT_MS = parseInt(process.env.GEMINI_TIMEOUT_MS ?? '15000', 10);

class GeminiService implements ILLMService {
  private ai: GoogleGenAI;
  private readonly breaker: CircuitBreaker;

  constructor() {
    if (LOCATION === 'global') {
      throw new Error(
        '[GeminiService] GEMINI_LOCATION="global" is forbidden (LGPD/RNF-10): use a regional endpoint such as southamerica-east1.',
      );
    }
    this.ai = new GoogleGenAI({
      vertexai: true,
      project: process.env.GCP_PROJECT_ID,
      location: LOCATION,
    });
    this.breaker = new CircuitBreaker('Gemini');
  }

  private parseToolResponse(content: string): Record<string, unknown> {
    try {
      const parsed = JSON.parse(content) as unknown;
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : { result: parsed };
    } catch {
      return { result: content };
    }
  }

  private toContents(messages: LLMMessage[]): Content[] {
    return messages.map((m): Content => {
      if (m.role === 'user') {
        return { role: 'user', parts: [{ text: m.content }] };
      }

      if (m.role === 'assistant') {
        const parts: Part[] = [];
        if (m.content) parts.push({ text: m.content });
        for (const tc of m.toolCalls ?? []) {
          parts.push({ functionCall: { name: tc.name, args: tc.input } });
        }
        return { role: 'model', parts };
      }

      // role === 'tool'
      return {
        role: 'user',
        parts: [
          {
            functionResponse: {
              name: m.toolCallId.split('__')[0],
              response: this.parseToolResponse(m.content),
            },
          },
        ],
      };
    });
  }

  private extractSchema(responseFormat: Record<string, unknown>): Record<string, unknown> {
    if (
      responseFormat.type === 'json_schema' &&
      typeof responseFormat.json_schema === 'object' &&
      responseFormat.json_schema !== null
    ) {
      const js = responseFormat.json_schema as Record<string, unknown>;
      if (typeof js.schema === 'object' && js.schema !== null) {
        return js.schema as Record<string, unknown>;
      }
    }
    return responseFormat;
  }

  private toGeminiSchema(node: Record<string, unknown>): Record<string, unknown> {
    const STRIP = new Set(['additionalProperties', 'strict', '$schema']);
    const out: Record<string, unknown> = {};

    for (const [k, v] of Object.entries(node)) {
      if (STRIP.has(k)) continue;

      if (k === 'properties' && typeof v === 'object' && v !== null) {
        const props: Record<string, unknown> = {};
        for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
          props[pk] = this.toGeminiSchema(pv as Record<string, unknown>);
        }
        out[k] = props;
      } else if (k === 'items' && typeof v === 'object' && v !== null) {
        out[k] = this.toGeminiSchema(v as Record<string, unknown>);
      } else {
        out[k] = v;
      }
    }

    return out;
  }

  private toFunctionDeclaration(t: LLMToolDefinition): FunctionDeclaration {
    return {
      name: t.name,
      description: t.description,
      parameters: this.toGeminiSchema(t.parameters) as Schema,
    };
  }

  async chat(
    systemPrompt: string,
    messages: LLMMessage[],
    tools?: LLMToolDefinition[],
    options?: { responseFormat?: Record<string, unknown> },
  ): Promise<LLMResponse> {
    const contents = this.toContents(messages);
    const config: GenerateContentConfig = {
      systemInstruction: systemPrompt,
      thinkingConfig: { thinkingBudget: THINKING_BUDGET },
      httpOptions: { timeout: TIMEOUT_MS },
    };

    if (tools?.length) {
      const toolList: Tool[] = [
        { functionDeclarations: tools.map((t) => this.toFunctionDeclaration(t)) },
      ];
      config.tools = toolList;
    }

    if (options?.responseFormat) {
      config.responseMimeType = 'application/json';
      config.responseSchema = this.toGeminiSchema(this.extractSchema(options.responseFormat));
    }

    const startMs = Date.now();

    const res: GenerateContentResponse = await this.breaker.fire(async () => {
      try {
        return await this.ai.models.generateContent({ model: MODEL, contents, config });
      } catch (err) {
        logger.error({ err }, '[Gemini] chat failed');
        throw err;
      }
    });

    const functionCalls: FunctionCall[] = res.functionCalls ?? [];
    const stopReason: LLMResponse['stopReason'] = functionCalls.length ? 'tool_use' : 'end_turn';
    const text: string | null = res.text ?? null;

    const toolCalls: LLMToolCall[] = functionCalls.map((fc, i) => ({
      id: `${fc.name ?? ''}__${i}`,
      name: fc.name ?? '',
      input: (fc.args ?? {}) as Record<string, unknown>,
    }));

    const u = res.usageMetadata;
    logger.debug(
      {
        model: MODEL,
        location: LOCATION,
        systemPromptLength: systemPrompt.length,
        messageCount: messages.length,
        toolNames: tools?.map((t) => t.name) ?? [],
        stopReason,
        usage: {
          promptTokens: u?.promptTokenCount ?? 0,
          completionTokens: u?.candidatesTokenCount ?? 0,
          thoughtsTokens: u?.thoughtsTokenCount ?? 0,
          totalTokens: u?.totalTokenCount ?? 0,
        },
        thinkingBudget: THINKING_BUDGET,
        latencyMs: Date.now() - startMs,
      },
      '[Gemini] chat completed',
    );

    return { stopReason, text, toolCalls };
  }
}

export default GeminiService;
