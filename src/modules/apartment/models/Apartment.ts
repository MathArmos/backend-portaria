export type ApartmentType = 'APARTMENT' | 'HOUSE' | 'COMMERCIAL';

export interface Apartment {
    id: string;
    tenantId: string;
    condominiumId: string;
    identifier: string;
    block: string | null;
    floor: number | null;
    type: ApartmentType;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateApartmentDTO = Omit<Apartment, 'id' | 'active' | 'createdAt' | 'updatedAt'>;
export type UpdateApartmentDTO = Partial<Pick<Apartment, 'identifier' | 'block' | 'floor' | 'type' | 'active'>>;
