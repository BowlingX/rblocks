import { ASSET_MIME_TYPES, isAllowedAssetMime } from '@rblocks/core/cms/assets'
import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'

import type {
  AssetCategory,
  AssetUploadPartInput,
  CreateAssetUploadInput,
} from '#gql-types.js'

import { isStorageConfigured, maxBytesForMime } from '#lib/storage/index.js'

import type { AssetUploadInfo } from './sql.js'

export const MAX_MULTIPART_PARTS = 10000

export interface ValidatedUploadInput {
  parentId: string | null
  slug: string
  name: string | null
  filename: string
  contentType: string
  category: AssetCategory
  extension: string
  sizeBytes: number
  orderIndex: string
}

export function assertStorageConfigured(): void {
  if (!isStorageConfigured()) {
    throw new SafeError('Object storage is not configured on this server.', {
      code: ErrorCode.StorageNotConfigured,
    })
  }
}

export function validateUploadInput(
  input: CreateAssetUploadInput,
): ValidatedUploadInput {
  const contentType = input.contentType.toLowerCase()
  if (!isAllowedAssetMime(contentType)) {
    throw new SafeError(`File type ${input.contentType} is not accepted.`, {
      code: ErrorCode.AssetMimeForbidden,
    })
  }
  const sizeBytes = Number(input.sizeBytes)
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw new SafeError('A positive file size is required.', {
      code: ErrorCode.AssetTooLarge,
    })
  }
  const maxBytes = maxBytesForMime(contentType)
  if (maxBytes != null && sizeBytes > maxBytes) {
    throw new SafeError(
      `The file exceeds the maximum size of ${maxBytes} bytes for this type.`,
      { code: ErrorCode.AssetTooLarge },
    )
  }
  const entry = ASSET_MIME_TYPES[contentType]
  return {
    parentId: input.parentId ?? null,
    slug: input.slug,
    name: input.name ?? null,
    filename: input.filename,
    contentType,
    category: entry.category,
    extension: entry.extension,
    sizeBytes,
    orderIndex: input.orderIndex ?? 'a0',
  }
}

export function uploadStateError(): SafeError {
  return new SafeError(
    'This upload is not in a state that allows this operation.',
    { code: ErrorCode.AssetUploadState },
  )
}

export function tooLargeError(maxBytes: number): SafeError {
  return new SafeError(
    `The uploaded file exceeds the maximum size of ${maxBytes} bytes for this type.`,
    { code: ErrorCode.AssetTooLarge },
  )
}

export function assertPendingMultipart(
  info: AssetUploadInfo | null,
  uploadId: string,
): asserts info is AssetUploadInfo & { multipart_upload_id: string } {
  if (
    !info ||
    info.state !== 'pending' ||
    info.multipart_upload_id !== uploadId
  ) {
    throw uploadStateError()
  }
}

export function assertPartNumber(partNumber: number): void {
  if (
    !Number.isSafeInteger(partNumber) ||
    partNumber < 1 ||
    partNumber > MAX_MULTIPART_PARTS
  ) {
    throw new SafeError(
      `Part number must be between 1 and ${MAX_MULTIPART_PARTS}.`,
      { code: ErrorCode.AssetUploadState },
    )
  }
}

export function assertParts(parts: readonly AssetUploadPartInput[]): void {
  if (parts.length === 0 || parts.length > MAX_MULTIPART_PARTS) {
    throw new SafeError(
      `Between 1 and ${MAX_MULTIPART_PARTS} parts are required.`,
      { code: ErrorCode.AssetUploadState },
    )
  }
  for (const part of parts) assertPartNumber(part.partNumber)
}
