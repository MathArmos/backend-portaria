import { Request, Response } from "express";
import { createCondominiumRulesSchema, updateCondominiumRulesSchema } from "./schemas/CondominiumRulesSchema";
import CondominiumRulesService from "../services/CondominiumRulesService";

class CondominiumRulesController {

    constructor(private service: CondominiumRulesService) { }

    async create(req: Request, res: Response): Promise<Response> {
        try {

            const data = await createCondominiumRulesSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const rules = await this.service.create(data);

            return res.status(201).json(rules);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    async findByCondominiumId(req: Request, res: Response): Promise<Response> {
        try {

            const { condominiumId } = req.params;
            const rules = await this.service.findByCondominiumId(condominiumId);

            return res.status(200).json(rules);
        } catch (err: any) {

            if (err.message === 'Condominium rules not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    async update(req: Request, res: Response): Promise<Response> {
        try {

            const { condominiumId } = req.params;
            const data = await updateCondominiumRulesSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const rules = await this.service.update(condominiumId, data);

            return res.status(200).json(rules);
        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Condominium rules not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    async delete(req: Request, res: Response): Promise<Response> {
        try {

            const { condominiumId } = req.params;

            await this.service.delete(condominiumId);

            return res.status(204).send();
        } catch (err: any) {

            if (err.message === 'Condominium rules not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

}

export default CondominiumRulesController;
