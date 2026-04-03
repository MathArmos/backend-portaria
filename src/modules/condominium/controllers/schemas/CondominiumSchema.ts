import { object, string, boolean } from "yup";

export const createCondominiumSchema = object({
    tenantId: string().required(),
    name: string().required(),
    address: string().nullable().optional(),
    active: boolean().optional(),
});

export const updateCondominiumSchema = object({
    name: string().optional(),
    address: string().nullable().optional(),
    active: boolean().optional(),
});

