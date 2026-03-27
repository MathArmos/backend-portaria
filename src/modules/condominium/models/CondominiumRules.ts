export interface CondominiumRules {
    id: string;
    tenantId: string;
    condominiumId: string;
    requiresVisitorDocument: boolean;
    allowsVisitorOnWeekend: boolean;
    visitorCheckInTime: string;
    visitorCheckOutTime: string;
    requiresProviderDocument: boolean;
    allowsProviderOnWeekend: boolean;
    providerCheckInTime: string;
    providerCheckOutTime: string;
    allowsRemoteAuthorization: boolean;
    maxSimultaneousVisitors: number | null;
    customProcedures: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateCondominiumRulesDTO = Omit<CondominiumRules, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateCondominiumRulesDTO = Partial<Pick<CondominiumRules, 'requiresVisitorDocument' | 'allowsVisitorOnWeekend' | 'visitorCheckInTime' | 'visitorCheckOutTime' | 'requiresProviderDocument' | 'allowsProviderOnWeekend' | 'providerCheckInTime' | 'providerCheckOutTime' | 'allowsRemoteAuthorization' | 'maxSimultaneousVisitors' | 'customProcedures'>>;