import { mixed, object, string } from "yup";
import { TicketType } from "../../models/Ticket";

export const createTicketSchema = object({
    tenantId: string().uuid().required(),
    condominiumId: string().uuid().required(),
    residentId: string().uuid().required(),
    sessionId: string().uuid().required(),
    type: mixed<TicketType>()
        .oneOf(['FAULTY_TAG', 'FAULTY_GATE', 'BLOCKED_ACCESS', 'EMERGENCY', 'OTHER'])
        .required(),
    description: string().min(3).required(),
});

export const resolveTicketSchema = object({
    resolution: string().min(3).required(),
});
