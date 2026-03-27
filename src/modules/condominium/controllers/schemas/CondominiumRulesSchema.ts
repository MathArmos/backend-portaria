import { object, string, boolean, number } from "yup";

export const createCondominiumRulesSchema = object({
    condominiumId: string().required(),
    tenantId: string().required(),
    requiresVisitorDocument: boolean().required(),
    allowsVisitorOnWeekend: boolean().required(),
    visitorCheckInTime: string().required(),
    visitorCheckOutTime: string().required(),
    requiresProviderDocument: boolean().required(),
    allowsProviderOnWeekend: boolean().required(),
    providerCheckInTime: string().required(),
    providerCheckOutTime: string().required(),
    allowsRemoteAuthorization: boolean().required(),
    maxSimultaneousVisitors: number().nullable().optional(),
    customProcedures: string().nullable().optional(),
});

export const updateCondominiumRulesSchema = object({
    requiresVisitorDocument: boolean().optional(),
    allowsVisitorOnWeekend: boolean().optional(),
    visitorCheckInTime: string().optional(),
    visitorCheckOutTime: string().optional(),
    requiresProviderDocument: boolean().optional(),
    allowsProviderOnWeekend: boolean().optional(),
    providerCheckInTime: string().optional(),
    providerCheckOutTime: string().optional(),
    allowsRemoteAuthorization: boolean().optional(),
    maxSimultaneousVisitors: number().nullable().optional(),
    customProcedures: string().nullable().optional(),
});
