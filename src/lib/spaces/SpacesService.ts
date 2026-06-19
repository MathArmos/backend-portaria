import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';
import path from 'path';

class SpacesService {
  private storage: Storage;
  private bucketName: string;
  private ttlSeconds: number;

  constructor() {
    this.bucketName = process.env.GCS_BUCKET ?? '';
    this.ttlSeconds = parseInt(process.env.GCS_SIGNED_URL_TTL_SECONDS ?? '900', 10);
    this.storage = new Storage();
  }

  async upload(
    occurrenceId: string,
    file: { buffer: Buffer; mimetype: string; originalname: string },
  ): Promise<string> {
    const ext = path.extname(file.originalname) || '';
    const key = `occurrences/${occurrenceId}/${randomUUID()}${ext}`;

    await this.storage
      .bucket(this.bucketName)
      .file(key)
      .save(file.buffer, { contentType: file.mimetype, resumable: false });

    return key;
  }

  async getReadUrl(key: string): Promise<string> {
    const [url] = await this.storage
      .bucket(this.bucketName)
      .file(key)
      .getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + this.ttlSeconds * 1000,
      });

    return url;
  }
}

export default SpacesService;
