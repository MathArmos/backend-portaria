import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import path from 'path';

class SpacesService {

  private client: S3Client;
  private bucket: string;
  private cdnBaseUrl: string;

  constructor() {

    this.bucket = process.env.DO_SPACES_BUCKET ?? '';
    this.cdnBaseUrl = process.env.DO_SPACES_CDN_BASE_URL ?? '';

    this.client = new S3Client({
      endpoint: process.env.DO_SPACES_ENDPOINT,
      region: 'us-east-1',
      credentials: {
        accessKeyId: process.env.DO_SPACES_KEY ?? '',
        secretAccessKey: process.env.DO_SPACES_SECRET ?? '',
      },
    });
  }

  async upload(occurrenceId: string, file: { buffer: Buffer; mimetype: string; originalname: string }): Promise<string> {

    const ext = path.extname(file.originalname) || '';
    const key = `occurrences/${occurrenceId}/${randomUUID()}${ext}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ACL: 'public-read',
    });

    await this.client.send(command);

    return `${this.cdnBaseUrl}/${key}`;
  }
}

export default SpacesService;
