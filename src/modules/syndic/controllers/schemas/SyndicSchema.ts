import { mixed, object, string } from 'yup';
import { SyndicRole } from '../../models/Syndic';

export const createSyndicSchema = object({
    condominiumId: string().uuid().required(),
    residentId: string().uuid().optional(),
    phoneNumber: string().required(),
    role: mixed<SyndicRole>()
        .oneOf(['SYNDIC', 'SUBSYNDIC', 'COUNCIL_MEMBER'])
        .required(),
    mandateStart: string().required(),
    mandateEnd: string().optional(),
});

export const updateSyndicSchema = object({
    phoneNumber: string().optional(),
    role: mixed<SyndicRole>()
        .oneOf(['SYNDIC', 'SUBSYNDIC', 'COUNCIL_MEMBER'])
        .optional(),
    mandateStart: string().optional(),
    mandateEnd: string().optional(),
    residentId: string().uuid().optional(),
});
