import { Condominium, CreateCondominiumDTO, UpdateCondominiumDTO } from "../models/Condominium";
import { ICondominiumRepository } from "../repositories/ICondominium";

class CondominiumService {

    constructor(private repository: ICondominiumRepository) {

    }

    async create(data: CreateCondominiumDTO): Promise<Condominium> {

        const existingName = await this.repository.findByName(data.tenantId, data.name);

        if (existingName) {
            throw new Error("Condominium already exists");
        }

        const condominium = await this.repository.create(data);

        return condominium;
    }

    async update(id: string, data: UpdateCondominiumDTO): Promise<Condominium> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Condominium not found');
        }

        return this.repository.update(id, data);
    }

    async delete(id: string): Promise<void> {

        const existing = await this.repository.findById(id);

        if (!existing) {
            throw new Error('Condominium not found');
        }

        return this.repository.delete(id);
    }

    async findById(id: string): Promise<Condominium> {

        const condominium = await this.repository.findById(id);

        if (!condominium) {
            throw new Error('Condominium not found');
        }

        return condominium;

    }

    async findAll(tenantId: string): Promise<Condominium[]> {
        return this.repository.findAll(tenantId);
    }

}

export default CondominiumService;





