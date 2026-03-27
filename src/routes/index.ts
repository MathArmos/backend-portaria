import { Router } from "express";
import { tenantController } from "../modules/tenant/factories/TenantFactory";
import { condominiumController, condominiumRulesController } from "../modules/condominium/factories/CondominiumFactories";

const router = Router();

router.post('/tenants', (req, res) => tenantController.create(req, res));
router.get('/tenants/:id', (req, res) => tenantController.findById(req, res));
router.put('/tenants/:id', (req, res) => tenantController.update(req, res));
router.delete('/tenants/:id', (req, res) => tenantController.delete(req, res));

router.post('/condominiums', (req, res) => condominiumController.create(req, res));
router.get('/condominiums/:id', (req, res) => condominiumController.findById(req, res));
router.put('/condominiums/:id', (req, res) => condominiumController.update(req, res));
router.delete('/condominiums/:id', (req, res) => condominiumController.delete(req, res));

router.post('/condominium-rules', (req, res) => condominiumRulesController.create(req, res));
router.get('/condominium-rules/:condominiumId', (req, res) => condominiumRulesController.findByCondominiumId(req, res));
router.put('/condominium-rules/:condominiumId', (req, res) => condominiumRulesController.update(req, res));
router.delete('/condominium-rules/:condominiumId', (req, res) => condominiumRulesController.delete(req, res));

export default router;
