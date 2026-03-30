import { object, string, boolean } from "yup";

export const createResidentSchema = object({
    tenantId: string().uuid().required(),
    condominiumId: string().uuid().required(),
    name: string().min(3).required(),
    unit: string().trim().required(),
    phone: string().matches(/^\d+$/, "Phone must contain only digits").required(),
});

export const updateResidentSchema = object({
    name: string().min(3).optional(),
    unit: string().trim().optional(),
    phone: string().matches(/^\d+$/, "Phone must contain only digits").optional(),
    active: boolean().optional(),
});
