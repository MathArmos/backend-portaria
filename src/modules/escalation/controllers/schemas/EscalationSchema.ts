import { mixed, number, object, string } from "yup";
import { EscalationTrigger } from "../../models/Escalation";

export const createEscalationSchema = object({
    tenantId: string().uuid().required(),
    condominiumId: string().uuid().required(),
    residentId: string().uuid().required(),
    sessionId: string().uuid().required(),
    trigger: mixed<EscalationTrigger>()
        .oneOf(['KEYWORD', 'AUTO', 'AGENT'])
        .required(),
    reason: string().min(5).required(),
});

export const createReviewSchema = object({
    tenantId: string().uuid().required(),
    residentId: string().uuid().required(),
    sessionId: string().uuid().required(),
    escalationId: string().uuid().optional(),
    rating: number().min(1).max(5).integer().required(),
    comment: string().optional(),
});
