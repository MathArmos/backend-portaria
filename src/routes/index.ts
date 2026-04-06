import { Router } from "express";
import { tenantController } from "../modules/tenant/factories/TenantFactory";
import { situatorWebhookController } from "../modules/situator/factories/SituatorFactory";
import { metaWebhookController } from "../modules/whatsapp/factories/MetaWebhookFactory";
import { authController } from "../modules/auth/factories/AuthFactory";
import { condominiumController, condominiumRulesController } from "../modules/condominium/factories/CondominiumFactories";
import { residentController } from "../modules/resident/factories/ResidentFactory";
import { accessRequestController as acessRequestController } from "../modules/accessRequest/factories/AcessRequestFactory";
import { ticketController } from "../modules/ticket/factories/TicketFactory";
import { escalationController } from "../modules/escalation/factories/EscalationFactory";

const router = Router();

router.post('/situator/events', situatorWebhookController.receiveEvents);

router.get('/webhook', metaWebhookController.verify);
router.post('/webhook', metaWebhookController.receiveMessages);

router.post('/auth/login', authController.login);

router.post('/tenants', tenantController.create);
router.get('/tenants/:id', tenantController.findById);
router.put('/tenants/:id', tenantController.update);
router.delete('/tenants/:id', tenantController.delete);

router.post('/condominiums', condominiumController.create);
router.get('/condominiums/:id', condominiumController.findById);
router.put('/condominiums/:id', condominiumController.update);
router.delete('/condominiums/:id', condominiumController.delete);

router.post('/condominium-rules', condominiumRulesController.create);
router.get('/condominium-rules/:condominiumId', condominiumRulesController.findByCondominiumId);
router.put('/condominium-rules/:condominiumId', condominiumRulesController.update);
router.delete('/condominium-rules/:condominiumId', condominiumRulesController.delete);

router.post('/residents', residentController.create);
router.get('/residents/condominium/:condominiumId', residentController.findByCondominiumId);
router.get('/residents/phone/:tenantId/:phone', residentController.findByPhone);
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

export default router;
