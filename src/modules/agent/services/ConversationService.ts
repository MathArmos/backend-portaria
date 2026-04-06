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
import { LLMMessage } from '../models/AgentDTOs';
import { Message } from '../../message/models/Message';
import { CondominiumRules } from '../../condominium/models/CondominiumRules';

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
  ) {}

  async processMessage(job: WhatsAppJobData): Promise<void> {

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
        role: m.role === 'USER' ? 'user' : 'assistant',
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

    // 7. Call LLM — implementation provided by Fase 3 (LLMService)
    const llmResponse = await this.llmService.chat(systemPrompt, llmMessages);

    // 8. For this phase: handle only end_turn (no tool_use loop — Fase 4)
    if (llmResponse.stopReason !== 'end_turn' || !llmResponse.text) {
      console.warn(`[ConversationService] Unexpected stop_reason=${llmResponse.stopReason} — tool_use loop pending (Fase 4)`);
      return;
    }

    const assistantText = llmResponse.text;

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
}

export default ConversationService;
