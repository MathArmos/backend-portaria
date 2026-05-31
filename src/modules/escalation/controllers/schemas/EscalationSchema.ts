import { mixed, number, object, string } from "yup";
import { EscalationReason } from "../../models/Escalation";

const escalationReasons: EscalationReason[] = [
    'HIGH_FRUSTRATION',
    'CRITICAL_SITUATION',
    'OUT_OF_FLOW',
    'FRAUD_SUSPICION',
    'REQUIRES_APPROVAL',
];

export const createEscalationSchema = object({
    sessionId: string().uuid().required(),
    residentId: string().uuid().required(),
    operatorId: string().uuid().optional(),
    reason: mixed<EscalationReason>()
        .oneOf(escalationReasons)
        .required(),
    contextSummary: string().min(5).required(),
    learning: string().optional(),
}).strict(true).noUnknown(true);

export const createReviewSchema = object({
    escalationId: string().uuid().required(),
    rating: number().integer().min(1).max(5).required(),
    comment: string().optional(),
}).strict(true).noUnknown(true);
