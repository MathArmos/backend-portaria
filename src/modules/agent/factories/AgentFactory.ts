import { residentService } from '../../resident/factories/ResidentFactory';
import { condominiumService, condominiumRulesService } from '../../condominium/factories/CondominiumFactories';
import { sessionService } from '../../session/factories/SessionFactory';
import { messageService } from '../../message/factories/MessageFactory';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import MetaSenderService from '../../whatsapp/services/MetaSenderService';
import SystemPromptBuilder from '../services/SystemPromptBuilder';
import ConversationService from '../services/ConversationService';

const situatorRepository = makeSituatorRepository();
const metaSenderService = new MetaSenderService();
const systemPromptBuilder = new SystemPromptBuilder();

// ILLMService is not implemented yet — Fase 3 (LLM integration) pending.
// Replace this stub with a concrete LLMService once the SDK is installed.
const llmServiceStub = {
  chat: async (_systemPrompt: string, _messages: unknown[]): Promise<never> => {
    throw new Error('[AgentFactory] LLMService not implemented — Fase 3 (LLM integration) pending.');
  },
};

const conversationService = new ConversationService(
  residentService,
  condominiumService,
  condominiumRulesService,
  situatorRepository,
  sessionService,
  messageService,
  metaSenderService,
  systemPromptBuilder,
  llmServiceStub,
);

export { conversationService };
