import { object, string, boolean } from "yup";

export const createResidentSchema = object({
    condominiumId: string().uuid().required(),
    apartmentId: string().uuid().required(),
    name: string().min(3).required(),
    phone: string().matches(/^\d+$/, "Phone must contain only digits").required(),
}).strict(true).noUnknown(true);

export const updateResidentSchema = object({
    name: string().min(3).optional(),
    apartmentId: string().uuid().optional(),
    phone: string().matches(/^\d+$/, "Phone must contain only digits").optional(),
    active: boolean().optional(),
}).strict(true).noUnknown(true);
