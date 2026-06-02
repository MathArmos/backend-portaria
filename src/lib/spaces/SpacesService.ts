import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';
import path from 'path';

class SpacesService {

  private storage: Storage;
  private bucketName: string;
  private publicBaseUrl: string;

  constructor() {

    this.bucketName = process.env.GCS_BUCKET ?? '';
    this.publicBaseUrl = process.env.GCS_PUBLIC_BASE_URL ?? '';
    this.storage = new Storage();
  }

  async upload(occurrenceId: string, file: { buffer: Buffer; mimetype: string; originalname: string }): Promise<string> {

    const ext = path.extname(file.originalname) || '';
    const key = `occurrences/${occurrenceId}/${randomUUID()}${ext}`;

    await this.storage
      .bucket(this.bucketName)
      .file(key)
      .save(file.buffer, { contentType: file.mimetype, resumable: false });

    return `${this.publicBaseUrl}/${key}`;
  }
}

export default SpacesService;
