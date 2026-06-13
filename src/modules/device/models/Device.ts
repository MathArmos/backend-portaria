export type DeviceType = 'TAG' | 'TAG_VEHICLE' | 'GATE_CONTROL';

export type DeviceStatus =
    | 'REQUESTED'
    | 'SEPARATING'
    | 'SHIPPED'
    | 'DELIVERED'
    | 'ACTIVE'
    | 'BLOCKED'
    | 'LOST'
    | 'RETURNED';

export interface Device {
    id: string;
    tenantId: string;
    condominiumId: string;
    apartmentId: string;
    residentId: string | null;
    serial: string;
    type: DeviceType;
    status: DeviceStatus;
    deliverySLADays: number;
    requestedAt: Date;
    estimatedDeliveryAt: Date;
    beneficiaryName?: string | null;
    vehiclePlate?: string | null;
    vehicleBrand?: string | null;
    vehicleModel?: string | null;
    vehicleColor?: string | null;
    createdAt: Date;
    updatedAt: Date;
    // Enrichment fields (populated by Prisma includes on read operations)
    apartment?: { identifier: string; block: string | null };
    condominium?: { name: string };
    resident?: { name: string } | null;
}

export type CreateDeviceDTO = Omit<
    Device,
    'id' | 'status' | 'requestedAt' | 'estimatedDeliveryAt' | 'createdAt' | 'updatedAt'
>;

export type CreateDeviceRepositoryDTO = CreateDeviceDTO & {
    status: DeviceStatus;
    requestedAt: Date;
    estimatedDeliveryAt: Date;
};

export type UpdateDeviceDTO = Partial<Pick<
    Device,
    | 'status'
    | 'deliverySLADays'
    | 'estimatedDeliveryAt'
    | 'residentId'
    | 'apartmentId'
    | 'beneficiaryName'
    | 'vehiclePlate'
    | 'vehicleBrand'
    | 'vehicleModel'
    | 'vehicleColor'
>>;
