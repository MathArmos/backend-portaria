import { LLMToolCall } from '../models/AgentDTOs';
import FrequentVisitorService from '../../frequent-visitor/services/FrequentVisitorService';
import { ISituatorRepository } from '../../situator/interfaces/ISituatorRepository';
import { SituatorCondominiumProcedures, SituatorPersonType } from '../../situator/models/SituatorDTOs';
import DeviceService from '../../device/services/DeviceService';
import OccurrenceService from '../../occurrence/services/OccurrenceService';

export interface ToolExecutionContext {
  tenantId: string;
  residentId: string;
  condominiumId: string;
  situatorAccountId: string | null;
  sessionId: string;
  procedures: SituatorCondominiumProcedures;
}

export interface ToolResult {
  success: boolean;
  data?: Record<string, unknown>;
  error?: string;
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
  ) {}

  async execute(toolCall: LLMToolCall, context: ToolExecutionContext): Promise<ToolResult> {

    if (toolCall.name === 'registrarAcesso') {

      return this.registrarAcesso(toolCall.input, context);
    }

    if (toolCall.name === 'cadastrarVisitanteFixo') {

      return this.cadastrarVisitanteFixo(toolCall.input, context);
    }

    if (toolCall.name === 'consultarDispositivoMorador') {

      return this.consultarDispositivoMorador(toolCall.input, context);
    }

    if (toolCall.name === 'openTagRequestOccurrence') {

      return this.openTagRequestOccurrence(toolCall.input, context);
    }

    if (toolCall.name === 'executeResidentBlock') {

      return this.executeResidentBlock(toolCall.input, context);
    }

    return { success: false, error: `Unknown tool: ${toolCall.name}` };
  }

  private async registrarAcesso(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { visitorType, visitorName, unit, document } = input;

    if (
      typeof visitorType !== 'string' ||
      typeof visitorName !== 'string' ||
      typeof unit !== 'string'
    ) {

      return { success: false, error: 'Parâmetros obrigatórios ausentes: visitorType, visitorName, unit.' };
    }

    const { procedures, tenantId, condominiumId, residentId } = context;

    if (visitorType === 'SERVICE_PROVIDER') {

      const hourError = this.checkAllowedHours(procedures.serviceProviderAllowedHours, 'Prestadores');

      if (hourError) {

        return { success: false, error: hourError };
      }
    }

    if (visitorType === 'REAL_ESTATE_AGENT') {

      const hourError = this.checkAllowedHours(procedures.realEstateAgentAllowedHours, 'Corretores');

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
          error: `"${visitorName}" não está na lista de visitantes fixos do morador.`,
        };
      }
    }

    const eventCode = EVENT_CODE_MAP[visitorType];

    const result = await this.situatorRepository.registerAccess(tenantId, {
      condominiumAccountId: context.situatorAccountId ?? condominiumId,
      eventCode,
      message: `Entrada de ${visitorName} autorizada pelo morador — unidade ${unit}.`,
      description: document ? `Documento: ${document}` : undefined,
    });

    return {
      success: true,
      data: {
        situatorRef: result.situatorRef,
        message: `Acesso de ${visitorName} registrado com sucesso.`,
      },
    };
  }

  private async cadastrarVisitanteFixo(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { name, alias, phone, document } = input;

    if (typeof name !== 'string') {

      return { success: false, error: 'Parâmetro obrigatório ausente: name.' };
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

    await this.situatorRepository.createPerson(tenantId, context.situatorAccountId ?? condominiumId, {
      name,
      personType: SituatorPersonType.VISITOR,
      integrationId: fv.id,
      active: true,
      accessPermission: true,
      phone: typeof phone === 'string' ? phone : undefined,
      cpf: typeof document === 'string' ? document : undefined,
    });

    return {
      success: true,
      data: { message: `${name} cadastrado(a) como visitante fixo(a) com sucesso.` },
    };
  }

  private async consultarDispositivoMorador(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { apartmentId } = input;

    if (typeof apartmentId !== 'string') {

      return { success: false, error: 'Parâmetro obrigatório ausente: apartmentId.' };
    }

    const { tenantId } = context;

    const devices = await this.deviceService.findByApartmentId(apartmentId, tenantId);

    if (devices.length === 0) {

      return {
        success: true,
        data: { message: 'Nenhum dispositivo cadastrado para este apartamento.' },
      };
    }

    const now = new Date();
    const summaries: string[] = [];
    let shouldEscalate = false;

    for (const device of devices) {

      const label = `${device.type} (serial: ${device.serial})`;

      if (device.status === 'ACTIVE') {

        summaries.push(`${label}: ativo e funcionando.`);
        continue;
      }

      if (device.status === 'BLOCKED') {

        shouldEscalate = true;
        summaries.push(`${label}: bloqueado — requer atenção da equipe.`);
        continue;
      }

      if (device.estimatedDeliveryAt < now && device.status !== 'DELIVERED' && device.status !== 'ACTIVE') {

        shouldEscalate = true;
        summaries.push(`${label}: prazo de entrega ultrapassado — requer atenção da equipe.`);
        continue;
      }

      const deliveryDate = device.estimatedDeliveryAt.toLocaleDateString('pt-BR');
      summaries.push(`${label}: em trânsito, previsão de entrega em ${deliveryDate}.`);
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
        message: 'Ocorrência registrada. Um operador irá tratar em breve.',
      },
    };
  }

  private async executeResidentBlock(
    input: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolResult> {

    const { residentId, occurrenceId } = input;

    if (typeof residentId !== 'string' || typeof occurrenceId !== 'string') {

      return { success: false, error: 'Required parameters missing: residentId, occurrenceId.' };
    }

    const { tenantId } = context;

    const occurrence = await this.occurrenceService.findById(occurrenceId, tenantId);

    if (occurrence.type !== 'BLOQUEIO_EXCLUSAO') {

      return { success: false, error: 'Occurrence is not of type BLOQUEIO_EXCLUSAO.' };
    }

    if (occurrence.residentId !== residentId) {

      return { success: false, error: 'Occurrence does not belong to the specified resident.' };
    }

    if (occurrence.status !== 'OPEN' && occurrence.status !== 'IN_PROGRESS') {

      return { success: false, error: 'Occurrence must be OPEN or IN_PROGRESS to execute block.' };
    }

    await this.situatorRepository.deletePerson(residentId, tenantId);
    await this.occurrenceService.resolve(occurrenceId, tenantId);

    return {
      success: true,
      data: { message: 'Morador bloqueado com sucesso.' },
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

      return `${label} só são permitidos das ${range.start} às ${range.end}. Horário atual: ${current}.`;
    }

    return null;
  }
}

export default ToolExecutorService;
