import { LLMToolCall } from '../models/AgentDTOs';
import { prisma } from '../../../database/prisma';
import FrequentVisitorService from '../../frequent-visitor/services/FrequentVisitorService';
import { ISituatorRepository } from '../../situator/interfaces/ISituatorRepository';
import { RegisterAccessResult, SituatorCondominiumProcedures, SituatorPersonType } from '../../situator/models/SituatorDTOs';
import DeviceService from '../../device/services/DeviceService';
import OccurrenceService from '../../occurrence/services/OccurrenceService';
import TicketService from '../../ticket/services/TicketService';
import { SyndicRole } from '../../syndic/models/Syndic';

export interface ToolExecutionContext {
  tenantId: string;
  residentId: string;
  condominiumId: string;
  situatorAccountId: string | null;
  sessionId: string;
  procedures: SituatorCondominiumProcedures;
  callerRole: SyndicRole | null;
}

export interface ToolResult {
  success: boolean;
  data?: Record<string, unknown>;
  error?: string;
}

const PII_FIELDS = new Set(['cpf', 'email', 'phone', 'document']);

export function sanitizeToolResult(value: unknown): unknown {

  if (Array.isArray(value)) {
    return value.map(sanitizeToolResult);
  }

  if (value !== null && typeof value === 'object') {

    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !PII_FIELDS.has(key))
        .map(([key, val]) => [key, sanitizeToolResult(val)]),
    );
  }

  return value;
}

const EVENT_CODE_MAP: Record<string, string> = {
  VISITOR: 'VISITOR_ENTRY',
  SERVICE_PROVIDER: 'SERVICE_PROVIDER_ENTRY',
  GUEST_LIST: 'FREQUENT_VISITOR_ENTRY',
  REAL_ESTATE_AGENT: 'REAL_ESTATE_AGENT_ENTRY',
};

class ToolExecutorService {

  constructor(
    private frequentVisitorService: FrequentVisitorService,
    private situatorRepository: ISituatorRepository,
    private deviceService: DeviceService,
    private occurrenceService: OccurrenceService,
    private ticketService: TicketService,
  ) {}

  async execute(toolCall: LLMToolCall, context: ToolExecutionContext): Promise<ToolResult> {

    if (toolCall.name === 'registerAccess') {
      return this.registerAccess(toolCall.input, context);
    }

    if (toolCall.name === 'registerFrequentVisitor') {
      return this.registerFrequentVisitor(toolCall.input, context);
    }

    if (toolCall.name === 'queryResidentDevice') {
      return this.queryResidentDevice(context);
    }

    if (toolCall.name === 'openTagRequestOccurrence') {
      return this.openTagRequestOccurrence(toolCall.input, context);
    }

    if (toolCall.name === 'queryPendingRequests') {
      return this.queryPendingRequests(context);
    }

    if (toolCall.name === 'queryFrequentVisitors') {
      return this.queryFrequentVisitors(context);
    }

    return { success: false, error: `Unknown tool: ${toolCall.name}` };
  }

  private async registerAccess(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { visitorType, visitorName, unit, document } = input;

    if (
      typeof visitorType !== 'string' ||
      typeof visitorName !== 'string' ||
      typeof unit !== 'string'
    ) {
      return { success: false, error: 'Missing required parameters: visitorType, visitorName, unit.' };
    }

    const { procedures, tenantId, condominiumId, residentId } = context;

    if (visitorType === 'SERVICE_PROVIDER') {
      const hourError = this.checkAllowedHours(procedures.serviceProviderAllowedHours, 'Service providers');
      if (hourError) {
        return { success: false, error: hourError };
      }
    }

    if (visitorType === 'REAL_ESTATE_AGENT') {
      const hourError = this.checkAllowedHours(procedures.realEstateAgentAllowedHours, 'Real estate agents');
      if (hourError) {
        return { success: false, error: hourError };
      }
    }

    if (visitorType === 'GUEST_LIST') {

      const visitors = await this.frequentVisitorService.findByResidentId(residentId, tenantId);
      const normalized = visitorName.toLowerCase();
      const found = visitors.some(
        (fv) =>
          fv.name.toLowerCase() === normalized ||
          (fv.alias !== null && fv.alias !== undefined && fv.alias.toLowerCase() === normalized),
      );

      if (!found) {
        return {
          success: false,
          error: `"${visitorName}" is not in the resident's frequent visitor list.`,
        };
      }
    }

    const eventCode = EVENT_CODE_MAP[visitorType];

    let result: RegisterAccessResult;

    try {

      result = await this.situatorRepository.registerAccess(tenantId, {
        condominiumAccountId: context.situatorAccountId ?? condominiumId,
        eventCode,
        message: `Entry of ${visitorName} authorized by resident — unit ${unit}.`,
        description: document ? `Document: ${document}` : undefined,
      });
    } catch (err: unknown) {

      return { success: false, error: 'Serviço temporariamente indisponível. Tente novamente em instantes.' };
    }

    await prisma.action.create({
      data: {
        tenantId: context.tenantId,
        sessionId: context.sessionId,
        type: 'REGISTER_ACCESS',
        payload: { visitorType, visitorName, unit, document: document ?? null },
        status: 'EXECUTED',
        executedAt: new Date(),
      },
    });

    return {
      success: true,
      data: {
        situatorRef: result.situatorRef,
        message: `Access for ${visitorName} registered successfully.`,
      },
    };
  }

  private async registerFrequentVisitor(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { name, alias, phone, document } = input;

    if (typeof name !== 'string') {
      return { success: false, error: 'Missing required parameter: name.' };
    }

    const { tenantId, residentId, condominiumId } = context;

    const fv = await this.frequentVisitorService.upsertByName({
      tenantId,
      residentId,
      name,
      alias: typeof alias === 'string' ? alias : undefined,
      phone: typeof phone === 'string' ? phone : undefined,
      document: typeof document === 'string' ? document : undefined,
    });

    try {

      await this.situatorRepository.createPerson(tenantId, context.situatorAccountId ?? condominiumId, {
        name,
        personType: SituatorPersonType.VISITOR,
        integrationId: fv.id,
        active: true,
        accessPermission: true,
        phone: typeof phone === 'string' ? phone : undefined,
        cpf: typeof document === 'string' ? document : undefined,
      });
    } catch (err: unknown) {

      return { success: false, error: 'Serviço temporariamente indisponível. Tente novamente em instantes.' };
    }

    return {
      success: true,
      data: { message: `${name} registered as frequent visitor successfully.` },
    };
  }

  // TM-003: apartmentId is no longer accepted from LLM input.
  // Device lookup is scoped to the authenticated resident via context.residentId.
  private async queryResidentDevice(
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { tenantId, residentId } = context;

    const devices = await this.deviceService.findByResidentId(residentId, tenantId);

    if (devices.length === 0) {
      return {
        success: true,
        data: { message: 'No devices registered for this resident.' },
      };
    }

    const now = new Date();
    const summaries: string[] = [];
    let shouldEscalate = false;

    for (const device of devices) {

      const label = `${device.type} (serial: ${device.serial})`;

      if (device.status === 'ACTIVE') {
        summaries.push(`${label}: active and working.`);
        continue;
      }

      if (device.status === 'BLOCKED') {
        shouldEscalate = true;
        summaries.push(`${label}: blocked — requires team attention.`);
        continue;
      }

      if (device.estimatedDeliveryAt < now && device.status !== 'DELIVERED') {
        shouldEscalate = true;
        summaries.push(`${label}: delivery deadline exceeded — requires team attention.`);
        continue;
      }

      const deliveryDate = device.estimatedDeliveryAt.toLocaleDateString('pt-BR');
      summaries.push(`${label}: in transit, estimated delivery on ${deliveryDate}.`);
    }

    if (shouldEscalate) {
      return {
        success: false,
        error: summaries.join(' '),
      };
    }

    return {
      success: true,
      data: { message: summaries.join(' ') },
    };
  }

  private async openTagRequestOccurrence(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { reason } = input;

    if (typeof reason !== 'string' || reason.trim().length < 5) {
      return { success: false, error: 'Required parameter missing or too short: reason (minimum 5 characters).' };
    }

    const { tenantId, condominiumId, residentId } = context;

    const occurrence = await this.occurrenceService.create({
      tenantId,
      condominiumId,
      residentId,
      type: 'SOLICITACAO_TAG',
      reason,
      createdBy: 'AGENT',
    });

    return {
      success: true,
      data: {
        occurrenceId: occurrence.id,
        message: 'Occurrence registered. An operator will handle it shortly.',
      },
    };
  }

  private async queryPendingRequests(
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { tenantId, residentId } = context;

    const allTickets = await this.ticketService.findByResidentId(tenantId, residentId);

    const CLOSED_STATUSES = new Set(['CLOSED', 'CANCELLED', 'RESOLVED']);
    const openTickets = allTickets.filter((t) => !CLOSED_STATUSES.has(t.status));

    return {
      success: true,
      data: { tickets: openTickets },
    };
  }

  private async queryFrequentVisitors(
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { tenantId, residentId } = context;

    const visitors = await this.frequentVisitorService.findByResidentId(residentId, tenantId);

    return {
      success: true,
      data: { visitors },
    };
  }

  private checkAllowedHours(
    range: { start: string; end: string } | null,
    label: string,
  ): string | null {

    if (!range) {
      return null;
    }

    const now = new Date();
    const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (current < range.start || current > range.end) {
      return `${label} are only allowed from ${range.start} to ${range.end}. Current time: ${current}.`;
    }

    return null;
  }
}

export default ToolExecutorService;
