import { boolean, mixed, number, object, string } from 'yup';
import { ApartmentType } from '../../models/Apartment';

export const createApartmentSchema = object({
    condominiumId: string().uuid().required(),
    identifier: string().trim().required(),
    block: string().trim().optional().nullable(),
    floor: number().integer().min(0).optional().nullable(),
    type: mixed<ApartmentType>().oneOf(['APARTMENT', 'HOUSE', 'COMMERCIAL']).optional(),
}).noUnknown(true).strict();

export const updateApartmentSchema = object({
    identifier: string().trim().optional(),
    block: string().trim().optional().nullable(),
    floor: number().integer().min(0).optional().nullable(),
    type: mixed<ApartmentType>().oneOf(['APARTMENT', 'HOUSE', 'COMMERCIAL']).optional(),
    active: boolean().optional(),
}).noUnknown(true).strict();
