import InMemoryAccessRequestRepository from '../repositories/in-memory/InMemoryAccessRequestRepository';
import AccessRequestService from '../services/AcessRequestService';
import AccessRequestController from '../controllers/AcessRequestController';
import { tenantReferenceValidator } from '../../../shared/validation/TenantReferenceValidatorFactory';

const accessRequestRepository = new InMemoryAccessRequestRepository();
const accessRequestService = new AccessRequestService(
  accessRequestRepository,
  tenantReferenceValidator,
);
const accessRequestController = new AccessRequestController(accessRequestService);

export { accessRequestController };
