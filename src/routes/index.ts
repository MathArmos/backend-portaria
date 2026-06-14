import { Router } from "express";
import { tenantController } from "../modules/tenant/factories/TenantFactory";
import { situatorWebhookController } from "../modules/situator/factories/SituatorFactory";
import { metaWebhookController } from "../modules/whatsapp/factories/MetaWebhookFactory";
import { authController } from "../modules/auth/factories/AuthFactory";
import { condominiumController, condominiumRulesController } from "../modules/condominium/factories/CondominiumFactories";
import { residentController } from "../modules/resident/factories/ResidentFactory";
import { accessRequestController as acessRequestController } from "../modules/accessRequest/factories/AcessRequestFactory";
import { escalationController } from "../modules/escalation/factories/EscalationFactory";
import { deviceController } from "../modules/device/factories/DeviceFactory";
import { occurrenceController } from "../modules/occurrence/factories/OccurrenceFactory";
import { operatorController } from "../modules/operator/factories/OperatorFactory";
import { metricsController } from "../modules/metrics/factories/MetricsFactory";
import { syndicController } from "../modules/syndic/factories/SyndicFactory";
import { sessionController } from "../modules/session/factories/SessionFactory";
import { apartmentController } from "../modules/apartment/factories/ApartmentFactory";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { requireAdminSecret } from "../middlewares/requireAdminSecret";
import { loginRateLimiter } from "../middlewares/loginRateLimiter";
import { situatorRateLimiter } from "../middlewares/situatorRateLimiter";
import { generalRateLimiter } from "../middlewares/generalRateLimiter";
import { occurrenceAttachmentUpload } from "../middlewares/occurrenceAttachmentUpload";

const router = Router();

// Public — webhook endpoints (auth handled internally via HMAC / hub verify)
router.post('/situator/events', situatorRateLimiter, situatorWebhookController.receiveEvents);
router.get('/webhook', metaWebhookController.verify);
router.post('/webhook', generalRateLimiter, metaWebhookController.receiveMessages); // TM-005

// Public — auth (TM-003: rate limited)
router.post('/auth/login', ...loginRateLimiter, authController.login);
router.post('/auth/operator/login', ...loginRateLimiter, authController.loginOperator);

// Admin-only — tenant provisioning (TM-001)
router.post('/tenants', generalRateLimiter, requireAdminSecret, tenantController.create);

// Protected CRUD routes (TM-002)
// FIX-02 (tenant-V1): rate limiter runs BEFORE authenticate so floods are
// rejected before incurring jwt.verify + the tokenVersionLookup DB query.
// Mounted once at router level — do NOT re-add generalRateLimiter per route
// (express-rate-limit increments the store per invocation; a duplicate would
// halve the effective limit to 30/min).
router.use(generalRateLimiter);
router.use(authenticate);

router.get('/tenants/:id',    requireRole(['tenant', 'super_admin']), tenantController.findById);
router.put('/tenants/:id',    requireRole(['tenant', 'super_admin']), tenantController.update);
router.delete('/tenants/:id', requireRole(['tenant', 'super_admin']), tenantController.delete);
router.post('/tenants/:id/change-password', tenantController.changePassword);

router.post('/apartments',                              requireRole(['quality', 'tenant']),                  apartmentController.create);
router.get('/apartments',                               requireRole(['operator', 'quality', 'tenant']),       apartmentController.findAll);
router.get('/apartments/condominium/:condominiumId',    requireRole(['operator', 'quality', 'tenant']),       apartmentController.findByCondominiumId);
router.get('/apartments/:id',                           requireRole(['operator', 'quality', 'tenant']),       apartmentController.findById);
router.patch('/apartments/:id',                         requireRole(['quality', 'tenant']),                  apartmentController.update);
router.delete('/apartments/:id',                        requireRole(['quality', 'tenant']),                  apartmentController.softDelete);

router.post('/condominiums',      requireRole(['quality', 'tenant']),              condominiumController.create);
router.get('/condominiums',       requireRole(['operator', 'quality', 'tenant']),  condominiumController.findAll);
router.get('/condominiums/:id',   requireRole(['operator', 'quality', 'tenant']),  condominiumController.findById);
router.put('/condominiums/:id',   requireRole(['quality', 'tenant']),              condominiumController.update);
router.delete('/condominiums/:id', requireRole(['quality', 'tenant']),             condominiumController.delete);

router.post('/condominium-rules',                requireRole(['quality', 'tenant']),              condominiumRulesController.create);
router.get('/condominium-rules/:condominiumId',  requireRole(['operator', 'quality', 'tenant']),  condominiumRulesController.findByCondominiumId);
router.put('/condominium-rules/:condominiumId',  requireRole(['quality', 'tenant']),              condominiumRulesController.update);
router.delete('/condominium-rules/:condominiumId', requireRole(['quality', 'tenant']),            condominiumRulesController.delete);

router.post('/residents',                            requireRole(['quality', 'tenant']),              residentController.create);
router.get('/residents/condominium/:condominiumId',  requireRole(['operator', 'quality', 'tenant']),  residentController.findByCondominiumId);
router.get('/residents/phone/:phone',                requireRole(['operator', 'quality', 'tenant']),  residentController.findByPhone);
router.get('/residents/:id',                         requireRole(['operator', 'quality', 'tenant']),  residentController.findById);
router.put('/residents/:id',                         requireRole(['quality', 'tenant']),              residentController.update);
router.delete('/residents/:id',                      requireRole(['quality', 'tenant']),              residentController.delete);

router.post('/access-requests',                              requireRole(['quality', 'tenant']),              acessRequestController.create);
router.get('/access-requests/resident/:residentId',          requireRole(['operator', 'quality', 'tenant']),  acessRequestController.findByResidentId);
router.get('/access-requests/:id',                           requireRole(['operator', 'quality', 'tenant']),  acessRequestController.findById);
router.get('/access-requests',                               requireRole(['operator', 'quality', 'tenant']),  acessRequestController.findAll);
router.patch('/access-requests/:id/cancel',                  requireRole(['operator', 'quality', 'tenant']),  acessRequestController.cancel);
router.patch('/access-requests/:id',                         requireRole(['quality', 'tenant']),              acessRequestController.update);

router.post('/escalations',                     requireRole(['operator', 'quality', 'tenant']), escalationController.create);
router.get('/escalations/resident/:residentId', requireRole(['operator', 'quality', 'tenant']), escalationController.findByResidentId);
router.get('/escalations/:id',                  requireRole(['operator', 'quality', 'tenant']), escalationController.findById);
router.get('/escalations',                      requireRole(['operator', 'quality', 'tenant']), escalationController.findAll);
router.patch('/escalations/:id/activate',       requireRole(['operator', 'quality']),           escalationController.activate);
router.patch('/escalations/:id/resolve',        requireRole(['operator', 'quality']),           escalationController.resolve);
router.patch('/escalations/:id/expire',         requireRole(['operator', 'quality']),           escalationController.expire);
router.post('/escalations/:id/review',          requireRole(['operator', 'quality']),           escalationController.addReview);
router.get('/escalations/:id/review',           requireRole(['operator', 'quality', 'tenant']), escalationController.findReviewByEscalationId);

router.post('/devices',                          requireRole(['quality', 'tenant']),                    deviceController.create);
router.get('/devices',                           requireRole(['operator', 'quality', 'tenant']),         deviceController.findAll);
router.get('/devices/resident/:residentId',      requireRole(['operator', 'quality', 'tenant']),         deviceController.findByResidentId);
router.get('/devices/apartment/:apartmentId',    requireRole(['operator', 'quality', 'tenant']),         deviceController.findByApartmentId);
router.get('/devices/:id',                       requireRole(['operator', 'quality', 'tenant']),         deviceController.findById);
router.patch('/devices/:id',                     requireRole(['quality', 'tenant']),                    deviceController.update);
router.patch('/devices/:id/advance',             requireRole(['quality', 'tenant']),                    deviceController.advanceStatus);
router.patch('/devices/:id/activate',            requireRole(['operator', 'quality', 'tenant']),         deviceController.activate);
router.patch('/devices/:id/block',               requireRole(['operator', 'quality', 'tenant']),         deviceController.block);
router.patch('/devices/:id/lost',                requireRole(['operator', 'quality', 'tenant']),         deviceController.markLost);
router.patch('/devices/:id/returned',            requireRole(['operator', 'quality', 'tenant']),         deviceController.markReturned);

router.post('/operators',     requireRole(['tenant']), operatorController.create);
router.get('/operators',      requireRole(['tenant']), operatorController.findAll);
router.get('/operators/:id',  requireRole(['tenant']), operatorController.findById);
router.put('/operators/:id',  requireRole(['tenant']), operatorController.update);
router.delete('/operators/:id', requireRole(['tenant']), operatorController.delete);
router.post('/operators/:id/change-password', operatorController.changePassword);

router.post('/syndics',       requireRole(['quality']), syndicController.create);
router.get('/syndics',        requireRole(['quality']), syndicController.findAll);
router.get('/syndics/:id',    requireRole(['quality']), syndicController.findById);
router.put('/syndics/:id',    requireRole(['quality']), syndicController.update);
router.delete('/syndics/:id', requireRole(['quality']), syndicController.delete);

// GR-5: operators DO operate occurrences (panel usage); make the existing
// behavior explicit/auditable. execute-block stays stricter (operator/quality).
router.post('/occurrences', requireRole(['operator', 'quality', 'tenant']), occurrenceController.create);
router.get('/occurrences', requireRole(['operator', 'quality', 'tenant']), occurrenceController.findAll);
router.get('/occurrences/resident/:residentId', requireRole(['operator', 'quality', 'tenant']), occurrenceController.findByResidentId);
router.get('/occurrences/condominium/:condominiumId', requireRole(['operator', 'quality', 'tenant']), occurrenceController.findByCondominiumId);
router.get('/occurrences/:id', requireRole(['operator', 'quality', 'tenant']), occurrenceController.findById);
router.patch('/occurrences/:id', requireRole(['operator', 'quality', 'tenant']), occurrenceController.update);
router.patch('/occurrences/:id/resolve', requireRole(['operator', 'quality', 'tenant']), occurrenceController.resolve);
router.patch('/occurrences/:id/progress', requireRole(['operator', 'quality', 'tenant']), occurrenceController.startProgress);
router.patch('/occurrences/:id/execute-block', requireRole(['operator', 'quality']), occurrenceController.executeBlock);
router.post('/occurrences/:id/attachments', requireRole(['operator', 'quality', 'tenant']), occurrenceAttachmentUpload, occurrenceController.uploadAttachment);

router.get('/metrics/summary', requireRole(['tenant', 'operator', 'quality']), metricsController.getSummary);

router.get('/sessions', requireRole(['operator', 'quality', 'tenant']), sessionController.findAll);
router.get('/sessions/:id', requireRole(['operator', 'quality', 'tenant']), sessionController.findById);
router.patch('/sessions/:id/close', requireRole(['operator', 'quality']), sessionController.close);

export default router;
