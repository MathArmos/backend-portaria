/**
 * Unit tests for GeminiService
 * (a) maps user/assistant/tool → Gemini contents
 * (b) tool_use → toolCalls with synthetic id
 * (c) round-trip: tool-result produces correct functionResponse{name}
 * (d) toGeminiSchema sanitizes MESSAGE_SEQUENCE_JSON_SCHEMA
 * (e) constructor throws when GEMINI_LOCATION=global
 */

// ---------------------------------------------------------------------------
// Mocks — must be declared before any import that triggers module evaluation
// ---------------------------------------------------------------------------

const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGenerateContent },
  })),
}));

jest.mock('../../../../lib/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

// ---------------------------------------------------------------------------
// SUT — imported AFTER mocks are hoisted
// ---------------------------------------------------------------------------

import GeminiService from '../services/GeminiService';
import {
  LLMMessage,
  LLMToolDefinition,
  MESSAGE_SEQUENCE_JSON_SCHEMA,
} from '../../models/AgentDTOs';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SYSTEM = 'You are a concierge.';

function makeSuccessResponse(text = 'ok') {
  return {
    text,
    functionCalls: undefined as { name: string; args?: Record<string, unknown> }[] | undefined,
    usageMetadata: {
      promptTokenCount: 2,
      candidatesTokenCount: 3,
      thoughtsTokenCount: 0,
      totalTokenCount: 5,
    },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('GeminiService — unit', () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();
    mockGenerateContent.mockResolvedValue(makeSuccessResponse());
  });

  // (a) ─────────────────────────────────────────────────────────────────────
  it('(a) maps user / assistant(+toolCall) / tool-result → Gemini contents', async () => {
    const messages: LLMMessage[] = [
      { role: 'user', content: 'Who is arriving?' },
      {
        role: 'assistant',
        content: null,
        toolCalls: [
          { id: 'registerAccess__0', name: 'registerAccess', input: { visitorName: 'John' } },
        ],
      },
      { role: 'tool', toolCallId: 'registerAccess__0', content: '{"success":true}' },
    ];

    const svc = new GeminiService();
    await svc.chat(SYSTEM, messages);

    const { contents } = mockGenerateContent.mock.calls[0][0] as { contents: unknown[] };

    // user message → { role: 'user', parts: [{ text }] }
    expect(contents[0]).toEqual({ role: 'user', parts: [{ text: 'Who is arriving?' }] });

    // assistant message with toolCall → { role: 'model', parts: [{ functionCall }] }
    expect(contents[1]).toEqual({
      role: 'model',
      parts: [{ functionCall: { name: 'registerAccess', args: { visitorName: 'John' } } }],
    });

    // tool result → { role: 'user', parts: [{ functionResponse }] }
    expect(contents[2]).toEqual({
      role: 'user',
      parts: [{ functionResponse: { name: 'registerAccess', response: { success: true } } }],
    });
  });

  // (b) ─────────────────────────────────────────────────────────────────────
  it('(b) function calls in response → toolCalls with synthetic id ${name}__${i}', async () => {
    mockGenerateContent.mockResolvedValue({
      text: undefined,
      functionCalls: [
        { name: 'registerAccess', args: { visitorName: 'Ana' } },
        { name: 'registerFrequentVisitor', args: { visitorName: 'Ana' } },
      ],
      usageMetadata: makeSuccessResponse().usageMetadata,
    });

    const svc = new GeminiService();
    const result = await svc.chat(SYSTEM, [{ role: 'user', content: 'register Ana' }]);

    expect(result.stopReason).toBe('tool_use');
    expect(result.toolCalls).toEqual([
      { id: 'registerAccess__0', name: 'registerAccess', input: { visitorName: 'Ana' } },
      {
        id: 'registerFrequentVisitor__1',
        name: 'registerFrequentVisitor',
        input: { visitorName: 'Ana' },
      },
    ]);
  });

  // (c) ─────────────────────────────────────────────────────────────────────
  it('(c) tool-result content → functionResponse.name derived from toolCallId (split __)', async () => {
    const messages: LLMMessage[] = [
      { role: 'user', content: 'hi' },
      {
        role: 'assistant',
        content: null,
        toolCalls: [{ id: 'queryPendingRequests__0', name: 'queryPendingRequests', input: {} }],
      },
      { role: 'tool', toolCallId: 'queryPendingRequests__0', content: '[{"id":"1"}]' },
    ];

    const svc = new GeminiService();
    await svc.chat(SYSTEM, messages);

    const { contents } = mockGenerateContent.mock.calls[0][0] as {
      contents: Array<{
        role: string;
        parts: Array<{ functionResponse?: { name: string; response: unknown } }>;
      }>;
    };

    const toolPart = contents[2].parts[0];
    expect(toolPart.functionResponse?.name).toBe('queryPendingRequests');
    expect(toolPart.functionResponse?.response).toEqual([{ id: '1' }]);
  });

  // (d) ─────────────────────────────────────────────────────────────────────
  it('(d) toGeminiSchema strips additionalProperties/strict from MESSAGE_SEQUENCE_JSON_SCHEMA', async () => {
    const svc = new GeminiService();
    await svc.chat(SYSTEM, [{ role: 'user', content: 'go' }], undefined, {
      responseFormat: MESSAGE_SEQUENCE_JSON_SCHEMA,
    });

    const { config } = mockGenerateContent.mock.calls[0][0] as {
      config: { responseSchema?: Record<string, unknown>; responseMimeType?: string };
    };

    expect(config.responseMimeType).toBe('application/json');

    // top-level keys
    expect(config.responseSchema).not.toHaveProperty('additionalProperties');
    expect(config.responseSchema).not.toHaveProperty('strict');

    // nested: messages array items
    const schema = config.responseSchema as Record<string, unknown>;
    const props = schema.properties as Record<
      string,
      { items?: { properties?: Record<string, unknown> } }
    >;
    const item = props.messages.items;
    expect(item).toBeDefined();
    expect(item?.properties).toHaveProperty('text');
    expect(item?.properties).not.toHaveProperty('additionalProperties');
  });

  // (f) ─────────────────────────────────────────────────────────────────────
  it('(f) chat config carries httpOptions.timeout (GR-4.2)', async () => {
    const svc = new GeminiService();
    await svc.chat(SYSTEM, [{ role: 'user', content: 'hi' }]);

    const { config } = mockGenerateContent.mock.calls[0][0] as {
      config: { httpOptions?: { timeout?: number } };
    };

    expect(config.httpOptions).toBeDefined();
    expect(typeof config.httpOptions?.timeout).toBe('number');
    expect(config.httpOptions?.timeout).toBeGreaterThan(0);
  });

  // (e) ─────────────────────────────────────────────────────────────────────
  it('(e) constructor throws when GEMINI_LOCATION is "global"', () => {
    const original = process.env.GEMINI_LOCATION;
    process.env.GEMINI_LOCATION = 'global';

    let caughtError: unknown;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { default: GeminiServiceFresh } = require('../services/GeminiService') as {
        default: new () => GeminiService;
      };
      try {
        new GeminiServiceFresh();
      } catch (err) {
        caughtError = err;
      }
    });

    // Restore before asserting so failures don't pollute other tests
    if (original !== undefined) {
      process.env.GEMINI_LOCATION = original;
    } else {
      delete process.env.GEMINI_LOCATION;
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect((caughtError as Error).message).toMatch(/LGPD/);
  });
});
