import type { IntlShape, MessageDescriptor } from 'react-intl'

import type { AssetErrorReason } from '#gql/graphql.js'

import { errorMessages } from '#errors/error-messages.js'

import type { AssetUppyFile } from './create-asset-uppy.js'
import type { AssetProcessingEntry } from './use-asset-processing.js'

import { messages } from './upload-status.lang.js'

export type UploadFileStatus =
  | 'queued'
  | 'uploading'
  | 'processing'
  | 'analyzing'
  | 'ready'
  | 'failed'

const REASON_MESSAGES: Record<AssetErrorReason, MessageDescriptor> = {
  too_large: errorMessages.ASSET_TOO_LARGE,
  mime_mismatch: messages.mimeMismatch,
  processing_error: messages.processingFailed,
}

export function deriveUploadStatus(
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
): UploadFileStatus {
  if (file.error || processing?.state === 'failed') return 'failed'
  if (processing?.state === 'ready') {
    return processing.classificationStatus === 'pending' ? 'analyzing' : 'ready'
  }
  if (file.progress?.uploadComplete) return 'processing'
  if (file.progress?.uploadStarted) return 'uploading'
  return 'queued'
}

export function deriveUploadError(
  intl: IntlShape,
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
): string | undefined {
  const serverCode = file.meta.serverErrorCode
  if (serverCode && serverCode in errorMessages) {
    return intl.formatMessage(
      errorMessages[serverCode as keyof typeof errorMessages],
    )
  }
  if (processing?.state === 'failed') {
    return intl.formatMessage(
      REASON_MESSAGES[processing.errorReason ?? 'processing_error'],
    )
  }
  return file.error ?? undefined
}

export function isRetryableProcessingFailure(
  processing?: AssetProcessingEntry,
): boolean {
  return (
    processing?.state === 'failed' &&
    processing.errorReason === 'processing_error'
  )
}

export function canRetryUpload(
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
): boolean {
  if (processing?.state !== 'failed') return true
  return isRetryableProcessingFailure(processing) && file.meta.assetId != null
}

export interface UploadRetryActions {
  retryProcessing: (assetId: string) => void
  retryUpload: (fileId: string) => void
}

export function uploadRetryAction(
  file: AssetUppyFile,
  processing: AssetProcessingEntry | undefined,
  actions: UploadRetryActions,
): void {
  const assetId = file.meta.assetId
  if (processing?.state === 'failed' && assetId) {
    actions.retryProcessing(assetId)
  } else {
    actions.retryUpload(file.id)
  }
}

export function uploadFileProps(file: AssetUppyFile) {
  return {
    name: file.name ?? file.id,
    sizeBytes: file.size ?? undefined,
    previewUrl: file.preview,
    mimeType: file.type,
    progress: file.progress?.percentage ?? undefined,
  }
}
