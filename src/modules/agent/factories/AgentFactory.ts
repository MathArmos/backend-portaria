import { residentService } from '../../resident/factories/ResidentFactory';
import { condominiumService, condominiumRulesService } from '../../condominium/factories/CondominiumFactories';
import { sessionService } from '../../session/factories/SessionFactory';
import { messageService } from '../../message/factories/MessageFactory';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import MetaSenderService from '../../whatsapp/services/MetaSenderService';
import SystemPromptBuilder from '../services/SystemPromptBuilder';
import ConversationService from '../services/ConversationService';
import OpenAIService from '../services/OpenAIService';

const situatorRepository = makeSituatorRepository();
const metaSenderService = new MetaSenderService();
const systemPromptBuilder = new SystemPromptBuilder();
const llmService = new OpenAIService();

const conversationService = new ConversationService(
  residentService,
  condominiumService,
  condominiumRulesService,
  situatorRepository,
  sessionService,
  messageService,
  metaSenderService,
  systemPromptBuilder,
  llmService,
);

export { conversationService };
