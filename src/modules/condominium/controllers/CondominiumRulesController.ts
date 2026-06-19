import { Request, Response } from 'express';
import {
  createCondominiumRulesSchema,
  updateCondominiumRulesSchema,
} from './schemas/CondominiumRulesSchema';
import CondominiumRulesService from '../services/CondominiumRulesService';
import { CreateCondominiumRulesDTO, UpdateCondominiumRulesDTO } from '../models/CondominiumRules';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import logger from '../../../lib/logger';
import { ErrorHandler } from '../../../lib/errors/ErrorHandler';

class CondominiumRulesController {
  constructor(private service: CondominiumRulesService) {}

  create = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { tenantId } = req as AuthenticatedRequest;
      const validated = await createCondominiumRulesSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: false,
      });
      const data = { ...validated, tenantId };
      const rules = await this.service.create(data as CreateCondominiumRulesDTO);

      return res.status(201).json(rules);
    } catch (err: any) {
      if (err.name === 'ValidationError') {
        return res.status(400).json({ message: err.message });
      }

      if (err.message === 'Condominium not found') {
        logger.warn(
          {
            event: 'condominium_idor_miss',
            condominiumId: (req.body as any).condominiumId,
            tenantId: (req as AuthenticatedRequest).tenantId,
          },
          'Condominium not found for tenant in rules create',
        );

        return res.status(404).json({ message: err.message });
      }

      if (err.message === 'Rules already exist for this condominium') {
        return res.status(409).json({ message: err.message });
      }

      logger.warn(
        { event: 'condominium_unexpected_error', message: err.message },
        'Unexpected error in CondominiumRulesController',
      );

      ErrorHandler.handle(err, res);

      return res;
    }
  };

  findByCondominiumId = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { condominiumId } = req.params as { condominiumId: string };
      const { tenantId } = req as AuthenticatedRequest;
      const rules = await this.service.findByCondominiumId(condominiumId, tenantId);

      return res.status(200).json(rules);
    } catch (err: any) {
      if (err.message === 'Condominium rules not found') {
        logger.warn(
          {
            event: 'condominium_idor_miss',
            condominiumId: req.params.condominiumId,
            tenantId: (req as AuthenticatedRequest).tenantId,
          },
          'Condominium rules not found for tenant',
        );

        return res.status(404).json({ message: err.message });
      }

      logger.warn(
        { event: 'condominium_unexpected_error', message: err.message },
        'Unexpected error in CondominiumRulesController',
      );

      ErrorHandler.handle(err, res);

      return res;
    }
  };

  update = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { condominiumId } = req.params as { condominiumId: string };
      const { tenantId } = req as AuthenticatedRequest;
      const data = (await updateCondominiumRulesSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: false,
      })) as UpdateCondominiumRulesDTO;
      const rules = await this.service.update(condominiumId, tenantId, data);

      return res.status(200).json(rules);
    } catch (err: any) {
      if (err.name === 'ValidationError') {
        return res.status(400).json({ message: err.message });
      }

      if (err.message === 'Condominium rules not found') {
        logger.warn(
          {
            event: 'condominium_idor_miss',
            condominiumId: req.params.condominiumId,
            tenantId: (req as AuthenticatedRequest).tenantId,
          },
          'Condominium rules not found for tenant',
        );

        return res.status(404).json({ message: err.message });
      }

      logger.warn(
        { event: 'condominium_unexpected_error', message: err.message },
        'Unexpected error in CondominiumRulesController',
      );

      ErrorHandler.handle(err, res);

      return res;
    }
  };

  delete = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { condominiumId } = req.params as { condominiumId: string };
      const { tenantId } = req as AuthenticatedRequest;

      await this.service.delete(condominiumId, tenantId);

      return res.status(204).send();
    } catch (err: any) {
      if (err.message === 'Condominium rules not found') {
        logger.warn(
          {
            event: 'condominium_idor_miss',
            condominiumId: req.params.condominiumId,
            tenantId: (req as AuthenticatedRequest).tenantId,
          },
          'Condominium rules not found for tenant',
        );

        return res.status(404).json({ message: err.message });
      }

      logger.warn(
        { event: 'condominium_unexpected_error', message: err.message },
        'Unexpected error in CondominiumRulesController',
      );

      ErrorHandler.handle(err, res);

      return res;
    }
  };
}

export default CondominiumRulesController;
