import { Redis } from 'ioredis';
import { Queue } from 'bullmq';
import { WhatsAppJobData } from '../../../lib/queues/WhatsAppQueue';
import ResidentService from '../../resident/services/ResidentService';
import CondominiumService from '../../condominium/services/CondomiumService';
import CondominiumRulesService from '../../condominium/services/CondominiumRulesService';
import { ISituatorRepository } from '../../situator/interfaces/ISituatorRepository';
import SessionService from '../../session/services/SessionService';
import MessageService from '../../message/services/MessageService';
import MetaSenderService from '../../whatsapp/services/MetaSenderService';
import SystemPromptBuilder from './SystemPromptBuilder';
import { ILLMService } from '../interfaces/ILLMService';
import { LLMMessage, LLMAssistantMessage, LLMToolResultMessage } from '../models/AgentDTOs';
import { Message } from '../../message/models/Message';
import { CondominiumRules } from '../../condominium/models/CondominiumRules';
import ToolExecutorService, { ToolExecutionContext } from './ToolExecutorService';
import { AGENT_TOOLS } from '../tools/ToolDefinitions';
import EscalationService from '../../escalation/services/EscalationService';
import { EscalationReason } from '../../escalation/models/Escalation';

const MAX_TOOL_ROUNDS = 5;
const FALLBACK_MESSAGE = 'Não consegui completar sua solicitação. Um atendente irá lhe ajudar em breve.';

class ConversationService {

  constructor(
    private residentService: ResidentService,
    private condominiumService: CondominiumService,
    private condominiumRulesService: CondominiumRulesService,
    private situatorRepository: ISituatorRepository,
    private sessionService: SessionService,
    private messageService: MessageService,
    private metaSenderService: MetaSenderService,
    private systemPromptBuilder: SystemPromptBuilder,
    private llmService: ILLMService,
    private toolExecutorService: ToolExecutorService,
    private escalationService: EscalationService,
    private redis: Redis,
    private whatsAppQueue: Queue<WhatsAppJobData>,
  ) {}

  async processMessage(job: WhatsAppJobData): Promise<void> {

    const lockKey = `lock:phone:${job.from}`;
    const lockTTL = 30;

    const acquired = await this.redis.set(lockKey, job.wamid, 'EX', lockTTL, 'NX');

    if (!acquired) {

      await this.whatsAppQueue.add(`msg:${job.wamid}`, job, { delay: 1000 });

      return;
    }

    try {

      await this.processMessageWithLock(job);
    } finally {

      await this.redis.del(lockKey);
    }
  }

  private async processMessageWithLock(job: WhatsAppJobData): Promise<void> {

    // TODO (multi-tenant): map phoneNumberId → tenantId via lookup table.
    // For now, TENANT_ID env var is used as a single-tenant simplification.
    const tenantId = process.env.TENANT_ID ?? '';

    if (!tenantId) {
      console.error('[ConversationService] TENANT_ID is not set');
      return;
    }

    if (job.type !== 'text' || !job.text) {
      console.log(`[ConversationService] Ignoring non-text message type=${job.type} wamid=${job.wamid}`);
      return;
    }

    // 1. Resolve resident
    const resident = await this.residentService.findByPhone(tenantId, job.from);

    if (!resident) {
      console.warn(`[ConversationService] Unknown resident phone=${job.from}`);
      await this.metaSenderService.sendText(
        job.from,
        'Olá! Não encontrei seu cadastro. Por favor, entre em contato com a administração do condomínio.',
      );
      return;
    }

    // 2. Resolve condominium
    const condominium = await this.condominiumService.findById(resident.condominiumId);

    // 3. Find or create active session
    let session = await this.sessionService.findActiveByPhone(tenantId, job.from);

    if (!session) {
      session = await this.sessionService.create({ tenantId, phone: job.from, residentId: resident.id });
    }

    // 4. Save incoming user message (dedup guard: MessageService.create throws on duplicate wamid)
    try {

      await this.messageService.create({
        tenantId,
        sessionId: session.id,
        wamid: job.wamid,
        role: 'USER',
        content: job.text,
        timestamp: BigInt(job.timestamp),
      });

    } catch (err: any) {

      if (err.message === 'Message with this wamid already exists.') {
        console.log(`[ConversationService] Duplicate wamid=${job.wamid} — skipping`);
        return;
      }

      throw err;
    }

    // 5. Load conversation history ordered chronologically
    const history = await this.messageService.findBySessionId(session.id);

    const llmMessages: LLMMessage[] = history
      .filter((m: Message) => m.role === 'USER' || m.role === 'ASSISTANT')
      .map((m: Message) => ({
        role: m.role === 'USER' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));

    // 6. Build system prompt
    let rules: CondominiumRules | null = null;

    try {
      rules = await this.condominiumRulesService.findByCondominiumId(resident.condominiumId);
    } catch {
      // Rules not configured — proceed without them
    }

    const procedures = await this.situatorRepository.getCondominiumProcedures(tenantId, resident.condominiumId);

    const systemPrompt = this.systemPromptBuilder.build(resident, condominium, rules, procedures);

    // 7. Tool use loop
    const toolContext: ToolExecutionContext = {
      tenantId,
      residentId: resident.id,
      condominiumId: resident.condominiumId,
      situatorAccountId: condominium?.situatorAccountId ?? null,
      sessionId: session.id,
      procedures,
    };

    const currentMessages: LLMMessage[] = [...llmMessages];

    let llmResponse = await this.llmService.chat(systemPrompt, currentMessages, AGENT_TOOLS);

    let toolRound = 0;
    let toolFailed = false;

    while (llmResponse.stopReason === 'tool_use') {

      toolRound++;

      if (toolRound > MAX_TOOL_ROUNDS) {

        await this.metaSenderService.sendText(job.from, FALLBACK_MESSAGE);
        await this.escalate(tenantId, session.id, resident.id, 'loop_limit');

        return;
      }

      const assistantToolMessage: LLMMessage = {
        role: 'assistant',
        content: null,
        toolCalls: llmResponse.toolCalls,
      };

      currentMessages.push(assistantToolMessage);

      for (const toolCall of llmResponse.toolCalls) {

        const result = await this.toolExecutorService.execute(toolCall, toolContext);

        if (!result.success) {

          toolFailed = true;
        }

        const toolResultMessage: LLMMessage = {
          role: 'tool',
          toolCallId: toolCall.id,
          content: JSON.stringify(result),
        };

        currentMessages.push(toolResultMessage);
      }

      llmResponse = await this.llmService.chat(systemPrompt, currentMessages, AGENT_TOOLS);
    }

    // 8. Guard: must have text after loop
    const assistantText = llmResponse.text;

    if (!assistantText) {

      return;
    }

    if (toolFailed) {

      await this.escalate(tenantId, session.id, resident.id, 'tool_error');
    }

    // 9. Save assistant message
    await this.messageService.create({
      tenantId,
      sessionId: session.id,
      wamid: `assistant-${crypto.randomUUID()}`,
      role: 'ASSISTANT',
      content: assistantText,
      timestamp: BigInt(Date.now()),
    });

    // 10. Send response to resident via WhatsApp
    await this.metaSenderService.sendText(job.from, assistantText);
  }

  private async escalate(tenantId: string, sessionId: string, residentId: string, reason: string): Promise<void> {

    const reasonMap: Record<string, EscalationReason> = {
      loop_limit: 'OUT_OF_FLOW',
      tool_error: 'OUT_OF_FLOW',
    };

    const escalationReason: EscalationReason = reasonMap[reason] ?? 'OUT_OF_FLOW';

    await this.escalationService.create({
      tenantId,
      sessionId,
      residentId,
      reason: escalationReason,
      contextSummary: `Escalação automática — motivo: ${reason}`,
    });
  }
}

export default ConversationService;
