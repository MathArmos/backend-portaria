import { PrismaClient } from '@prisma/client';
import { Device, CreateDeviceRepositoryDTO, UpdateDeviceDTO } from '../../models/Device';
import { IDeviceRepository } from '../IDeviceRepository';

export class PrismaDeviceRepository implements IDeviceRepository {

    constructor(private prisma: PrismaClient) {}

    async create(data: CreateDeviceRepositoryDTO): Promise<Device> {

        return this.prisma.device.create({ data }) as unknown as Device;
    }

    async findById(id: string, tenantId: string): Promise<Device | null> {

        return this.prisma.device.findFirst({ where: { id, tenantId } }) as unknown as Device | null;
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<Device[]> {

        return this.prisma.device.findMany({ where: { residentId, tenantId } }) as unknown as Device[];
    }

    async findByApartmentId(apartmentId: string, tenantId: string): Promise<Device[]> {

        return this.prisma.device.findMany({ where: { apartmentId, tenantId } }) as unknown as Device[];
    }

    async findBySerial(serial: string, tenantId: string): Promise<Device | null> {

        return this.prisma.device.findFirst({ where: { serial, tenantId } }) as unknown as Device | null;
    }

    async update(id: string, tenantId: string, data: UpdateDeviceDTO): Promise<Device> {

        return this.prisma.device.update({
            where: { id, tenantId },
            data,
        }) as unknown as Device;
    }

    async findAll(tenantId: string): Promise<Device[]> {

        return this.prisma.device.findMany({ where: { tenantId } }) as unknown as Device[];
    }
}
