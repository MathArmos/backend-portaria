import { Request, Response } from "express";
import TenantService from "../services/TenantService";
import { createTenantSchema, updateTenantSchema } from "./schemas/TenantSchema";
import type { CreateTenantInput } from "../services/TenantService";
import { UpdateTenantDTO } from "../models/Tenant";


class TenantController {

    constructor(private service: TenantService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await createTenantSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as CreateTenantInput;
            const tenant = await this.service.create(data);

            return res.status(201).json(tenant);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            return res.status(500).json({ error: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const tenant = await this.service.findById(id);

            return res.status(200).json(tenant);

        } catch (err: any) {

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            return res.status(500).json({ error: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const data = await updateTenantSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as UpdateTenantDTO;
            const tenant = await this.service.update(id, data);

            return res.status(200).json(tenant);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ error: err.message });
            }

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            return res.status(500).json({ error: err.message });
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };

            await this.service.delete(id);

            return res.status(204).send();

        } catch (err: any) {

            if (err.message === 'Tenant not found') {
                return res.status(404).json({ error: err.message });
            }

            return res.status(500).json({ error: err.message });
        }
    }
}

export default TenantController;
