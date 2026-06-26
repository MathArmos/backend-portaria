import { IConversationStateStore } from '../../../../lib/conversation-state/IConversationStateStore';
import { LLMToolCall } from '../../models/AgentDTOs';
import FrequentVisitorService from '../../../frequent-visitor/services/FrequentVisitorService';
import { IVisitorPreregistrationGateway } from '../../../../shared/contracts/IVisitorPreregistrationGateway';
import { ISituatorRepository } from '../../../situator/interfaces/ISituatorRepository';
import { SituatorPersonType } from '../../../situator/models/SituatorDTOs';
import { SituatorCondominiumProcedures } from '../../../condominium/models/CondominiumProcedures';
import DeviceService from '../../../device/services/DeviceService';
import { IOccurrenceGateway } from '../../../../shared/contracts/IOccurrenceGateway';
import { SyndicRole } from '../../../syndic/models/Syndic';

export interface ToolExecutionContext {
  tenantId: string;
  residentId: string;
  condominiumId: string;
  situatorAccountId: string | null;
  sessionId: string;
  procedures: SituatorCondominiumProcedures;
  callerRole: SyndicRole | null;
  apartment: { id: string; identifier: string; block?: string } | null;
}

export interface ToolResult {
  success: boolean;
  data?: Record<string, unknown>;
  error?: string;
}

const PII_FIELDS = new Set([
  'cpf',
  'email',
  'phone',
  'document',
  'name',
  'visitorName',
  'beneficiaryName',
  'residentName',
  'whatsappJid',
]);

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

const PERSON_TYPE_MAP: Record<string, SituatorPersonType> = {
  VISITOR: SituatorPersonType.VISITOR,
  SERVICE_PROVIDER: SituatorPersonType.SERVICE_PROVIDER,
};

const VISITOR_PREREG_TYPE_MAP: Record<string, 'VISITOR' | 'SERVICE_PROVIDER'> = {
  VISITOR: 'VISITOR',
  SERVICE_PROVIDER: 'SERVICE_PROVIDER',
};

class ToolExecutorService {
  constructor(
    private frequentVisitorService: FrequentVisitorService,
    private visitorPreregistrationService: IVisitorPreregistrationGateway,
    private situatorRepository: ISituatorRepository,
    private deviceService: DeviceService,
    private occurrenceService: IOccurrenceGateway,
    private stateStore: IConversationStateStore,
  ) {}

  async execute(toolCall: LLMToolCall, context: ToolExecutionContext): Promise<ToolResult> {
    if (toolCall.name === 'preregisterVisitor') {
      return this.preregisterVisitor(toolCall.input, context);
    }

    if (toolCall.name === 'queryResidentDevice') {
      return this.queryResidentDevice(context);
    }

    if (toolCall.name === 'openControlRequest') {
      return this.openControlRequest(toolCall.input, context);
    }

    if (toolCall.name === 'openPedestrianTagRequest') {
      return this.openPedestrianTagRequest(toolCall.input, context);
    }

    if (toolCall.name === 'queryPendingRequests') {
      return this.queryPendingRequests(context);
    }

    if (toolCall.name === 'queryFrequentVisitors') {
      return this.queryFrequentVisitors(context);
    }

    if (toolCall.name === 'initiateControlRequest') {
      return this.initiateControlRequest(context);
    }

    if (toolCall.name === 'initiatePedestrianTagRequest') {
      return this.initiatePedestrianTagRequest(context);
    }

    return { success: false, error: `Unknown tool: ${toolCall.name}` };
  }

  // Pré-cadastra visitante/prestador no Situator (não libera acesso, não emite evento de entrada).
  // Quando o visitante chegar fisicamente, a portaria registra a entrada e o webhook do Situator
  // dispara a notificação ao morador (handleAccessEvent em SituatorWebhookService).
  private async preregisterVisitor(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const { visitorType, visitorName, document, phone } = input;

    if (typeof visitorType !== 'string' || typeof visitorName !== 'string') {
      return { success: false, error: 'Missing required parameters: visitorType, visitorName.' };
    }

    const personType = PERSON_TYPE_MAP[visitorType];
    const preregType = VISITOR_PREREG_TYPE_MAP[visitorType];

    if (personType === undefined || preregType === undefined) {
      return { success: false, error: `Invalid visitorType: ${visitorType}.` };
    }

    if (visitorName.trim().length === 0 || visitorName.length > 120) {
      return {
        success: false,
        error: 'Invalid visitorName: must be a non-empty string up to 120 characters.',
      };
    }

    const docValue =
      typeof document === 'string' && document.trim().length > 0 ? document.trim() : null;
    const phoneValue = typeof phone === 'string' && phone.trim().length > 0 ? phone.trim() : null;

    const { tenantId, condominiumId, residentId } = context;
    const accountId = context.situatorAccountId ?? condominiumId;
    const integrationId = `guardian:${crypto.randomUUID()}`;

    let situatorPersonId: number;

    try {
      const result = await this.situatorRepository.createPerson(tenantId, accountId, {
        name: visitorName.trim(),
        personType,
        integrationId,
        active: true,
        accessPermission: true,
        ...(phoneValue ? { phone: phoneValue } : {}),
        ...(docValue ? { cpf: docValue } : {}),
      });

      situatorPersonId = result.situatorPersonId;
    } catch (err: unknown) {
      return {
        success: false,
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      };
    }

    const preregistration = await this.visitorPreregistrationService.create({
      tenantId,
      condominiumId,
      residentId,
      situatorPersonId,
      name: visitorName.trim(),
      type: preregType,
      document: docValue ?? undefined,
      phone: phoneValue ?? undefined,
    });

    return {
      success: true,
      data: {
        preregistrationId: preregistration.id,
        visitorName: visitorName.trim(),
        message: `Cadastro de ${visitorName.trim()} registrado. Quando chegar à portaria, você é notificado automaticamente.`,
      },
    };
  }

  // TM-003: apartmentId is no longer accepted from LLM input.
  // Device lookup is scoped to the authenticated resident via context.residentId.
  private async queryResidentDevice(context: ToolExecutionContext): Promise<ToolResult> {
    const { tenantId, residentId } = context;

    const devices = await this.deviceService.findByResidentId(residentId, tenantId);

    const apartmentData = context.apartment
      ? {
          identifier: context.apartment.identifier,
          ...(context.apartment.block ? { block: context.apartment.block } : {}),
        }
      : undefined;

    if (devices.length === 0) {
      return {
        success: true,
        data: {
          message: 'No devices registered for this resident.',
          ...(apartmentData ? { apartment: apartmentData } : {}),
        },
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
      data: {
        message: summaries.join(' '),
        ...(apartmentData ? { apartment: apartmentData } : {}),
      },
    };
  }

  private async openControlRequest(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const REQUIRED = [
      'beneficiaryName',
      'hasExistingDevice',
      'blockExisting',
      'vehicleModel',
      'vehicleBrand',
      'vehiclePlate',
      'vehicleColor',
    ] as const;

    const key = `collection:control:${context.sessionId}`;
    const ttl = parseInt(process.env.COLLECTION_TTL_SECONDS ?? '14400', 10);
    const raw = await this.stateStore.get(context.tenantId, key);
    const existing: Record<string, unknown> = raw ? JSON.parse(raw) : {};

    const merged: Record<string, unknown> = { ...existing };

    for (const field of REQUIRED) {
      if (input[field] !== undefined) {
        merged[field] = input[field];
      }
    }

    if (merged.hasExistingDevice === false && merged.blockExisting === undefined) {
      merged.blockExisting = false;
    }

    await this.stateStore.set(context.tenantId, key, JSON.stringify(merged), ttl);

    const missing = REQUIRED.filter((f) => merged[f] === undefined);

    if (missing.length > 0) {
      return {
        success: true,
        data: { complete: false, missing, collected: Object.keys(merged) },
      };
    }

    const {
      beneficiaryName,
      hasExistingDevice,
      blockExisting,
      vehicleModel,
      vehicleBrand,
      vehiclePlate,
      vehicleColor,
    } = merged;

    // V1 — typeof + maxLength
    if (
      typeof beneficiaryName !== 'string' ||
      beneficiaryName.trim().length === 0 ||
      beneficiaryName.length > 100
    ) {
      return {
        success: false,
        error: 'Invalid beneficiaryName: must be a non-empty string up to 100 characters.',
      };
    }

    if (
      typeof vehicleModel !== 'string' ||
      vehicleModel.trim().length === 0 ||
      vehicleModel.length > 60
    ) {
      return {
        success: false,
        error: 'Invalid vehicleModel: must be a non-empty string up to 60 characters.',
      };
    }

    if (
      typeof vehicleBrand !== 'string' ||
      vehicleBrand.trim().length === 0 ||
      vehicleBrand.length > 60
    ) {
      return {
        success: false,
        error: 'Invalid vehicleBrand: must be a non-empty string up to 60 characters.',
      };
    }

    if (
      typeof vehicleColor !== 'string' ||
      vehicleColor.trim().length === 0 ||
      vehicleColor.length > 30
    ) {
      return {
        success: false,
        error: 'Invalid vehicleColor: must be a non-empty string up to 30 characters.',
      };
    }

    if (typeof hasExistingDevice !== 'boolean' || typeof blockExisting !== 'boolean') {
      return {
        success: false,
        error: 'Missing or invalid required parameters for openControlRequest.',
      };
    }

    // V2 — vehiclePlate format (old ABC-1234 or Mercosul ABC1D23)
    if (typeof vehiclePlate !== 'string' || vehiclePlate.length > 10) {
      return {
        success: false,
        error: 'Invalid vehiclePlate: must be a string up to 10 characters.',
      };
    }

    const PLATE_REGEX = /^[A-Z]{3}-?\d{4}$|^[A-Z]{3}\d[A-Z\d]\d{2}$/i;

    if (!PLATE_REGEX.test(vehiclePlate.trim())) {
      return {
        success: false,
        error: 'Invalid vehiclePlate: must match Brazilian plate format (ABC-1234 or ABC1D23).',
      };
    }

    // V3 — blockExisting invariant: cannot block a device that doesn't exist
    const safeBlockExisting = hasExistingDevice ? blockExisting : false;

    const { tenantId, condominiumId, residentId } = context;

    const existingControl = await this.occurrenceService.findOpenByResident(
      residentId,
      'SOLICITACAO_CONTROLE',
      tenantId,
    );

    if (existingControl) {
      await this.stateStore.delete(context.tenantId, key);
      return {
        success: true,
        data: {
          duplicate: true,
          occurrenceId: existingControl.id,
          message: 'Solicitação já registrada e em andamento.',
        },
      };
    }

    const occurrence = await this.occurrenceService.create({
      tenantId,
      condominiumId,
      residentId,
      type: 'SOLICITACAO_CONTROLE',
      metadata: {
        beneficiaryName,
        hasExistingDevice,
        blockExisting: safeBlockExisting,
        vehicleModel,
        vehicleBrand,
        vehiclePlate: vehiclePlate.trim().toUpperCase(),
        vehicleColor,
      },
      createdBy: 'AGENT',
    });

    await this.stateStore.delete(context.tenantId, key);
    await this.stateStore.set(context.tenantId, `${key}:done`, '1', 1800);

    return {
      success: true,
      data: {
        occurrenceId: occurrence.id,
        message: 'Solicitação de controle registrada. Um operador irá processar em breve.',
      },
    };
  }

  private async openPedestrianTagRequest(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {
    const REQUIRED = ['beneficiaryName', 'hasExistingTag', 'blockExisting'] as const;

    const key = `collection:tag:${context.sessionId}`;
    const ttl = parseInt(process.env.COLLECTION_TTL_SECONDS ?? '14400', 10);
    const raw = await this.stateStore.get(context.tenantId, key);
    const existing: Record<string, unknown> = raw ? JSON.parse(raw) : {};

    const merged: Record<string, unknown> = { ...existing };

    for (const field of REQUIRED) {
      if (input[field] !== undefined) {
        merged[field] = input[field];
      }
    }

    if (merged.hasExistingTag === false && merged.blockExisting === undefined) {
      merged.blockExisting = false;
    }

    await this.stateStore.set(context.tenantId, key, JSON.stringify(merged), ttl);

    const missing = REQUIRED.filter((f) => merged[f] === undefined);

    if (missing.length > 0) {
      return {
        success: true,
        data: { complete: false, missing, collected: Object.keys(merged) },
      };
    }

    const { beneficiaryName, hasExistingTag, blockExisting } = merged;

    // V1 — typeof + maxLength
    if (
      typeof beneficiaryName !== 'string' ||
      beneficiaryName.trim().length === 0 ||
      beneficiaryName.length > 100
    ) {
      return {
        success: false,
        error: 'Invalid beneficiaryName: must be a non-empty string up to 100 characters.',
      };
    }

    if (typeof hasExistingTag !== 'boolean' || typeof blockExisting !== 'boolean') {
      return {
        success: false,
        error: 'Missing or invalid required parameters for openPedestrianTagRequest.',
      };
    }

    // V3 — blockExisting invariant
    const safeBlockExisting = hasExistingTag ? blockExisting : false;

    const { tenantId, condominiumId, residentId } = context;

    const existingTag = await this.occurrenceService.findOpenByResident(
      residentId,
      'SOLICITACAO_TAG_PEDESTRE',
      tenantId,
    );

    if (existingTag) {
      await this.stateStore.delete(context.tenantId, key);
      return {
        success: true,
        data: {
          duplicate: true,
          occurrenceId: existingTag.id,
          message: 'Solicitação já registrada e em andamento.',
        },
      };
    }

    const occurrence = await this.occurrenceService.create({
      tenantId,
      condominiumId,
      residentId,
      type: 'SOLICITACAO_TAG_PEDESTRE',
      metadata: { beneficiaryName, hasExistingTag, blockExisting: safeBlockExisting },
      createdBy: 'AGENT',
    });

    await this.stateStore.delete(context.tenantId, key);
    await this.stateStore.set(context.tenantId, `${key}:done`, '1', 1800);

    return {
      success: true,
      data: {
        occurrenceId: occurrence.id,
        message: 'Solicitação de tag pedestre registrada. Um operador irá processar em breve.',
      },
    };
  }

  private async queryPendingRequests(context: ToolExecutionContext): Promise<ToolResult> {
    const { tenantId, residentId } = context;

    const allOccurrences = await this.occurrenceService.findByResidentId(residentId, tenantId);

    const openOccurrences = allOccurrences.filter(
      (o) => o.status === 'OPEN' || o.status === 'IN_PROGRESS',
    );

    return {
      success: true,
      data: { occurrences: openOccurrences },
    };
  }

  private async queryFrequentVisitors(context: ToolExecutionContext): Promise<ToolResult> {
    const { tenantId, residentId } = context;

    const visitors = await this.frequentVisitorService.findByResidentId(residentId, tenantId);

    return {
      success: true,
      data: { visitors },
    };
  }

  private async initiateControlRequest(context: ToolExecutionContext): Promise<ToolResult> {
    const key = `collection:control:${context.sessionId}`;
    const ttl = parseInt(process.env.COLLECTION_TTL_SECONDS ?? '14400', 10);

    await this.stateStore.set(context.tenantId, key, JSON.stringify({}), ttl);

    return { success: true, data: { sent: 'control_template', bypassLLM: true } };
  }

  private async initiatePedestrianTagRequest(context: ToolExecutionContext): Promise<ToolResult> {
    const key = `collection:tag:${context.sessionId}`;
    const ttl = parseInt(process.env.COLLECTION_TTL_SECONDS ?? '14400', 10);

    await this.stateStore.set(context.tenantId, key, JSON.stringify({}), ttl);

    return { success: true, data: { sent: 'tag_template', bypassLLM: true } };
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
