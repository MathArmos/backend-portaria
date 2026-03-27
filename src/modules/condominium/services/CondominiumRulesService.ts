import { ICondominiumRulesRepository } from "../repositories/ICondominiumRules"
import { CondominiumRules, CreateCondominiumRulesDTO, UpdateCondominiumRulesDTO } from "../models/CondominiumRules"

class CondominiumRulesService {

    constructor(private repository: ICondominiumRulesRepository) {

    }

    async create(data: CreateCondominiumRulesDTO): Promise<CondominiumRules> {

        const existingCondominium = await this.repository.findByCondominiumId(data.condominiumId);

        if (existingCondominium) {
            throw new Error('Rules already exist for this condominium');
        }

        const condominium = await this.repository.create(data);

        return condominium;
    }

    async update(condominiumId: string, data: UpdateCondominiumRulesDTO): Promise<CondominiumRules> {

        const existing = await this.repository.findByCondominiumId(condominiumId);

        if (!existing) {
            throw new Error('Condominium rules not found');
        }

        return this.repository.update(existing.id, data);
    }

    async delete(condominiumId: string): Promise<void> {

        const existing = await this.repository.findByCondominiumId(condominiumId);

        if (!existing) {
            throw new Error('Condominium rules not found');
        }

        return this.repository.delete(existing.id);
    }

    async findByCondominiumId(condominiumId: string): Promise<CondominiumRules> {

        const existing = await this.repository.findByCondominiumId(condominiumId);

        if (!existing) {
            throw new Error('Condominium not found');
        }

        return existing;
    }

}

export default CondominiumRulesService