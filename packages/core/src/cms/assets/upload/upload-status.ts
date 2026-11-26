import type { IntlShape, MessageDescriptor } from 'react-intl'

import type { AssetErrorReason } from '#gql/graphql.js'

import { errorMessages } from '#errors/error-messages.js'
import { messageFor } from '#utils/message-for.js'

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
) {
  if (file.error || processing?.state === 'failed') return 'failed'
  if (processing?.state === 'ready') {
    return processing.classificationStatus === 'pending' ? 'analyzing' : 'ready'
  }
  if (file.progress?.uploadComplete) return 'processing'
  if (file.progress?.uploadStarted) return 'uploading'
  return 'queued'
}

/** What an upload shows: its status, the percent sent while `uploading` and its error once `failed`. */
export function describeUpload(
  intl: IntlShape,
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
) {
  const status: UploadFileStatus = deriveUploadStatus(file, processing)
  return {
    status,
    progress:
      status === 'uploading' ? (file.progress?.percentage ?? null) : null,
    errorMessage:
      status === 'failed'
        ? deriveUploadError(intl, file, processing)
        : undefined,
  }
}

/** Whether an asset event can concern one of the uploads; while a live upload waits for its asset id, every event counts. */
export function concernsUploads(
  files: readonly AssetUppyFile[],
  assetId: string,
) {
  return files.some(
    (file) =>
      file.meta.assetId === assetId || (!file.meta.assetId && !file.error),
  )
}

export function deriveUploadError(
  intl: IntlShape,
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
) {
  const serverMessage = messageFor(errorMessages, file.meta.serverErrorCode)
  if (serverMessage) return intl.formatMessage(serverMessage)
  if (processing?.state === 'failed') {
    return intl.formatMessage(
      REASON_MESSAGES[processing.errorReason ?? 'processing_error'],
    )
  }
  return file.error ?? undefined
}

export function isRetryableProcessingFailure(
  processing?: AssetProcessingEntry,
) {
  return (
    processing?.state === 'failed' &&
    processing.errorReason === 'processing_error'
  )
}

export function canRetryUpload(
  file: AssetUppyFile,
  processing?: AssetProcessingEntry,
) {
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
) {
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
  }
}
