import { object, string, boolean, number } from "yup";

export const createCondominiumRulesSchema = object({
    condominiumId: string().required(),
    requiresVisitorDocument: boolean().required(),
    requiresProviderDocument: boolean().required(),
    allowsRemoteAuthorization: boolean().required(),
    maxSimultaneousVisitors: number().nullable().optional(),
    customProcedures: string().nullable().optional(),
    faqContent: string().nullable().optional(),
    serviceProviderHours: object().nullable().optional(),
    realEstateAgentHours: object().nullable().optional(),
}).strict(true).noUnknown(true);

export const updateCondominiumRulesSchema = object({
    requiresVisitorDocument: boolean().optional(),
    requiresProviderDocument: boolean().optional(),
    allowsRemoteAuthorization: boolean().optional(),
    maxSimultaneousVisitors: number().nullable().optional(),
    customProcedures: string().nullable().optional(),
    faqContent: string().nullable().optional(),
    serviceProviderHours: object().nullable().optional(),
    realEstateAgentHours: object().nullable().optional(),
}).strict(true).noUnknown(true);
