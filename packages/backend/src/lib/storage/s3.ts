import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

import type {
  MultipartPart,
  ObjectReadOptions,
  PresignedRequest,
  StorageAdapter,
  StorageConfig,
  StorageObjectStat,
  StorageObjectStream,
} from './types.js'

const DELETE_BATCH_SIZE = 1000

function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { name, $metadata } = error as {
    name?: string
    $metadata?: { httpStatusCode?: number }
  }
  return (
    name === 'NotFound' ||
    name === 'NoSuchKey' ||
    name === 'NoSuchUpload' ||
    $metadata?.httpStatusCode === 404
  )
}

function getObject(
  bucket: string,
  key: string,
  { range, ifMatch }: ObjectReadOptions = {},
) {
  return new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    Range: range && `bytes=${range.start}-${range.endInclusive}`,
    IfMatch: ifMatch ?? undefined,
  })
}

export function createS3Client(config: StorageConfig) {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
}

export class S3StorageAdapter implements StorageAdapter {
  private readonly client: S3Client
  private readonly bucket: string

  constructor(private readonly config: StorageConfig) {
    this.bucket = config.bucket
    this.client = createS3Client(config)
  }

  private expiry(ttlSeconds: number): Date {
    return new Date(Date.now() + ttlSeconds * 1000)
  }

  /** One-shot and exactly the declared size: the URL cannot replace the object once it exists. */
  async presignUpload(
    key: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<PresignedRequest> {
    const ttl = this.config.uploadUrlTtlSeconds
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
        IfNoneMatch: '*',
      }),
      {
        expiresIn: ttl,
        signableHeaders: new Set([
          'content-type',
          'content-length',
          'if-none-match',
        ]),
      },
    )
    return {
      url,
      method: 'PUT',
      headers: { 'content-type': contentType, 'if-none-match': '*' },
      expiresAt: this.expiry(ttl),
    }
  }

  async createMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<{ uploadId: string }> {
    const result = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
    )
    if (!result.UploadId) {
      throw new Error('Storage did not return a multipart upload id')
    }
    return { uploadId: result.UploadId }
  }

  async presignUploadPart(
    key: string,
    uploadId: string,
    partNumber: number,
  ): Promise<PresignedRequest> {
    const ttl = this.config.uploadUrlTtlSeconds
    const url = await getSignedUrl(
      this.client,
      new UploadPartCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        PartNumber: partNumber,
      }),
      { expiresIn: ttl },
    )
    return { url, method: 'PUT', headers: {}, expiresAt: this.expiry(ttl) }
  }

  async listParts(key: string, uploadId: string): Promise<MultipartPart[]> {
    const parts: MultipartPart[] = []
    let marker: string | undefined
    do {
      // oxlint-disable-next-line no-await-in-loop
      const result = await this.client.send(
        new ListPartsCommand({
          Bucket: this.bucket,
          Key: key,
          UploadId: uploadId,
          PartNumberMarker: marker,
        }),
      )
      for (const part of result.Parts ?? []) {
        if (part.PartNumber == null || part.ETag == null) continue
        parts.push({
          partNumber: part.PartNumber,
          size: part.Size ?? 0,
          etag: part.ETag,
        })
      }
      marker = result.IsTruncated
        ? (result.NextPartNumberMarker ?? undefined)
        : undefined
    } while (marker)
    return parts
  }

  async completeMultipartUpload(
    key: string,
    uploadId: string,
    parts: { partNumber: number; etag: string }[],
  ): Promise<void> {
    const sorted = parts.toSorted((a, b) => a.partNumber - b.partNumber)
    await this.client.send(
      new CompleteMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: {
          Parts: sorted.map((part) => ({
            PartNumber: part.partNumber,
            ETag: part.etag,
          })),
        },
      }),
    )
  }

  async abortMultipartUpload(key: string, uploadId: string): Promise<void> {
    try {
      await this.client.send(
        new AbortMultipartUploadCommand({
          Bucket: this.bucket,
          Key: key,
          UploadId: uploadId,
        }),
      )
    } catch (error) {
      if (!isNotFound(error)) throw error
    }
  }

  async head(key: string): Promise<StorageObjectStat | null> {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      )
      return {
        size: result.ContentLength ?? 0,
        contentType: result.ContentType ?? null,
        etag: result.ETag ?? null,
      }
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async getObjectStream(
    key: string,
    options?: ObjectReadOptions,
  ): Promise<StorageObjectStream | null> {
    try {
      const result = await this.client.send(
        getObject(this.bucket, key, options),
      )
      if (!result.Body) return null
      return {
        body: result.Body.transformToWebStream(),
        contentLength: result.ContentLength ?? null,
        contentType: result.ContentType ?? null,
        etag: result.ETag ?? null,
      }
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  getReadUrl(
    key: string,
    opts?: { expiresInSeconds?: number },
  ): Promise<string> {
    if (this.config.publicUrl) {
      return Promise.resolve(
        `${this.config.publicUrl.replace(/\/+$/u, '')}/${key}`,
      )
    }
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      {
        expiresIn: opts?.expiresInSeconds ?? this.config.downloadUrlTtlSeconds,
      },
    )
  }

  async getRangeBytes(
    key: string,
    start: number,
    endInclusive: number,
  ): Promise<Uint8Array> {
    const result = await this.client.send(
      getObject(this.bucket, key, { range: { start, endInclusive } }),
    )
    if (!result.Body) return new Uint8Array(0)
    return result.Body.transformToByteArray()
  }

  async getBytes(key: string, ifMatch?: string | null): Promise<Uint8Array> {
    const result = await this.client.send(
      getObject(this.bucket, key, { ifMatch }),
    )
    if (!result.Body) return new Uint8Array(0)
    return result.Body.transformToByteArray()
  }

  async deleteObjects(keys: string[]): Promise<void> {
    const batches: string[][] = []
    for (let offset = 0; offset < keys.length; offset += DELETE_BATCH_SIZE) {
      batches.push(keys.slice(offset, offset + DELETE_BATCH_SIZE))
    }
    const results = await Promise.all(
      batches.map((batch) =>
        this.client.send(
          new DeleteObjectsCommand({
            Bucket: this.bucket,
            Delete: { Objects: batch.map((key) => ({ Key: key })) },
          }),
        ),
      ),
    )
    const failures = results
      .flatMap((result) => result.Errors ?? [])
      .filter((entry) => entry.Code !== 'NoSuchKey')
    if (failures.length > 0) {
      throw new Error(
        `Failed to delete ${failures.length} storage object(s): ${failures[0]?.Code}`,
      )
    }
  }

  async copyObject(
    fromKey: string,
    toKey: string,
  ): Promise<{ etag: string | null }> {
    const source = fromKey
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')
    const result = await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        Key: toKey,
        CopySource: `${this.bucket}/${source}`,
      }),
    )
    return { etag: result.CopyObjectResult?.ETag ?? null }
  }
}
