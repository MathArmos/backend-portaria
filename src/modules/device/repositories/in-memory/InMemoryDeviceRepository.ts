import { Device, CreateDeviceRepositoryDTO, UpdateDeviceDTO } from '../../models/Device';
import { IDeviceRepository } from '../IDeviceRepository';

class InMemoryDeviceRepository implements IDeviceRepository {
    public storage: Device[] = [];

    async create(data: CreateDeviceRepositoryDTO): Promise<Device> {

        const device: Device = {
            id: crypto.randomUUID(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        this.storage.push(device);

        return device;
    }

    async findById(id: string, tenantId: string): Promise<Device | null> {

        return this.storage.find((item) => item.id === id && item.tenantId === tenantId) ?? null;
    }

    async findByResidentId(residentId: string, tenantId: string): Promise<Device[]> {

        return this.storage.filter((item) => item.residentId === residentId && item.tenantId === tenantId);
    }

    async findByApartmentId(apartmentId: string, tenantId: string): Promise<Device[]> {

        return this.storage.filter((item) => item.apartmentId === apartmentId && item.tenantId === tenantId);
    }

    async findBySerial(serial: string, tenantId: string): Promise<Device | null> {

        return this.storage.find((item) => item.serial === serial && item.tenantId === tenantId) ?? null;
    }

    async update(id: string, tenantId: string, data: UpdateDeviceDTO): Promise<Device> {

        const index = this.storage.findIndex((item) => item.id === id && item.tenantId === tenantId);

        this.storage[index] = { ...this.storage[index], ...data, updatedAt: new Date() };

        return this.storage[index];
    }

    async findAll(tenantId: string): Promise<Device[]> {

        return this.storage.filter((item) => item.tenantId === tenantId);
    }
}

export default InMemoryDeviceRepository;
