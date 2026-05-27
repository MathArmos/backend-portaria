import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import { CreateOperatorDTO, UpdateOperatorDTO } from '../models/Operator';
import { createOperatorSchema, updateOperatorSchema } from './schemas/OperatorSchema';
import OperatorService from '../services/OperatorService';

class OperatorController {

    constructor(private service: OperatorService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await createOperatorSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as CreateOperatorDTO;
            const operator = await this.service.create(data);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(201).json(publicOperator);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const operator = await this.service.findById(id, tenantId);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(200).json(publicOperator);
        } catch (err: any) {

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findAll = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { tenantId } = req as AuthenticatedRequest;
            const operators = await this.service.findAll(tenantId);

            const publicOperators = operators.map(({ passwordHash, ...rest }) => rest);

            return res.status(200).json(publicOperators);
        } catch (err: any) {

            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;
            const data = await updateOperatorSchema.validate(req.body, { abortEarly: false, stripUnknown: false }) as UpdateOperatorDTO;
            const operator = await this.service.update(id, tenantId, data);

            const { passwordHash, ...publicOperator } = operator;

            return res.status(200).json(publicOperator);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const { tenantId } = req as AuthenticatedRequest;

            await this.service.delete(id, tenantId);

            return res.status(204).send();
        } catch (err: any) {

            if (err.message === 'Operator not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default OperatorController;
