import { mixed, object, string } from "yup";
import { EscalationReason } from "../../models/Escalation";

const escalationReasons: EscalationReason[] = [
    'HIGH_FRUSTRATION',
    'CRITICAL_SITUATION',
    'OUT_OF_FLOW',
    'FRAUD_SUSPICION',
    'REQUIRES_APPROVAL',
];

export const createEscalationSchema = object({
    tenantId: string().uuid().required(),
    sessionId: string().uuid().required(),
    operatorId: string().uuid().optional(),
    reason: mixed<EscalationReason>()
        .oneOf(escalationReasons)
        .required(),
    contextSummary: string().min(5).required(),
    learning: string().optional(),
});
