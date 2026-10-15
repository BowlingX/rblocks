export interface PresignedRequest {
  url: string
  method: 'PUT'
  headers: Record<string, string>
  expiresAt: Date
}

export interface StorageObjectStat {
  size: number
  contentType: string | null
  etag: string | null
}

export interface StorageObjectStream {
  body: ReadableStream<Uint8Array>
  contentLength: number | null
  contentType: string | null
  etag: string | null
}

/** What a worker read must still find: the finalized object, no larger than it was. */
export interface ExpectedObject {
  etag: string | null
  maxBytes: number
}

export interface MultipartPart {
  partNumber: number
  size: number
  etag: string
}

export interface StorageConfig {
  endpoint: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  forcePathStyle: boolean
  publicUrl?: string
  uploadUrlTtlSeconds: number
  downloadUrlTtlSeconds: number
}

export interface StorageAdapter {
  presignUpload(
    key: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<PresignedRequest>
  createMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<{ uploadId: string }>
  presignUploadPart(
    key: string,
    uploadId: string,
    partNumber: number,
  ): Promise<PresignedRequest>
  listParts(key: string, uploadId: string): Promise<MultipartPart[]>
  completeMultipartUpload(
    key: string,
    uploadId: string,
    parts: { partNumber: number; etag: string }[],
  ): Promise<void>
  abortMultipartUpload(key: string, uploadId: string): Promise<void>
  head(key: string): Promise<StorageObjectStat | null>
  getObjectStream(
    key: string,
    range?: { start: number; endInclusive: number },
    expected?: ExpectedObject,
  ): Promise<StorageObjectStream | null>
  getReadUrl(key: string, opts?: { expiresInSeconds?: number }): Promise<string>
  getRangeBytes(
    key: string,
    start: number,
    endInclusive: number,
  ): Promise<Uint8Array>
  getBytes(key: string, expected?: ExpectedObject): Promise<Uint8Array>
  deleteObjects(keys: string[]): Promise<void>
}
