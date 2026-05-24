import {
    VisitorPreregistration,
    CreateVisitorPreregistrationDTO,
} from '../../models/VisitorPreregistration';
import { IVisitorPreregistrationRepository } from '../IVisitorPreregistrationRepository';

export class InMemoryVisitorPreregistrationRepository implements IVisitorPreregistrationRepository {
    public storage: VisitorPreregistration[] = [];

    async create(data: CreateVisitorPreregistrationDTO): Promise<VisitorPreregistration> {

        const record: VisitorPreregistration = {
            id: crypto.randomUUID(),
            tenantId: data.tenantId,
            condominiumId: data.condominiumId,
            residentId: data.residentId,
            situatorPersonId: data.situatorPersonId,
            name: data.name,
            type: data.type,
            document: data.document,
            phone: data.phone,
            createdAt: new Date(),
        };

        this.storage.push(record);

        return record;
    }

    async findById(tenantId: string, id: string): Promise<VisitorPreregistration | null> {

        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) ?? null;
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<VisitorPreregistration[]> {

        return this.storage.filter(
            (item) => item.tenantId === tenantId && item.residentId === residentId,
        );
    }

    async findBySituatorPersonId(
        tenantId: string,
        situatorPersonId: number,
    ): Promise<VisitorPreregistration | null> {

        return (
            this.storage.find(
                (item) => item.tenantId === tenantId && item.situatorPersonId === situatorPersonId,
            ) ?? null
        );
    }
}
