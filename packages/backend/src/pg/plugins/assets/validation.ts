import { ASSET_MIME_TYPES, resolveAssetMime } from '@rblocks/core/cms/assets'
import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'

import type {
  AssetUploadPartInput,
  CreateAssetReplacementUploadInput,
  CreateAssetUploadInput,
} from '#gql-types.js'

import {
  isAcceptedAssetMime,
  isStorageConfigured,
  maxBytesForMime,
} from '#lib/storage/index.js'

import type { AssetUploadInfo } from './sql.js'

const MAX_MULTIPART_PARTS = 10000

export function assertStorageConfigured() {
  if (!isStorageConfigured()) {
    throw new SafeError('Object storage is not configured on this server.', {
      code: ErrorCode.StorageNotConfigured,
    })
  }
}

/** The declared byte size of an upload, refused unless positive and within `maxBytes`. */
export function declaredUploadSize(sizeBytes: string, maxBytes: number | null) {
  const size = Number(sizeBytes)
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new SafeError('A positive file size is required.', {
      code: ErrorCode.AssetTooLarge,
    })
  }
  if (maxBytes != null && size > maxBytes) {
    throw new SafeError(
      `The file exceeds the maximum size of ${maxBytes} bytes for this type.`,
      { code: ErrorCode.AssetTooLarge },
    )
  }
  return size
}

function validateFile(
  input: Pick<CreateAssetUploadInput, 'filename' | 'contentType' | 'sizeBytes'>,
) {
  const contentType = resolveAssetMime(
    input.contentType.toLowerCase(),
    input.filename,
  )
  if (!isAcceptedAssetMime(contentType)) {
    throw new SafeError(`File type ${input.contentType} is not accepted.`, {
      code: ErrorCode.AssetMimeForbidden,
    })
  }
  const sizeBytes = declaredUploadSize(
    input.sizeBytes,
    maxBytesForMime(contentType),
  )
  const entry = ASSET_MIME_TYPES[contentType]
  return {
    filename: input.filename,
    contentType,
    category: entry.category,
    extension: entry.extension,
    sizeBytes,
  }
}

export function validateUploadInput(input: CreateAssetUploadInput) {
  return {
    ...validateFile(input),
    parentId: input.parentId ?? null,
    slug: input.slug,
    name: input.name ?? null,
    orderIndex: input.orderIndex ?? 'a0',
  }
}

export function validateReplacementInput(
  input: CreateAssetReplacementUploadInput,
) {
  return { ...validateFile(input), assetId: input.assetId }
}

export function uploadStateError() {
  return new SafeError(
    'This upload is not in a state that allows this operation.',
    { code: ErrorCode.AssetUploadState },
  )
}

export function partsSizeError() {
  return new SafeError(
    'The uploaded parts do not add up to the declared file size.',
    { code: ErrorCode.AssetUploadState },
  )
}

export function tooLargeError(declaredBytes: number) {
  return new SafeError(
    `The uploaded file is larger than its declared size of ${declaredBytes} bytes.`,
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

export function assertPartNumber(partNumber: number) {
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

export function assertParts(parts: readonly AssetUploadPartInput[]) {
  if (parts.length === 0 || parts.length > MAX_MULTIPART_PARTS) {
    throw new SafeError(
      `Between 1 and ${MAX_MULTIPART_PARTS} parts are required.`,
      { code: ErrorCode.AssetUploadState },
    )
  }
  for (const part of parts) assertPartNumber(part.partNumber)
}
