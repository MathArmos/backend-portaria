import { Request, Response } from "express";
import { createResidentSchema, updateResidentSchema } from "./schemas/residentSchemas";
import ResidentService from "../services/ResidentService";
import { CreateResidentDTO, UpdateResidentDTO } from "../models/Resident";
import { AuthenticatedRequest } from "../../../middlewares/authenticate";

class ResidentController {

    constructor(private service: ResidentService) { }

    create = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { tenantId } = req as AuthenticatedRequest;
            const validated = await createResidentSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
            const data = { ...validated, tenantId } as CreateResidentDTO;
            const resident = await this.service.create(data);

            return res.status(201).json(resident);

        } catch (err: any) {
            if (err.name === "ValidationError") {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === "Phone already exists") {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            const resident = await this.service.findById(id);

            return res.status(200).json(resident);

        } catch (err: any) {
            if (err.message === "Resident not found") {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    findByCondominiumId = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { tenantId } = req as AuthenticatedRequest;
            const { condominiumId } = req.params as { condominiumId: string };
            const residents = await this.service.findByCondominiumId(tenantId, condominiumId);

            return res.status(200).json(residents);

        } catch (err: any) {
            return res.status(500).json({ message: err.message });
        }
    }

    findByPhone = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { phone } = req.params as { phone: string };
            const { tenantId } = req as AuthenticatedRequest;
            const resident = await this.service.findByPhone(tenantId, phone);

            if (!resident) {
                return res.status(404).json({ message: "Resident not found" });
            }

            return res.status(200).json(resident);

        } catch (err: any) {
            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            const data = await updateResidentSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as UpdateResidentDTO;
            const resident = await this.service.update(id, data);

            return res.status(200).json(resident);

        } catch (err: any) {
            if (err.name === "ValidationError") {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === "Resident not found") {
                return res.status(404).json({ message: err.message });
            }

            if (err.message === "Phone already exists") {
                return res.status(409).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    delete = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { id } = req.params as { id: string };
            await this.service.delete(id);

            return res.status(204).send();

        } catch (err: any) {
            if (err.message === "Resident not found") {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }
}

export default ResidentController;
