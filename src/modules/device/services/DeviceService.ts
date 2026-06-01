import { CreateDeviceDTO, Device, DeviceStatus, UpdateDeviceDTO } from '../models/Device';
import { IDeviceRepository } from '../repositories/IDeviceRepository';
import { TenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidator';

class DeviceService {

    constructor(
        private repository: IDeviceRepository,
        private referenceValidator: TenantReferenceValidator,
    ) { }

    async create(data: CreateDeviceDTO): Promise<Device> {

        const existingSerial = await this.repository.findBySerial(data.serial, data.tenantId);

        if (existingSerial) {
            throw new Error('Serial number already exists for this tenant.');
        }

        await this.referenceValidator.assertReferences(
            { residentId: data.residentId, apartmentId: data.apartmentId, condominiumId: data.condominiumId },
            data.tenantId,
        );

        const requestedAt = new Date();
        const estimatedDeliveryAt = new Date(requestedAt);
        estimatedDeliveryAt.setDate(estimatedDeliveryAt.getDate() + data.deliverySLADays);

        return this.repository.create({
            ...data,
            status: 'REQUESTED',
            requestedAt,
            estimatedDeliveryAt,
        });
    }

    async findById(id: string, tenantId: string): Promise<Device> {

        const device = await this.repository.findById(id, tenantId);

        if (!device) {
            throw new Error('Device not found');
        }

        return device;
    }

    async findAll(tenantId: string): Promise<Device[]> {

        return this.repository.findAll(tenantId);
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<Device[]> {

        return this.repository.findByResidentId(residentId, tenantId);
    }

    async findByApartmentId(apartmentId: string, tenantId: string): Promise<Device[]> {

        return this.repository.findByApartmentId(apartmentId, tenantId);
    }

    async update(id: string, tenantId: string, data: UpdateDeviceDTO): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        await this.referenceValidator.assertReferences(
            { residentId: data.residentId, apartmentId: data.apartmentId },
            tenantId,
        );

        return this.repository.update(id, tenantId,data);
    }

    async activate(id: string, tenantId: string): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        if (existing.status !== 'DELIVERED') {
            throw new Error('Only DELIVERED devices can be activated');
        }

        return this.repository.update(id, tenantId,{ status: 'ACTIVE' });
    }

    async block(id: string, tenantId: string): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        if (existing.status !== 'ACTIVE') {
            throw new Error('Only ACTIVE devices can be blocked');
        }

        return this.repository.update(id, tenantId,{ status: 'BLOCKED' });
    }

    async markLost(id: string, tenantId: string): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        if (existing.status !== 'ACTIVE' && existing.status !== 'BLOCKED') {
            throw new Error('Only ACTIVE or BLOCKED devices can be marked as lost');
        }

        return this.repository.update(id, tenantId,{ status: 'LOST' });
    }

    async markReturned(id: string, tenantId: string): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        const allowedStatuses: DeviceStatus[] = ['ACTIVE', 'BLOCKED', 'LOST'];

        if (!allowedStatuses.includes(existing.status)) {
            throw new Error('Only ACTIVE, BLOCKED or LOST devices can be marked as returned');
        }

        return this.repository.update(id, tenantId,{ status: 'RETURNED' });
    }

    async advanceStatus(id: string, tenantId: string): Promise<Device> {

        const existing = await this.repository.findById(id, tenantId);

        if (!existing) {
            throw new Error('Device not found');
        }

        const cycle: Record<string, DeviceStatus> = {
            REQUESTED: 'SEPARATING',
            SEPARATING: 'SHIPPED',
            SHIPPED: 'DELIVERED',
        };

        const next = cycle[existing.status];

        if (!next) {
            throw new Error(`Cannot advance status from ${existing.status}`);
        }

        return this.repository.update(id, tenantId,{ status: next });
    }
}

export default DeviceService;
