import { Router } from "express";
import { tenantController } from "../modules/tenant/factories/TenantFactory";

const router = Router();

router.post('/tenants', (req, res) => tenantController.create(req, res));
router.get('/tenants/:id', (req, res) => tenantController.getById(req, res));
router.put('/tenants/:id', (req, res) => tenantController.update(req, res));
router.delete('/tenants/:id', (req, res) => tenantController.delete(req, res));

export default router;
