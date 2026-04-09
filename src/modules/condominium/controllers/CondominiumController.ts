import { Request, Response } from "express";
import { createCondominiumSchema, updateCondominiumSchema } from "./schemas/CondominiumSchema";
import CondominiumService, { UpdateCondominiumRequestDTO } from "../services/CondomiumService";
import { CreateCondominiumDTO } from "../models/Condominium";

class CondominiumController {

    constructor(private service: CondominiumService) { }

    create = async (req: Request, res: Response): Promise<Response> => {

        try {

            const data = await createCondominiumSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as CreateCondominiumDTO;
            const condominium = await this.service.create(data);

            return res.status(201).json(condominium);

        } catch (err: any) {

            return res.status(400).json({ message: err.message });
        }
    }

    findById = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const condominium = await this.service.findById(id);

            return res.status(200).json(condominium);

        } catch (err: any) {

            if (err.message === 'Condominium not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

    update = async (req: Request, res: Response): Promise<Response> => {
        try {

            const { id } = req.params as { id: string };
            const data = await updateCondominiumSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as UpdateCondominiumRequestDTO;
            const condominium = await this.service.update(id, data);

            return res.status(200).json(condominium);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Condominium not found') {
                return res.status(404).json({ message: err.message });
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

            if (err.message === 'Condominium not found') {
                return res.status(404).json({ message: err.message });
            }

            return res.status(500).json({ message: err.message });
        }
    }

}

export default CondominiumController;