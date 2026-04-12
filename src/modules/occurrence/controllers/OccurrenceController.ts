import { Request, Response } from 'express';
import { createOccurrenceSchema, updateOccurrenceSchema } from './schemas/OccurrenceSchema';
import OccurrenceService from '../services/OccurrenceService';
import SpacesService from '../../../lib/spaces/SpacesService';
import { AttachmentFileType, CreateOccurrenceDTO, UpdateOccurrenceDTO } from '../models/Occurrence';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';

const MIME_TO_FILE_TYPE: Record<string, AttachmentFileType> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/gif': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'video/quicktime': 'video',
  'text/plain': 'text',
  'application/pdf': 'text',
};

class OccurrenceController {

  constructor(
    private service: OccurrenceService,
    private spacesService: SpacesService,
  ) {}

  create = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { tenantId } = req as AuthenticatedRequest;
      const validated = await createOccurrenceSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
      const occurrence = await this.service.create({ ...validated, tenantId } as CreateOccurrenceDTO);

      return res.status(201).json(occurrence);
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
      const occurrence = await this.service.findById(id, tenantId);

      return res.status(200).json(occurrence);
    } catch (err: any) {

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }

  findAll = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { tenantId } = req as AuthenticatedRequest;
      const occurrences = await this.service.findAll(tenantId);

      return res.status(200).json(occurrences);
    } catch (err: any) {

      return res.status(500).json({ message: err.message });
    }
  }

  findByResidentId = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { residentId } = req.params as { residentId: string };
      const { tenantId } = req as AuthenticatedRequest;
      const occurrences = await this.service.findByResidentId(residentId, tenantId);

      return res.status(200).json(occurrences);
    } catch (err: any) {

      return res.status(500).json({ message: err.message });
    }
  }

  findByCondominiumId = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { condominiumId } = req.params as { condominiumId: string };
      const { tenantId } = req as AuthenticatedRequest;
      const occurrences = await this.service.findByCondominiumId(condominiumId, tenantId);

      return res.status(200).json(occurrences);
    } catch (err: any) {

      return res.status(500).json({ message: err.message });
    }
  }

  update = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { id } = req.params as { id: string };
      const { tenantId } = req as AuthenticatedRequest;
      const data = await updateOccurrenceSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as UpdateOccurrenceDTO;
      const occurrence = await this.service.update(id, tenantId, data);

      return res.status(200).json(occurrence);
    } catch (err: any) {

      if (err.name === 'ValidationError') {
        return res.status(400).json({ message: err.message });
      }

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }

  resolve = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { id } = req.params as { id: string };
      const { tenantId } = req as AuthenticatedRequest;
      const occurrence = await this.service.resolve(id, tenantId);

      return res.status(200).json(occurrence);
    } catch (err: any) {

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      if (err.message === 'Only OPEN or IN_PROGRESS occurrences can be resolved') {
        return res.status(409).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }

  executeBlock = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { id } = req.params as { id: string };
      const { tenantId } = req as AuthenticatedRequest;
      const { situatorAccountId, situatorPersonId } = req.body as {
        situatorAccountId: string;
        situatorPersonId: number;
      };

      if (typeof situatorAccountId !== 'string' || typeof situatorPersonId !== 'number') {
        return res.status(400).json({ message: 'Required body parameters: situatorAccountId (string), situatorPersonId (number).' });
      }

      const occurrence = await this.service.executeBlock(id, tenantId, situatorAccountId, situatorPersonId);

      return res.status(200).json(occurrence);
    } catch (err: any) {

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      if (
        err.message === 'Occurrence is not of type BLOQUEIO_EXCLUSAO' ||
        err.message === 'Occurrence must be OPEN or IN_PROGRESS to execute block'
      ) {
        return res.status(409).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }

  startProgress = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { id } = req.params as { id: string };
      const { tenantId } = req as AuthenticatedRequest;
      const occurrence = await this.service.startProgress(id, tenantId);

      return res.status(200).json(occurrence);
    } catch (err: any) {

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      if (err.message === 'Only OPEN occurrences can be moved to IN_PROGRESS') {
        return res.status(409).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }

  uploadAttachment = async (req: Request, res: Response): Promise<Response> => {
    try {

      const { id } = req.params as { id: string };
      const { tenantId } = req as AuthenticatedRequest;
      const file = (req as any).file as { buffer: Buffer; mimetype: string; originalname: string; size: number } | undefined;

      if (!file) {
        return res.status(400).json({ message: 'No file uploaded. Use multipart/form-data with field "file".' });
      }

      const fileType: AttachmentFileType = MIME_TO_FILE_TYPE[file.mimetype] ?? 'text';
      const url = await this.spacesService.upload(id, file);
      const attachment = await this.service.addAttachment(id, tenantId, {
        url,
        fileType,
        sizeBytes: file.size,
      });

      return res.status(201).json(attachment);
    } catch (err: any) {

      if (err.message === 'Occurrence not found') {
        return res.status(404).json({ message: err.message });
      }

      if (err.message === 'File exceeds maximum allowed size of 10 MB') {
        return res.status(413).json({ message: err.message });
      }

      return res.status(500).json({ message: err.message });
    }
  }
}

export default OccurrenceController;
