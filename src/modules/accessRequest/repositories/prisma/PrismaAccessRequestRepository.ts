import { PrismaClient } from '@prisma/client';
import { AccessRequest, AccessRequestStatus, CreateAccessRequestRepositoryDTO, UpdateAccessRequestDTO } from '../../models/AccessRequest';
import { IAccessRequestRepository } from '../IAccessRequestRepository';

export class PrismaAccessRequestRepository implements IAccessRequestRepository {
    constructor(private prisma: PrismaClient) {}

    async create(data: CreateAccessRequestRepositoryDTO): Promise<AccessRequest> {

        const { guests, ...accessRequestData } = data;

        const result = await this.prisma.accessRequest.create({
            data: {
                ...accessRequestData,
                guests: {
                    create: guests,
                },
            },
            include: { guests: true },
        });

        return result as unknown as AccessRequest;
    }

    async update(id: string, data: UpdateAccessRequestDTO): Promise<AccessRequest> {

        const result = await this.prisma.accessRequest.update({
            where: { id },
            data,
            include: { guests: true },
        });

        return result as unknown as AccessRequest;
    }

    async findById(tenantId: string, id: string): Promise<AccessRequest | null> {

        const result = await this.prisma.accessRequest.findFirst({
            where: { id, tenantId },
            include: { guests: true },
        });

        return result as unknown as AccessRequest | null;
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<AccessRequest[]> {

        const results = await this.prisma.accessRequest.findMany({
            where: { tenantId, residentId },
            include: { guests: true },
        });

        return results as unknown as AccessRequest[];
    }

    async findAll(tenantId: string): Promise<AccessRequest[]> {

        const results = await this.prisma.accessRequest.findMany({
            where: { tenantId },
            include: { guests: true },
        });

        return results as unknown as AccessRequest[];
    }

    async findByStatus(tenantId: string, status: AccessRequestStatus): Promise<AccessRequest[]> {

        const results = await this.prisma.accessRequest.findMany({
            where: { tenantId, status },
            include: { guests: true },
        });

        return results as unknown as AccessRequest[];
    }
}
