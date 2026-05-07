import { Router } from "express";
import multer from "multer";
import { tenantController } from "../modules/tenant/factories/TenantFactory";
import { situatorWebhookController } from "../modules/situator/factories/SituatorFactory";
import { metaWebhookController } from "../modules/whatsapp/factories/MetaWebhookFactory";
import { authController } from "../modules/auth/factories/AuthFactory";
import { condominiumController, condominiumRulesController } from "../modules/condominium/factories/CondominiumFactories";
import { residentController } from "../modules/resident/factories/ResidentFactory";
import { accessRequestController as acessRequestController } from "../modules/accessRequest/factories/AcessRequestFactory";
import { ticketController } from "../modules/ticket/factories/TicketFactory";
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

const router = Router();

// Public — webhook endpoints (auth handled internally via HMAC / hub verify)
router.post('/situator/events', situatorRateLimiter, situatorWebhookController.receiveEvents);
router.get('/webhook', metaWebhookController.verify);
router.post('/webhook', metaWebhookController.receiveMessages);

// Public — auth (TM-003: rate limited)
router.post('/auth/login', loginRateLimiter, authController.login);
router.post('/auth/operator/login', loginRateLimiter, authController.loginOperator);

// Admin-only — tenant provisioning (TM-001)
router.post('/tenants', generalRateLimiter, requireAdminSecret, tenantController.create);

// Protected CRUD routes (TM-002)
router.use(authenticate);

router.get('/tenants/:id',    generalRateLimiter, requireRole(['tenant', 'super_admin']), tenantController.findById);
router.put('/tenants/:id',    generalRateLimiter, requireRole(['tenant', 'super_admin']), tenantController.update);
router.delete('/tenants/:id', generalRateLimiter, requireRole(['tenant', 'super_admin']), tenantController.delete);

router.post('/apartments',                              generalRateLimiter, requireRole(['quality', 'tenant']),                  apartmentController.create);
router.get('/apartments',                               generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),       apartmentController.findAll);
router.get('/apartments/condominium/:condominiumId',    generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),       apartmentController.findByCondominiumId);
router.get('/apartments/:id',                           generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),       apartmentController.findById);
router.patch('/apartments/:id',                         generalRateLimiter, requireRole(['quality', 'tenant']),                  apartmentController.update);
router.delete('/apartments/:id',                        generalRateLimiter, requireRole(['quality', 'tenant']),                  apartmentController.softDelete);

router.post('/condominiums', condominiumController.create);
router.get('/condominiums', condominiumController.findAll);
router.get('/condominiums/:id', condominiumController.findById);
router.put('/condominiums/:id', condominiumController.update);
router.delete('/condominiums/:id', condominiumController.delete);

router.post('/condominium-rules', condominiumRulesController.create);
router.get('/condominium-rules/:condominiumId', condominiumRulesController.findByCondominiumId);
router.put('/condominium-rules/:condominiumId', condominiumRulesController.update);
router.delete('/condominium-rules/:condominiumId', condominiumRulesController.delete);

router.post('/residents', residentController.create);
router.get('/residents/condominium/:condominiumId', residentController.findByCondominiumId);
router.get('/residents/phone/:phone', residentController.findByPhone);
router.get('/residents/:id', residentController.findById);
router.put('/residents/:id', residentController.update);
router.delete('/residents/:id', residentController.delete);

router.post('/access-requests', acessRequestController.create);
router.get('/access-requests/resident/:residentId', acessRequestController.findByResidentId);
router.get('/access-requests/:id', acessRequestController.findById);
router.get('/access-requests', acessRequestController.findAll);
router.patch('/access-requests/:id/cancel', acessRequestController.cancel);
router.patch('/access-requests/:id', acessRequestController.update);

router.post('/tickets', ticketController.create);
router.get('/tickets/resident/:residentId', ticketController.findByResidentId);
router.get('/tickets/:id', ticketController.findById);
router.get('/tickets', ticketController.findAll);
router.patch('/tickets/:id/progress', ticketController.markInProgress);
router.patch('/tickets/:id/resolve', ticketController.resolve);
router.patch('/tickets/:id/cancel', ticketController.cancel);

router.post('/escalations', escalationController.create);
router.get('/escalations/resident/:residentId', escalationController.findByResidentId);
router.get('/escalations/:id', escalationController.findById);
router.get('/escalations', escalationController.findAll);
router.patch('/escalations/:id/activate', escalationController.activate);
router.patch('/escalations/:id/resolve', escalationController.resolve);
router.patch('/escalations/:id/expire', escalationController.expire);
router.post('/escalations/:id/review', escalationController.addReview);
router.get('/escalations/:id/review', escalationController.findReviewByEscalationId);

router.post('/devices',                          generalRateLimiter, requireRole(['quality', 'tenant']),                    deviceController.create);
router.get('/devices',                           generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.findAll);
router.get('/devices/resident/:residentId',      generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.findByResidentId);
router.get('/devices/apartment/:apartmentId',    generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.findByApartmentId);
router.get('/devices/:id',                       generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.findById);
router.patch('/devices/:id',                     generalRateLimiter, requireRole(['quality', 'tenant']),                    deviceController.update);
router.patch('/devices/:id/advance',             generalRateLimiter, requireRole(['quality', 'tenant']),                    deviceController.advanceStatus);
router.patch('/devices/:id/activate',            generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.activate);
router.patch('/devices/:id/block',               generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.block);
router.patch('/devices/:id/lost',                generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.markLost);
router.patch('/devices/:id/returned',            generalRateLimiter, requireRole(['operator', 'quality', 'tenant']),         deviceController.markReturned);

router.post('/operators', requireRole(['tenant']), operatorController.create);
router.get('/operators', operatorController.findAll);
router.get('/operators/:id', operatorController.findById);
router.put('/operators/:id', requireRole(['tenant']), operatorController.update);
router.delete('/operators/:id', operatorController.delete);

router.post('/syndics',       requireRole(['quality']), syndicController.create);
router.get('/syndics',        requireRole(['quality']), syndicController.findAll);
router.get('/syndics/:id',    requireRole(['quality']), syndicController.findById);
router.put('/syndics/:id',    requireRole(['quality']), syndicController.update);
router.delete('/syndics/:id', requireRole(['quality']), syndicController.delete);

router.post('/occurrences', generalRateLimiter, occurrenceController.create);
router.get('/occurrences', generalRateLimiter, occurrenceController.findAll);
router.get('/occurrences/resident/:residentId', generalRateLimiter, occurrenceController.findByResidentId);
router.get('/occurrences/condominium/:condominiumId', generalRateLimiter, occurrenceController.findByCondominiumId);
router.get('/occurrences/:id', generalRateLimiter, occurrenceController.findById);
router.patch('/occurrences/:id', generalRateLimiter, occurrenceController.update);
router.patch('/occurrences/:id/resolve', generalRateLimiter, occurrenceController.resolve);
router.patch('/occurrences/:id/progress', generalRateLimiter, occurrenceController.startProgress);
router.patch('/occurrences/:id/execute-block', generalRateLimiter, requireRole(['operator', 'quality']), occurrenceController.executeBlock);
router.post('/occurrences/:id/attachments', generalRateLimiter, multer({ storage: multer.memoryStorage() }).single('file'), occurrenceController.uploadAttachment);

router.get('/metrics/summary', requireRole(['tenant', 'operator', 'quality']), metricsController.getSummary);

router.get('/sessions', generalRateLimiter, requireRole(['operator', 'quality', 'tenant']), sessionController.findAll);
router.get('/sessions/:id', generalRateLimiter, requireRole(['operator', 'quality', 'tenant']), sessionController.findById);
router.patch('/sessions/:id/close', generalRateLimiter, requireRole(['operator', 'quality']), sessionController.close);

export default router;
