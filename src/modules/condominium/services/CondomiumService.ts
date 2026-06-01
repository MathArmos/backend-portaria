import { Condominium, CreateCondominiumDTO, UpdateCondominiumDTO } from "../models/Condominium";
import { ICondominiumRepository } from "../repositories/ICondominium";
import { PersonalityProfile } from "../../../shared/contracts/PersonalityProfile";

export type UpdateCondominiumRequestDTO = Omit<UpdateCondominiumDTO, 'personalityJson'> & {
    personalityProfile?: PersonalityProfile;
};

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

    async update(id: string, tenantId: string, data: UpdateCondominiumRequestDTO): Promise<Condominium> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Condominium not found');
        }

        const { personalityProfile, ...rest } = data;

        const repoData: UpdateCondominiumDTO = {
            ...rest,
            ...(personalityProfile !== undefined && { personalityJson: personalityProfile }),
        };

        return this.repository.update(id, repoData);
    }

    async delete(id: string, tenantId: string): Promise<void> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Condominium not found');
        }

        return this.repository.delete(id);
    }

    async findById(id: string, tenantId: string): Promise<Condominium> {

        const condominium = await this.repository.findById(id, tenantId);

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




