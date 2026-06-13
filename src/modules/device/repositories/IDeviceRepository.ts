import { Device, CreateDeviceRepositoryDTO, UpdateDeviceDTO } from '../models/Device';

export interface IDeviceRepository {
    create(data: CreateDeviceRepositoryDTO): Promise<Device>;
    findById(id: string, tenantId: string): Promise<Device | null>;
    findByResidentId(residentId: string, tenantId: string): Promise<Device[]>;
    findByApartmentId(apartmentId: string, tenantId: string): Promise<Device[]>;
    findBySerial(serial: string, tenantId: string): Promise<Device | null>;
    update(id: string, tenantId: string, data: UpdateDeviceDTO): Promise<Device>;
    findAll(tenantId: string): Promise<Device[]>;
}
