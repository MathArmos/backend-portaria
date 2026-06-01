import { CondominiumRules, CreateCondominiumRulesDTO, UpdateCondominiumRulesDTO } from "../../models/CondominiumRules";
import { ICondominiumRulesRepository } from "../ICondominiumRules";

class InMemoryCondominiumRulesRepository implements ICondominiumRulesRepository {
    public storage: CondominiumRules[] = [];

    async create(data: CreateCondominiumRulesDTO): Promise<CondominiumRules> {

        const condominiumRules: CondominiumRules = {
            id: crypto.randomUUID(),
            ...data,
            requiresVisitorDocument: data.requiresVisitorDocument ?? false,
            requiresProviderDocument: data.requiresProviderDocument ?? true,
            allowsRemoteAuthorization: data.allowsRemoteAuthorization ?? true,
            maxSimultaneousVisitors: data.maxSimultaneousVisitors ?? null,
            customProcedures: data.customProcedures ?? null,
            faqContent: data.faqContent ?? null,
            serviceProviderHours: data.serviceProviderHours ?? null,
            realEstateAgentHours: data.realEstateAgentHours ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(condominiumRules);

        return condominiumRules;
    }

    async update(id: string, data: UpdateCondominiumRulesDTO): Promise<CondominiumRules> {
        const index = this.storage.findIndex((item) => item.id === id);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async delete(id: string): Promise<void> {
        this.storage = this.storage.filter((item) => item.id !== id);
    }

    async findByCondominiumId(condominiumId: string, tenantId: string): Promise<CondominiumRules | null> {
        return this.storage.find((item) => item.condominiumId === condominiumId && item.tenantId === tenantId) || null;
    }
}

export default InMemoryCondominiumRulesRepository;