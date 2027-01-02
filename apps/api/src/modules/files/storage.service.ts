import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const LINK_SECONDS = 5 * 60;

const contentDisposition = (fileName: string) =>
  `inline; filename*=UTF-8''${encodeURIComponent(fileName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)}`;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket: string;
  private readonly client: S3Client;

  constructor(config: ConfigService) {
    const endpoint = config.get<string>('S3_ENDPOINT');
    const accessKeyId = config.get<string>('S3_ACCESS_KEY');
    const secretAccessKey = config.get<string>('S3_SECRET_KEY');
    this.bucket = config.get<string>('S3_BUCKET') ?? 'amana';
    this.client = new S3Client({
      region: config.get<string>('AWS_REGION') ?? 'us-east-1',
      // The local storage has no separate address per bucket
      ...(endpoint && { endpoint, forcePathStyle: true }),
      // Without keys, the server's own AWS role is used
      ...(accessKeyId && secretAccessKey && { credentials: { accessKeyId, secretAccessKey } }),
    });
  }

  async save(key: string, body: Buffer, contentType: string): Promise<void> {
    try {
      await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
    } catch (error) {
      this.refuse('save', error);
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch (error) {
      this.refuse('remove', error);
    }
  }

  createLink(key: string, fileName: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key, ResponseContentDisposition: contentDisposition(fileName) });
    return getSignedUrl(this.client, command, { expiresIn: LINK_SECONDS });
  }

  private refuse(action: string, error: unknown): never {
    this.logger.error(`Could not ${action} a file`, error);
    throw new ServiceUnavailableException('Files are not available right now. Please try again later.');
  }
}
