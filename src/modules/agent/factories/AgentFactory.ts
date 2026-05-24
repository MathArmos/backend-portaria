import { residentService } from '../../resident/factories/ResidentFactory';
import { condominiumService, condominiumRulesService } from '../../condominium/factories/CondominiumFactories';
import { sessionService } from '../../session/factories/SessionFactory';
import { messageService } from '../../message/factories/MessageFactory';
import { makeSituatorRepository } from '../../situator/factories/SituatorFactory';
import { frequentVisitorService } from '../../frequent-visitor/factories/FrequentVisitorFactory';
import { escalationService } from '../../escalation/factories/EscalationFactory';
import { deviceService } from '../../device/factories/DeviceFactory';
import { occurrenceService } from '../../occurrence/factories/OccurrenceFactory';
import { ticketService } from '../../ticket/factories/TicketFactory';
import { visitorPreregistrationService } from '../../visitorPreregistration/factories/VisitorPreregistrationFactory';
import { syndicService } from '../../syndic/factories/SyndicFactory';
import { apartmentRepository } from '../../apartment/factories/ApartmentFactory';
import redisConnection from '../../../lib/redis';
import whatsAppQueue from '../../../lib/queues/WhatsAppQueue';
import MetaSenderService from '../../whatsapp/services/MetaSenderService';
import SystemPromptBuilder from '../services/SystemPromptBuilder';
import MessageDispatcherService from '../services/MessageDispatcherService';
import ConversationService from '../services/ConversationService';
import OpenAIService from '../services/OpenAIService';
import ToolExecutorService from '../services/ToolExecutorService';

const situatorRepository = makeSituatorRepository();
const metaSenderService = new MetaSenderService();
const systemPromptBuilder = new SystemPromptBuilder();
const llmService = new OpenAIService();
const messageDispatcherService = new MessageDispatcherService(metaSenderService);
const toolExecutorService = new ToolExecutorService(
  frequentVisitorService,
  visitorPreregistrationService,
  situatorRepository,
  deviceService,
  occurrenceService,
  ticketService,
  redisConnection,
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
);

export { conversationService };
