import { Prisma, PrismaClient } from '@prisma/client';
import {
    VisitorPreregistration,
    VisitorPreregistrationType,
    CreateVisitorPreregistrationDTO,
} from '../../models/VisitorPreregistration';
import { IVisitorPreregistrationRepository } from '../IVisitorPreregistrationRepository';

class PrismaVisitorPreregistrationRepository implements IVisitorPreregistrationRepository {

    constructor(private prisma: PrismaClient) {}

    private map(raw: {
        id: string;
        tenantId: string;
        condominiumId: string;
        residentId: string;
        situatorPersonId: number;
        name: string;
        type: string;
        document: string | null;
        phone: string | null;
        createdAt: Date;
    }): VisitorPreregistration {

        return {
            id: raw.id,
            tenantId: raw.tenantId,
            condominiumId: raw.condominiumId,
            residentId: raw.residentId,
            situatorPersonId: raw.situatorPersonId,
            name: raw.name,
            type: raw.type as VisitorPreregistrationType,
            document: raw.document ?? undefined,
            phone: raw.phone ?? undefined,
            createdAt: raw.createdAt,
        };
    }

    async create(data: CreateVisitorPreregistrationDTO): Promise<VisitorPreregistration> {
        try {

            const result = await this.prisma.visitorPreregistration.create({
                data: {
                    tenantId: data.tenantId,
                    condominiumId: data.condominiumId,
                    residentId: data.residentId,
                    situatorPersonId: data.situatorPersonId,
                    name: data.name,
                    type: data.type,
                    document: data.document ?? null,
                    phone: data.phone ?? null,
                },
            });

            return this.map(result);
        } catch (error) {

            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new Error('VisitorPreregistration with this situatorPersonId already exists for this tenant');
            }

            throw error;
        }
    }

    async findById(tenantId: string, id: string): Promise<VisitorPreregistration | null> {

        const result = await this.prisma.visitorPreregistration.findFirst({
            where: { id, tenantId },
        });

        return result ? this.map(result) : null;
    }

    async findByResidentId(tenantId: string, residentId: string): Promise<VisitorPreregistration[]> {

        const results = await this.prisma.visitorPreregistration.findMany({
            where: { tenantId, residentId },
            orderBy: { createdAt: 'desc' },
        });

        return results.map((r) => this.map(r));
    }

    async findBySituatorPersonId(
        tenantId: string,
        situatorPersonId: number,
    ): Promise<VisitorPreregistration | null> {

        const result = await this.prisma.visitorPreregistration.findUnique({
            where: { tenantId_situatorPersonId: { tenantId, situatorPersonId } },
        });

        return result ? this.map(result) : null;
    }
}

export default PrismaVisitorPreregistrationRepository;
