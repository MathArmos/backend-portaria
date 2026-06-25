import { residentService } from '../../resident/factories/ResidentFactory';
import {
  condominiumService,
  condominiumRulesService,
} from '../../condominium/factories/CondominiumFactories';
import { sessionService } from '../../session/factories/SessionFactory';
import { messageService } from '../../message/factories/MessageFactory';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import { frequentVisitorService } from '../../frequent-visitor/factories/FrequentVisitorFactory';
import { escalationService } from '../../escalation/factories/EscalationFactory';
import { deviceService } from '../../device/factories/DeviceFactory';
import { occurrenceService } from '../../occurrence/factories/OccurrenceFactory';
import { visitorPreregistrationService } from '../../visitorPreregistration/factories/VisitorPreregistrationFactory';
import { syndicService } from '../../syndic/factories/SyndicFactory';
import { apartmentRepository } from '../../apartment/factories/ApartmentFactory';
import redisConnection from '../../../lib/redis';
import whatsAppQueue from '../../../lib/queues/WhatsAppQueue';
import { PrismaMarkerStore } from '../../../lib/markers/PrismaMarkerStore';
import { PrismaConversationStateStore } from '../../../lib/conversation-state/PrismaConversationStateStore';
import { prisma } from '../../../database/prisma';
import MetaSenderService from '../../whatsapp/services/MetaSenderService';
import SystemPromptBuilder from '../prompt/services/SystemPromptBuilder';
import MessageDispatcherService from '../conversation/services/MessageDispatcherService';
import ConversationService from '../conversation/services/ConversationService';
import GeminiService from '../llm/services/GeminiService';
import ToolExecutorService from '../tools/services/ToolExecutorService';

const situatorRepository = makeSituatorRepository();
const metaSenderService = new MetaSenderService();
const systemPromptBuilder = new SystemPromptBuilder();
const llmService = new GeminiService();
const messageDispatcherService = new MessageDispatcherService(metaSenderService);
const conversationStateStore = new PrismaConversationStateStore(prisma);
const toolExecutorService = new ToolExecutorService(
  frequentVisitorService,
  visitorPreregistrationService,
  situatorRepository,
  deviceService,
  occurrenceService,
  conversationStateStore,
);

const conversationService = new ConversationService(
  residentService,
  condominiumService,
  condominiumRulesService,
  sessionService,
  messageService,
  metaSenderService,
  systemPromptBuilder,
  llmService,
  toolExecutorService,
  escalationService,
  messageDispatcherService,
  syndicService,
  apartmentRepository,
  redisConnection,
  whatsAppQueue,
  new PrismaMarkerStore(prisma),
  conversationStateStore,
);

export { conversationService };
