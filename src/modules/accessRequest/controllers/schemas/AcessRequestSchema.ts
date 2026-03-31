import { array, boolean, mixed, object, string } from "yup";
import { AcessRequestType } from "../../models/AccessRequest";

const guestSchema = object({
    name: string().min(2).required(),
    document: string().optional(),
});

export const createAcessRequestSchema = object({
    tenantId: string().uuid().required(),
    residentId: string().uuid().required(),
    condominiumId: string().uuid().required(),
    actionId: string().uuid().optional(),
    type: mixed<AcessRequestType>()
        .oneOf(['VISITOR', 'SERVICE_PROVIDER', 'GUEST_LIST', 'REAL_ESTATE_AGENT'])
        .required(),
    scheduledAt: string().required(),
    scheduledEndAt: string().optional(),
    allowReentry: boolean().optional(),
    guests: array(guestSchema).min(1, "At least one guest is required").required(),
});

export const updateAcessRequestSchema = object({
    status: mixed<'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'>()
        .oneOf(['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED'])
        .optional(),
    situatorRef: string().optional(),
    scheduledAt: string().optional(),
    scheduledEndAt: string().optional(),
    allowReentry: boolean().optional(),
});
