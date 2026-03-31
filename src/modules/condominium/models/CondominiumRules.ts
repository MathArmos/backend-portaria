export interface CondominiumRules {
    id: string;
    tenantId: string;
    condominiumId: string;
    requiresVisitorDocument: boolean;
    requiresProviderDocument: boolean;
    allowsRemoteAuthorization: boolean;
    maxSimultaneousVisitors: number | null;
    customProcedures: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateCondominiumRulesDTO = Omit<CondominiumRules, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateCondominiumRulesDTO = Partial<Pick<CondominiumRules, 'requiresVisitorDocument' | 'requiresProviderDocument' | 'allowsRemoteAuthorization' | 'maxSimultaneousVisitors' | 'customProcedures'>>;