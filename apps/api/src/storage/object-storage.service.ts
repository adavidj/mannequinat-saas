import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

@Injectable()
export class ObjectStorageService {
  private client: S3Client | null = null;

  constructor(private readonly config: AppConfigService) {}

  private getClient(): S3Client {
    if (this.client) {
      return this.client;
    }
    this.client = new S3Client({
      endpoint: this.config.s3Endpoint,
      region: this.config.s3Region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: this.config.s3AccessKeyId,
        secretAccessKey: this.config.s3SecretAccessKey,
      },
    });
    return this.client;
  }

  async putPrivateImage(key: string, body: Buffer): Promise<void> {
    await this.putPrivateFile(key, body, 'image/webp');
  }

  async putPrivateFile(key: string, body: Buffer, contentType: string): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.config.s3Bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'private, no-store',
    });
    try {
      await this.getClient().send(command);
    } catch (error: unknown) {
      // En développement (MinIO), le bucket peut ne pas encore exister. En
      // production le bucket est provisionné ; on ne tente la création qu'en
      // cas d'absence avérée.
      if (!isNoSuchBucket(error)) {
        throw error;
      }
      await this.ensureBucket();
      await this.getClient().send(command);
    }
  }

  private async ensureBucket(): Promise<void> {
    try {
      await this.getClient().send(new CreateBucketCommand({ Bucket: this.config.s3Bucket }));
    } catch (error: unknown) {
      if (!isBucketAlreadyOwned(error)) {
        throw error;
      }
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.getClient().send(
      new DeleteObjectCommand({
        Bucket: this.config.s3Bucket,
        Key: key,
      }),
    );
  }

  async createDownloadUrl(
    key: string,
    contentType = 'image/webp',
  ): Promise<{ url: string; expiresAt: Date }> {
    const expiresIn = this.config.photoSignedUrlTtlSeconds;
    const url = await getSignedUrl(
      this.getClient(),
      new GetObjectCommand({
        Bucket: this.config.s3Bucket,
        Key: key,
        ResponseContentType: contentType,
      }),
      { expiresIn },
    );

    return { url, expiresAt: new Date(Date.now() + expiresIn * 1_000) };
  }
}

function isNoSuchBucket(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'NoSuchBucket';
}

function isBucketAlreadyOwned(error: unknown): boolean {
  const name = typeof error === 'object' && error !== null ? (error as { name?: string }).name : '';
  return name === 'BucketAlreadyOwnedByYou' || name === 'BucketAlreadyExists';
}
