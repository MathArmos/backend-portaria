export interface FrequentVisitor {
    id: string;
    tenantId: string;
    residentId: string;
    name: string;
    alias: string | null;
    phone: string | null;
    document: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateFrequentVisitorDTO = Pick<FrequentVisitor, 'tenantId' | 'residentId' | 'name'> &
    Partial<Pick<FrequentVisitor, 'alias' | 'phone' | 'document'>>;

export type UpdateFrequentVisitorDTO = Partial<
    Pick<FrequentVisitor, 'name' | 'alias' | 'phone' | 'document' | 'active'>
>;