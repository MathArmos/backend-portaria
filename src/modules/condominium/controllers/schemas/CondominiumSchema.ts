import { object, string, boolean } from "yup";

export const createCondominiumSchema = object({
    name: string().required(),
    address: string().required(),
    active: boolean().required()
});

export const updateCondominiumSchema = object({
    name: string().optional(),
    address: string().optional(),
});

