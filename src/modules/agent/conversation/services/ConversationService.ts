import { Queue } from 'bullmq';
import { WhatsAppJobData } from '../../../../lib/queues/WhatsAppQueue';
import { LockContentionError } from '../../../../lib/errors/LockContentionError';
import ResidentService from '../../../resident/services/ResidentService';
import CondominiumService from '../../../condominium/services/CondomiumService';
import CondominiumRulesService from '../../../condominium/services/CondominiumRulesService';
import { DEFAULT_PROCEDURES } from '../../../condominium/services/CondominiumRulesService';
import { ISessionGateway } from '../../../../shared/contracts/ISessionGateway';
import { IMessageGateway } from '../../../../shared/contracts/IMessageGateway';
import { IMessageSender } from '../../../../shared/contracts/IMessageSender';
import SystemPromptBuilder from '../../prompt/services/SystemPromptBuilder';
import MessageDispatcherService from './MessageDispatcherService';
import { ILLMService } from '../../llm/interfaces/ILLMService';
import { IApartmentRepository } from '../../../apartment/repositories/IApartmentRepository';
import {
  LLMMessage,
  LLMAssistantMessage,
  LLMToolResultMessage,
  LLMResponse,
  MessageSequence,
  MESSAGE_SEQUENCE_JSON_SCHEMA,
} from '../../models/AgentDTOs';
import {
  PersonalityProfile,
  DEFAULT_FORMAL,
} from '../../../../shared/contracts/PersonalityProfile';
import { SituatorCondominiumProcedures } from '../../../condominium/models/CondominiumProcedures';
import logger from '../../../../lib/logger';
import { Message } from '../../../message/models/Message';
import { CondominiumRules } from '../../../condominium/models/CondominiumRules';
import { Session } from '../../../session/models/Session';
import ToolExecutorService, {
  ToolExecutionContext,
  sanitizeToolResult,
} from '../../tools/services/ToolExecutorService';
import { AGENT_TOOLS } from '../../tools/ToolDefinitions';
import { IEscalationGateway } from '../../../../shared/contracts/IEscalationGateway';
import { EscalationReason } from '../../../escalation/models/Escalation';
import SyndicService from '../../../syndic/services/SyndicService';
import { IMarkerStore } from '../../../../lib/markers/IMarkerStore';
import { IConversationStateStore } from '../../../../lib/conversation-state/IConversationStateStore';

const MAX_TOOL_ROUNDS = 5;
const MAX_HISTORY_MESSAGES = parseInt(process.env.LLM_MAX_HISTORY_MESSAGES ?? '10', 10);
// GR-7.4: bound how many times a job may be re-enqueued waiting for the per-phone
// lock before we give up and escalate, so a stuck lock can't loop forever.
const MAX_REQUEUE_ATTEMPTS = parseInt(process.env.WHATSAPP_MAX_REQUEUE_ATTEMPTS ?? '10', 10);
// RF-1: time bound for the AWAITING_FOLLOWUP review-capture window. Past this, the
// session is considered stale and is closed instead of trapping the resident in the
// "responda 1 a 5" flow indefinitely.
const REVIEW_RESPONSE_WINDOW_HOURS = parseInt(process.env.REVIEW_RESPONSE_WINDOW_HOURS ?? '24', 10);
const FALLBACK_MESSAGE =
  'Não consegui completar sua solicitação. Um atendente irá lhe ajudar em breve.';
const ESCALATION_PATTERNS = [
  /\batendente\b/i,
  /\bhumano\b/i,
  /\bpessoa\b/i,
  /falar com algu[eé]m/i,
  /quero falar/i,
];

class ConversationService {
  constructor(
    private residentService: ResidentService,
    private condominiumService: CondominiumService,
    private condominiumRulesService: CondominiumRulesService,
    private sessionService: ISessionGateway,
    private messageService: IMessageGateway,
    private metaSenderService: IMessageSender,
    private systemPromptBuilder: SystemPromptBuilder,
    private llmService: ILLMService,
    private toolExecutorService: ToolExecutorService,
    private escalationService: IEscalationGateway,
    private messageDispatcherService: MessageDispatcherService,
    private syndicService: SyndicService,
    private apartmentRepository: IApartmentRepository,
    private whatsAppQueue: Queue<WhatsAppJobData> | null,
    private markerStore: IMarkerStore,
    private stateStore: IConversationStateStore,
  ) {}

  async escalateFailedJob(job: WhatsAppJobData): Promise<void> {
    logger.warn(
      { phone: `****${job.from.slice(-4)}`, wamid: job.wamid },
      '[ConversationService] WHATSAPP_JOB_FAILED',
    );

    const tenantId = job.tenantId || (process.env.TENANT_ID ?? '');

    try {
      const session = await this.sessionService.findOpenByPhone(tenantId, job.from);

      if (session) {
        await this.escalate(job.from, tenantId, session.id, '', 'worker_failure');
      }
    } catch (err: unknown) {
      logger.error(
        { err },
        '[ConversationService] escalateFailedJob — escalate step failed, suppressed',
      );
    }

    try {
      await this.metaSenderService.sendTextOrFallback(
        job.from,
        'Tivemos um problema ao processar sua mensagem. Um atendente irá ajudá-lo em breve.',
        this.stateStore,
        tenantId,
      );
    } catch (err: unknown) {
      logger.error(
        { err },
        '[ConversationService] escalateFailedJob — sendTextOrFallback failed, suppressed',
      );
    }
  }

  async processMessage(job: WhatsAppJobData): Promise<void> {
    const lockKey = `lock:phone:${job.from}`;
    const lockTTL = 120;
    const tenantId = process.env.TENANT_ID ?? '';

    // Per-phone mutex now lives in Postgres (Marker) instead of Redis: setIfAbsent
    // is the atomic INSERT ... ON CONFLICT acquire (true = acquired, false = held).
    // Fail-open posture (DB error → acquired) matches the rest of the pipeline.
    const acquired = await this.markerStore.setIfAbsent(tenantId, lockKey, lockTTL);

    if (!acquired) {
      // Bound the requeue loop (GR-7.4): a wedged lock must not requeue forever.
      const requeueKey = `requeue:${job.wamid}`;
      const requeueAttempts = await this.markerStore.incrWithTtl(tenantId, requeueKey, 300);

      if (requeueAttempts > MAX_REQUEUE_ATTEMPTS) {
        logger.warn(
          { wamid: job.wamid, requeueAttempts },
          '[ConversationService] Lock-contention requeue limit reached — escalating',
        );

        await this.markerStore.delete(tenantId, requeueKey);
        await this.escalateFailedJob(job);

        return;
      }

      // GCR-19 — bullmq requeues via a delayed job; pubsub has no queue to re-add
      // to, so signal the push route to redeliver (429 → Pub/Sub/Cloud Tasks retry).
      // The requeueAttempts counter above bounds the loop under either transport.
      if (this.whatsAppQueue) {
        await this.whatsAppQueue.add(`msg:${job.wamid}`, job, { delay: 1000 });
      } else {
        throw new LockContentionError(job.wamid);
      }

      return;
    }

    // Lock acquired — clear any requeue counter accrued while waiting.
    await this.markerStore.delete(tenantId, `requeue:${job.wamid}`);

    // Idempotency guard (GR-6): a `replied:${wamid}` marker is set immediately
    // after the user-facing dispatch succeeds. With attempts:2, a pre-send infra
    // failure retries safely; a post-send failure short-circuits here so the
    // resident never receives a duplicate message.
    const alreadyReplied = await this.markerStore.exists(tenantId, `replied:${job.wamid}`);

    if (alreadyReplied) {
      logger.info({ wamid: job.wamid }, '[ConversationService] Job already replied — skipping');

      await this.markerStore.delete(tenantId, lockKey);

      return;
    }

    try {
      await this.processMessageWithLock(job);
    } finally {
      await this.markerStore.delete(tenantId, lockKey);
    }
  }

  private async processMessageWithLock(job: WhatsAppJobData): Promise<void> {
    // TODO (multi-tenant): map phoneNumberId → tenantId via lookup table.
    // For now, TENANT_ID env var is used as a single-tenant simplification.
    const tenantId = process.env.TENANT_ID ?? '';

    if (!tenantId) {
      logger.error('[ConversationService] TENANT_ID is not set');
      return;
    }

    if (job.type !== 'text' || !job.text) {
      logger.info(
        { type: job.type, wamid: job.wamid },
        '[ConversationService] Ignoring non-text message',
      );
      return;
    }

    // 1a. Syndic lookup — must run before resident guard
    const activeSyndics = await this.syndicService.findActiveByPhone(job.from, tenantId);

    const callerRole = activeSyndics.length > 0 ? activeSyndics[0].role : null;

    // 1. Resolve resident
    const resident = await this.residentService.findByPhone(tenantId, job.from);

    if (!resident && !callerRole) {
      logger.warn({ phone: `****${job.from.slice(-4)}` }, '[ConversationService] Unknown resident');
      await this.metaSenderService.sendText(
        job.from,
        'Olá! Não encontrei seu cadastro. Por favor, entre em contato com a administração do condomínio.',
      );
      return;
    }

    // 2. Resolve condominium
    const resolvedCondominiumId = resident?.condominiumId ?? activeSyndics[0]?.condominiumId ?? '';

    const condominium = await this.condominiumService.findById(resolvedCondominiumId, tenantId);

    // 3. Find or create session (any non-CLOSED status)
    let session = await this.sessionService.findOpenByPhone(tenantId, job.from);

    if (!session) {
      session = await this.sessionService.create({
        tenantId,
        phone: job.from,
        residentId: resident?.id ?? '',
      });
    }

    // Guard: session is under human operator control.
    // RF-3.1: a bare return drops the message silently. Emit a distinct, greppable
    // log (reason/sessionId/masked phone) so these intentional drops are observable.
    if (session.status === 'ESCALATED') {
      logger.info(
        {
          sessionId: session.id,
          phone: `****${job.from.slice(-4)}`,
          reason: 'session_escalated',
        },
        '[ConversationService] Message dropped — session under human operator control',
      );
      return;
    }

    // Guard: session is awaiting review response from resident.
    // RF-1: the review-capture window is time-bound. Within the window the message is
    // treated as a rating reply; once the window elapses the session is stale and must
    // not keep diverting every message to the review handler.
    if (session.status === 'AWAITING_FOLLOWUP') {
      const elapsedMs = Date.now() - session.updatedAt.getTime();
      const windowMs = REVIEW_RESPONSE_WINDOW_HOURS * 3600 * 1000;

      if (elapsedMs <= windowMs) {
        await this.handleReviewResponse(job, session, tenantId);
        return;
      }

      // RF-1.2: stale review — close it, drop the attempts counter, and open a fresh
      // ACTIVE session so this message falls through and is handled as a new
      // conversation (real greeting, not "responda 1 a 5").
      logger.info(
        {
          sessionId: session.id,
          phone: `****${job.from.slice(-4)}`,
          elapsedMs,
          windowHours: REVIEW_RESPONSE_WINDOW_HOURS,
          reason: 'stale_review_followup',
        },
        '[ConversationService] AWAITING_FOLLOWUP expired — closing stale session and starting fresh',
      );

      await this.sessionService.updateStatus(session.id, tenantId, 'CLOSED');
      await this.stateStore.delete(tenantId, `review:attempts:${session.id}`);

      session = await this.sessionService.create({
        tenantId,
        phone: job.from,
        residentId: resident?.id ?? '',
      });
    }

    // Guard: cancellation of active collection flow
    const CANCEL_KEYWORDS = [
      'cancela',
      'cancelar',
      'desiste',
      'desistir',
      'não quero mais',
      'deixa pra lá',
    ];
    const isCancelIntent = CANCEL_KEYWORDS.some((kw) => job.text!.toLowerCase().includes(kw));

    if (isCancelIntent) {
      const ctrlKey = `collection:control:${session.id}`;
      const tagKey = `collection:tag:${session.id}`;
      const [ctrlState, tagState] = await Promise.all([
        this.stateStore.get(tenantId, ctrlKey),
        this.stateStore.get(tenantId, tagKey),
      ]);

      if (ctrlState || tagState) {
        await Promise.all([
          this.stateStore.delete(tenantId, ctrlKey),
          this.stateStore.delete(tenantId, tagKey),
        ]);
        await this.metaSenderService.sendText(
          job.from,
          'Tudo bem! Solicitação cancelada. Posso ajudar em mais alguma coisa?',
        );

        return;
      }
    }

    // Keyword escalation — intercept before LLM
    const isKeywordEscalation = ESCALATION_PATTERNS.some((re) => re.test(job.text!));

    if (isKeywordEscalation) {
      await this.metaSenderService.sendText(
        job.from,
        'Entendido! Um atendente irá atender você em breve.',
      );
      await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'keyword');
      return;
    }

    // 4. Save incoming user message (dedup guard: MessageService.create throws on duplicate wamid)
    try {
      await this.messageService.create({
        tenantId,
        sessionId: session.id,
        wamid: job.wamid,
        role: 'USER',
        content: job.text,
        timestamp: BigInt(job.timestamp) * 1000n,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'Message with this wamid already exists.') {
        logger.info({ wamid: job.wamid }, '[ConversationService] Duplicate message — skipping');
        return;
      }

      throw err;
    }

    // Update 24h window for Meta messaging
    await this.stateStore.set(
      tenantId,
      `session:${job.from}:last_message`,
      Date.now().toString(),
      86400,
    );

    // 5. Load conversation history ordered chronologically
    const history = await this.messageService.findBySessionId(session.id);

    const llmMessages: LLMMessage[] = history
      .filter((m: Message) => m.role === 'USER' || m.role === 'ASSISTANT')
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m: Message) => ({
        role: m.role === 'USER' ? ('user' as const) : ('assistant' as const),
        content: m.role === 'USER' ? `<user_message>\n${m.content}\n</user_message>` : m.content,
      }));

    // 6. Build system prompt
    let rules: CondominiumRules | null = null;

    try {
      rules = await this.condominiumRulesService.findByCondominiumId(
        resolvedCondominiumId,
        tenantId,
      );
    } catch {
      // Rules not configured — proceed without them
    }

    let procedures: SituatorCondominiumProcedures;

    try {
      procedures = await this.condominiumRulesService.buildProceduresForPrompt(
        tenantId,
        resolvedCondominiumId,
      );
    } catch (err: unknown) {
      logger.warn(
        { err },
        '[ConversationService] buildProceduresForPrompt failed — using defaults',
      );

      procedures = DEFAULT_PROCEDURES;
    }

    const apartment = resident
      ? await this.apartmentRepository.findById(resident.apartmentId, tenantId)
      : null;

    // Resolve personality from condominium.personalityJson (fallback: DEFAULT_FORMAL)
    const personality = this.resolvePersonality(condominium?.personalityJson ?? null);

    const residentForPrompt = resident
      ? { ...resident, ...(apartment ? { apartment } : {}) }
      : null;

    const systemPrompt = this.systemPromptBuilder.build(
      residentForPrompt,
      condominium,
      rules,
      procedures,
      personality,
      callerRole,
    );

    // 7. Tool use loop
    const toolContext = {
      tenantId,
      residentId: resident?.id ?? '',
      condominiumId: resolvedCondominiumId,
      situatorAccountId: condominium?.situatorAccountId ?? null,
      sessionId: session.id,
      procedures,
      callerRole,
      apartment: apartment
        ? {
            id: apartment.id,
            identifier: apartment.identifier,
            ...(apartment.block ? { block: apartment.block } : {}),
          }
        : null,
    };

    const currentMessages: LLMMessage[] = [...llmMessages];

    // 6b. Detectar coleta pendente e injetar hint SOMENTE se o template ainda não foi enviado.
    // Se o último ASSISTANT message contém "Preencha os campos abaixo", o residente já
    // está ativamente respondendo ao formulário — não interromper o fluxo com o hint.
    const pendingControlKey = `collection:control:${session.id}`;
    const pendingTagKey = `collection:tag:${session.id}`;
    const [hasPendingControl, hasPendingTag, hasDoneControl, hasDoneTag] = await Promise.all([
      this.stateStore.exists(tenantId, pendingControlKey),
      this.stateStore.exists(tenantId, pendingTagKey),
      this.stateStore.exists(tenantId, `${pendingControlKey}:done`),
      this.stateStore.exists(tenantId, `${pendingTagKey}:done`),
    ]);

    if (hasPendingControl || hasPendingTag) {
      const lastAssistantMsg = [...llmMessages].reverse().find((m) => m.role === 'assistant');
      const templateAlreadySent = lastAssistantMsg?.content?.includes('Preencha os campos abaixo');

      if (!templateAlreadySent) {
        const type = hasPendingControl ? 'controle remoto' : 'tag pedestre';

        currentMessages.push({
          role: 'user' as const,
          content: `[SYSTEM_HINT] Há uma solicitação de ${type} em andamento mas o formulário ainda não foi enviado. Cumprimente o morador e pergunte diretamente se deseja continuar a solicitação ou cancelar.`,
        });
      } else {
        const toolName = hasPendingControl ? 'openControlRequest' : 'openPedestrianTagRequest';
        const initiatorName = hasPendingControl
          ? 'initiateControlRequest'
          : 'initiatePedestrianTagRequest';
        const type = hasPendingControl ? 'controle veicular' : 'tag pedestre';

        currentMessages.push({
          role: 'user' as const,
          content: `[SYSTEM_HINT] O formulário de ${type} já foi enviado. A mensagem do morador contém os dados. Extraia os campos e chame \`${toolName}\` agora. NÃO chame \`${initiatorName}\` — reenviaria o formulário.`,
        });
      }
    }

    if (hasDoneControl || hasDoneTag) {
      const type = hasDoneControl ? 'controle veicular' : 'tag pedestre';

      currentMessages.push({
        role: 'user' as const,
        content: `[SYSTEM_HINT] A solicitação de ${type} já foi concluída nesta sessão. Responda com uma despedida curta. NÃO repita protocolo, prazo, taxa ou detalhes da solicitação.`,
      });
    }

    let llmResponse: LLMResponse;

    try {
      llmResponse = await this.llmService.chat(systemPrompt, currentMessages, AGENT_TOOLS);
    } catch (err: unknown) {
      logger.error({ err }, '[ConversationService] LLM call failed');

      await this.metaSenderService.sendText(job.from, FALLBACK_MESSAGE);

      try {
        await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'llm_error');
      } catch (escalateErr: unknown) {
        logger.error(
          { err: escalateErr },
          '[ConversationService] escalate() also failed during LLM error',
        );
      }

      return;
    }

    let toolRound = 0;
    let toolFailed = false;
    let bypassLLM = false;
    let templateSent: 'control' | 'tag' | null = null;

    while (llmResponse.stopReason === 'tool_use') {
      toolRound++;

      if (toolRound > MAX_TOOL_ROUNDS) {
        await this.metaSenderService.sendText(job.from, FALLBACK_MESSAGE);
        await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'loop_limit');

        return;
      }

      const assistantToolMessage: LLMMessage = {
        role: 'assistant',
        content: null,
        toolCalls: llmResponse.toolCalls,
      } as LLMAssistantMessage;

      currentMessages.push(assistantToolMessage);

      for (const toolCall of llmResponse.toolCalls) {
        const result = await this.toolExecutorService.execute(toolCall, toolContext);

        if (!result.success) {
          toolFailed = true;
        }

        const toolResultMessage: LLMMessage = {
          role: 'tool',
          toolCallId: toolCall.id,
          content: JSON.stringify(sanitizeToolResult(result)),
        } as LLMToolResultMessage;

        currentMessages.push(toolResultMessage);

        if (result.data?.bypassLLM === true) {
          bypassLLM = true;
          templateSent = result.data.sent === 'control_template' ? 'control' : 'tag';
        }
      }

      if (bypassLLM) break;

      try {
        llmResponse = await this.llmService.chat(systemPrompt, currentMessages, AGENT_TOOLS);
      } catch (err: unknown) {
        logger.error({ err }, '[ConversationService] LLM call failed');

        await this.metaSenderService.sendText(job.from, FALLBACK_MESSAGE);

        try {
          await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'llm_error');
        } catch (escalateErr: unknown) {
          logger.error(
            { err: escalateErr },
            '[ConversationService] escalate() also failed during LLM error',
          );
        }

        return;
      }
    }

    if (bypassLLM && templateSent) {
      const templateText =
        templateSent === 'control'
          ? this.buildControlTemplate(apartment?.identifier ?? '', resident?.name ?? '')
          : this.buildTagTemplate(apartment?.identifier ?? '', resident?.name ?? '');

      // Send LLM text first (greeting/context the model generated alongside the tool call)
      const llmPreamble = llmResponse.text?.trim();
      if (llmPreamble) {
        await this.metaSenderService.sendText(job.from, llmPreamble);
      }

      await this.metaSenderService.sendText(job.from, templateText);

      const persistedContent = llmPreamble ? `${llmPreamble}\n\n${templateText}` : templateText;

      await this.messageService.create({
        tenantId,
        sessionId: session.id,
        wamid: `assistant-${crypto.randomUUID()}`,
        role: 'ASSISTANT',
        content: persistedContent,
        timestamp: BigInt(Date.now()),
      });

      // Mark replied immediately after the user-facing dispatch (bypass path).
      await this.markerStore.setIfAbsent(tenantId, `replied:${job.wamid}`, 86400);

      return;
    }

    // 8. Guard: must have text after loop
    const assistantText = llmResponse.text;

    if (!assistantText) {
      return;
    }

    if (toolFailed) {
      await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'tool_error');
    }

    // 9. Final LLM call with structured output (MessageSequence JSON)
    // Tools are NOT passed here: this call must return JSON, not trigger more tool calls.
    let finalResponse: LLMResponse;

    try {
      finalResponse = await this.llmService.chat(systemPrompt, currentMessages, undefined, {
        responseFormat: MESSAGE_SEQUENCE_JSON_SCHEMA,
      });
    } catch (err: unknown) {
      logger.error({ err }, '[ConversationService] LLM call failed');

      await this.metaSenderService.sendText(job.from, FALLBACK_MESSAGE);

      try {
        await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'llm_error');
      } catch (escalateErr: unknown) {
        logger.error(
          { err: escalateErr },
          '[ConversationService] escalate() also failed during LLM error',
        );
      }

      return;
    }

    const finalText = finalResponse.text;

    // 10. Parse MessageSequence (fallback + escalation on bad JSON)
    let sequence: MessageSequence;

    try {
      const parsed = JSON.parse(finalText ?? '{}') as MessageSequence;

      if (!parsed.messages?.length) {
        throw new Error('empty sequence');
      }

      // Filter out empty/whitespace-only messages (LLM may emit padding entries)
      parsed.messages = parsed.messages.filter((m) => m.text.trim().length > 0);

      if (!parsed.messages.length) {
        throw new Error('all messages empty after filtering');
      }

      sequence = parsed;
    } catch {
      sequence = { messages: [{ text: FALLBACK_MESSAGE }], awaitingConfirmation: false };

      await this.escalate(job.from, tenantId, session.id, resident?.id ?? '', 'parse_error');
    }

    // 11. Persist concatenated assistant message
    const persistedText = sequence.messages.map((m) => m.text).join('\n');

    await this.messageService.create({
      tenantId,
      sessionId: session.id,
      wamid: `assistant-${crypto.randomUUID()}`,
      role: 'ASSISTANT',
      content: persistedText,
      timestamp: BigInt(Date.now()),
    });

    // 12. Dispatch sequence via MessageDispatcherService
    await this.messageDispatcherService.dispatch({
      to: job.from,
      wamid: job.wamid,
      sequence,
      personality,
      stateStore: this.stateStore,
      tenantId,
    });

    // Mark replied immediately after the user-facing dispatch (normal path).
    await this.markerStore.setIfAbsent(tenantId, `replied:${job.wamid}`, 86400);
  }

  private buildControlTemplate(unit: string, name: string): string {
    return [
      '*Dados identificados:*',
      `• Apartamento: ${unit}`,
      `• Solicitante: ${name}`,
      '',
      '*Preencha os campos abaixo:*',
      '1. Já possui controle/tag? (sim/não)',
      '   Se sim: bloquear o anterior ou manter?',
      '2. Nome de quem usará o controle/tag:',
      '3. Modelo do veículo (ex: Civic, Gol):',
      '4. Marca (ex: Honda, Volkswagen):',
      '5. Placa:',
      '6. Cor do veículo:',
    ].join('\n');
  }

  private buildTagTemplate(unit: string, name: string): string {
    return [
      '*Dados identificados:*',
      `• Apartamento: ${unit}`,
      `• Solicitante: ${name}`,
      '',
      '*Preencha os campos abaixo:*',
      '1. Já possui tag pedestre? (sim/não)',
      '   Se sim: bloquear a anterior ou manter?',
      '2. Nome de quem usará a tag:',
    ].join('\n');
  }

  private resolvePersonality(json: unknown): PersonalityProfile {
    if (
      json !== null &&
      typeof json === 'object' &&
      'agentName' in json &&
      'tone' in json &&
      'useEmojis' in json &&
      'typingSpeedCps' in json &&
      'askBeforeAnswering' in json &&
      'maxMessagesPerResponse' in json
    ) {
      return json as PersonalityProfile;
    }

    return DEFAULT_FORMAL;
  }

  private async escalate(
    phone: string,
    tenantId: string,
    sessionId: string,
    residentId: string,
    reason: string,
  ): Promise<void> {
    const reasonMap: Record<string, EscalationReason> = {
      loop_limit: 'OUT_OF_FLOW',
      tool_error: 'OUT_OF_FLOW',
      keyword: 'OUT_OF_FLOW',
      llm_error: 'OUT_OF_FLOW',
      worker_failure: 'OUT_OF_FLOW',
    };

    const escalation = await this.escalationService.create({
      tenantId,
      sessionId,
      residentId,
      reason: reasonMap[reason] ?? 'OUT_OF_FLOW',
      contextSummary: `Escalação automática — motivo: ${reason}`,
    });

    await this.sessionService.updateStatus(sessionId, tenantId, 'ESCALATED');
  }

  private async handleReviewResponse(
    job: WhatsAppJobData,
    session: Session,
    tenantId: string,
  ): Promise<void> {
    const text = job.text?.trim() ?? '';
    const rating = parseInt(text, 10);

    if (isNaN(rating) || rating < 1 || rating > 5) {
      const attemptsKey = `review:attempts:${session.id}`;
      const prev = parseInt((await this.stateStore.get(tenantId, attemptsKey)) ?? '0', 10);
      const attempts = (isNaN(prev) ? 0 : prev) + 1;

      await this.stateStore.set(tenantId, attemptsKey, String(attempts), 86400);

      if (attempts >= 2) {
        await this.metaSenderService.sendText(
          job.from,
          'Tudo bem! Encerrando o atendimento. Obrigado!',
        );
        await this.sessionService.updateStatus(session.id, tenantId, 'CLOSED');
        await this.stateStore.delete(tenantId, attemptsKey);

        return;
      }

      await this.metaSenderService.sendText(
        job.from,
        'Por favor, responda com um número de 1 a 5.',
      );

      return;
    }

    const escalations = await this.escalationService.findBySessionId(session.id);

    const target = escalations
      .filter((e) => e.status !== 'EXPIRED')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

    if (target) {
      await this.escalationService.addReview({ escalationId: target.id, rating }, tenantId);
    }

    await this.metaSenderService.sendText(
      job.from,
      `Obrigado pela avaliação! Nota ${rating} registrada. Até a próxima.`,
    );

    await this.sessionService.updateStatus(session.id, tenantId, 'CLOSED');

    await this.stateStore.delete(tenantId, `review:attempts:${session.id}`);
  }
}

export default ConversationService;
