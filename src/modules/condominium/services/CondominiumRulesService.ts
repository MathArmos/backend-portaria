import { ICondominiumRulesRepository } from "../repositories/ICondominiumRules"
import { ICondominiumRepository } from "../repositories/ICondominium"
import { CondominiumRules, CreateCondominiumRulesDTO, UpdateCondominiumRulesDTO } from "../models/CondominiumRules"
import { SituatorCondominiumProcedures } from "../models/CondominiumProcedures"

export const DEFAULT_PROCEDURES: SituatorCondominiumProcedures = {
    requiresVisitorDocument: false,
    requiresProviderDocument: true,
    allowsRemoteAuthorization: true,
    maxSimultaneousVisitors: null,
    customProcedures: null,
    serviceProviderAllowedHours: { start: '08:00', end: '18:00' },
    realEstateAgentAllowedHours: { start: '09:00', end: '17:00' },
};

class CondominiumRulesService {

    constructor(
        private repository: ICondominiumRulesRepository,
        private condominiumRepository: ICondominiumRepository,
    ) {

    }

    async create(data: CreateCondominiumRulesDTO): Promise<CondominiumRules> {

        const condo = await this.condominiumRepository.findById(data.condominiumId, data.tenantId);

        if (!condo) {
            throw new Error('Condominium not found');
        }

        const existingCondominium = await this.repository.findByCondominiumId(data.condominiumId, data.tenantId);

        if (existingCondominium) {
            throw new Error('Rules already exist for this condominium');
        }

        const condominium = await this.repository.create(data);

        return condominium;
    }

    async update(condominiumId: string, tenantId: string, data: UpdateCondominiumRulesDTO): Promise<CondominiumRules> {

        const existing = await this.repository.findByCondominiumId(condominiumId, tenantId);

        if (!existing) {
            throw new Error('Condominium rules not found');
        }

        return this.repository.update(existing.id, data);
    }

    async delete(condominiumId: string, tenantId: string): Promise<void> {

        const existing = await this.repository.findByCondominiumId(condominiumId, tenantId);

        if (!existing) {
            throw new Error('Condominium rules not found');
        }

        return this.repository.delete(existing.id);
    }

    async findByCondominiumId(condominiumId: string, tenantId: string): Promise<CondominiumRules> {

        const existing = await this.repository.findByCondominiumId(condominiumId, tenantId);

        if (!existing) {
            throw new Error('Condominium rules not found');
        }

        return existing;
    }

    async buildProceduresForPrompt(
        tenantId: string,
        condominiumId: string,
    ): Promise<SituatorCondominiumProcedures> {

        const rules = await this.repository.findByCondominiumId(condominiumId, tenantId);

        const isHoursShape = (v: unknown): v is { start: string; end: string } =>
            typeof v === 'object' && v !== null && 'start' in v && 'end' in v;

        return {
            requiresVisitorDocument:    rules?.requiresVisitorDocument    ?? DEFAULT_PROCEDURES.requiresVisitorDocument,
            requiresProviderDocument:   rules?.requiresProviderDocument   ?? DEFAULT_PROCEDURES.requiresProviderDocument,
            allowsRemoteAuthorization:  rules?.allowsRemoteAuthorization  ?? DEFAULT_PROCEDURES.allowsRemoteAuthorization,
            maxSimultaneousVisitors:    rules?.maxSimultaneousVisitors     ?? DEFAULT_PROCEDURES.maxSimultaneousVisitors,
            customProcedures:           rules?.customProcedures            ?? DEFAULT_PROCEDURES.customProcedures,
            serviceProviderAllowedHours: isHoursShape(rules?.serviceProviderHours)
                ? rules!.serviceProviderHours as { start: string; end: string }
                : DEFAULT_PROCEDURES.serviceProviderAllowedHours,
            realEstateAgentAllowedHours: isHoursShape(rules?.realEstateAgentHours)
                ? rules!.realEstateAgentHours as { start: string; end: string }
                : DEFAULT_PROCEDURES.realEstateAgentAllowedHours,
        };
    }

}

export default CondominiumRulesService
