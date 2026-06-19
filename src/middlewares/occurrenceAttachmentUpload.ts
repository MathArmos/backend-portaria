import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { MAX_ATTACHMENT_SIZE_BYTES } from '../modules/occurrence/services/OccurrenceService';

// Bound the in-memory buffer: multer rejects an oversize upload before buffering
// completes (GR-3.1) instead of holding the whole file in memory.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_SIZE_BYTES },
}).single('file');

// Maps multer's LIMIT_FILE_SIZE rejection to a clean 413 (GR-3.4); any other
// multer/parse error flows to the global error handler.
export const occurrenceAttachmentUpload = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ message: 'File exceeds maximum allowed size of 10 MB' });
      return;
    }

    if (err) {
      next(err);
      return;
    }

    next();
  });
};
