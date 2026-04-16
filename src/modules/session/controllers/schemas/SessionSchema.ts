import { object } from 'yup';

export const closeSessionSchema = object({}).strict(true).noUnknown(true);
