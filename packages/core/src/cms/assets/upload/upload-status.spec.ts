import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import type { AssetUppyFile } from './create-asset-uppy.js'
import type { AssetProcessingEntry } from './use-asset-processing.js'

import {
  canRetryUpload,
  concernsUploads,
  deriveUploadError,
  deriveUploadStatus,
  isRetryableProcessingFailure,
  uploadFileProps,
  uploadRetryAction,
} from './upload-status.js'

const intl = createIntl({ locale: 'en', defaultLocale: 'en' })

function fileWith(overrides: {
  error?: string
  uploadStarted?: number | null
  uploadComplete?: boolean
  serverErrorCode?: string
  assetId?: string
}): AssetUppyFile {
  return {
    error: overrides.error ?? null,
    meta: {
      serverErrorCode: overrides.serverErrorCode,
      assetId: overrides.assetId,
    },
    progress: {
      uploadStarted: overrides.uploadStarted ?? null,
      uploadComplete: overrides.uploadComplete ?? false,
    },
  } as unknown as AssetUppyFile
}

function failedWith(
  errorReason: AssetProcessingEntry['errorReason'],
): AssetProcessingEntry {
  return { state: 'failed', errorReason, classificationStatus: null }
}

describe('deriveUploadStatus', () => {
  it('is queued before the upload starts', () => {
    expect(deriveUploadStatus(fileWith({}))).toBe('queued')
  })

  it('is uploading while bytes move', () => {
    expect(deriveUploadStatus(fileWith({ uploadStarted: 1 }))).toBe('uploading')
  })

  it('is processing after the upload completes', () => {
    expect(
      deriveUploadStatus(fileWith({ uploadStarted: 1, uploadComplete: true })),
    ).toBe('processing')
  })

  it('is analyzing while ready but classification is still pending', () => {
    expect(
      deriveUploadStatus(fileWith({ uploadStarted: 1, uploadComplete: true }), {
        state: 'ready',
        errorReason: null,
        classificationStatus: 'pending',
      }),
    ).toBe('analyzing')
  })

  it('follows the backend lifecycle to ready', () => {
    for (const classificationStatus of [
      'completed',
      'failed',
      'skipped',
      null,
    ] as const) {
      expect(
        deriveUploadStatus(
          fileWith({ uploadStarted: 1, uploadComplete: true }),
          { state: 'ready', errorReason: null, classificationStatus },
        ),
      ).toBe('ready')
    }
  })

  it('fails on a file error or backend failure', () => {
    expect(deriveUploadStatus(fileWith({ error: 'boom' }))).toBe('failed')
    expect(
      deriveUploadStatus(
        fileWith({ uploadStarted: 1, uploadComplete: true }),
        failedWith('processing_error'),
      ),
    ).toBe('failed')
  })
})

describe('deriveUploadError', () => {
  it('resolves known server error codes to translated messages', () => {
    const message = deriveUploadError(
      intl,
      fileWith({ serverErrorCode: 'ASSET_TOO_LARGE' }),
    )
    expect(message).toBeTruthy()
    expect(message).not.toBe('ASSET_TOO_LARGE')
  })

  it('maps each processing failure reason to its own message', () => {
    const tooLarge = deriveUploadError(
      intl,
      fileWith({}),
      failedWith('too_large'),
    )
    const mismatch = deriveUploadError(
      intl,
      fileWith({}),
      failedWith('mime_mismatch'),
    )
    const crashed = deriveUploadError(
      intl,
      fileWith({}),
      failedWith('processing_error'),
    )
    expect(tooLarge).toBe('This file exceeds the maximum allowed size.')
    expect(mismatch).toBe('The file content does not match its file type.')
    expect(crashed).toBe('Processing failed on the server.')
  })

  it('falls back to the generic processing message without a reason', () => {
    expect(deriveUploadError(intl, fileWith({}), failedWith(null))).toBe(
      'Processing failed on the server.',
    )
  })

  it('falls back to the raw file error', () => {
    expect(deriveUploadError(intl, fileWith({ error: 'boom' }))).toBe('boom')
  })

  it('returns undefined without any error source', () => {
    expect(deriveUploadError(intl, fileWith({}))).toBeUndefined()
  })
})

describe('uploadFileProps', () => {
  it('maps uppy file fields with fallbacks', () => {
    const file = {
      id: 'uppy-1',
      name: null,
      size: null,
      type: 'image/png',
      preview: 'blob:thumb',
      progress: { percentage: 40 },
    } as unknown as AssetUppyFile
    expect(uploadFileProps(file)).toEqual({
      name: 'uppy-1',
      sizeBytes: undefined,
      previewUrl: 'blob:thumb',
      mimeType: 'image/png',
      progress: 40,
    })
  })
})

describe('canRetryUpload and uploadRetryAction', () => {
  const withAssetId = {
    id: 'uppy-1',
    meta: { assetId: 'asset-1' },
  } as unknown as AssetUppyFile

  it('routes server-side failures to a processing retry', () => {
    const calls: string[] = []
    uploadRetryAction(withAssetId, failedWith('processing_error'), {
      retryProcessing: (assetId) => calls.push(`processing:${assetId}`),
      retryUpload: (fileId) => calls.push(`upload:${fileId}`),
    })
    expect(calls).toEqual(['processing:asset-1'])
  })

  it('routes upload failures to an upload retry', () => {
    const calls: string[] = []
    uploadRetryAction(withAssetId, undefined, {
      retryProcessing: (assetId) => calls.push(`processing:${assetId}`),
      retryUpload: (fileId) => calls.push(`upload:${fileId}`),
    })
    expect(calls).toEqual(['upload:uppy-1'])
  })

  it('permits retries for upload failures and retryable processing crashes only', () => {
    expect(canRetryUpload(withAssetId)).toBe(true)
    expect(canRetryUpload(withAssetId, failedWith('processing_error'))).toBe(
      true,
    )
    expect(canRetryUpload(withAssetId, failedWith('mime_mismatch'))).toBe(false)
    expect(canRetryUpload(withAssetId, failedWith('too_large'))).toBe(false)
  })
})

describe('isRetryableProcessingFailure', () => {
  it('only allows retrying processing crashes', () => {
    expect(isRetryableProcessingFailure(failedWith('processing_error'))).toBe(
      true,
    )
    expect(isRetryableProcessingFailure(failedWith('mime_mismatch'))).toBe(
      false,
    )
    expect(isRetryableProcessingFailure(failedWith('too_large'))).toBe(false)
    expect(
      isRetryableProcessingFailure({
        state: 'ready',
        errorReason: null,
        classificationStatus: null,
      }),
    ).toBe(false)
    expect(isRetryableProcessingFailure()).toBe(false)
  })
})

describe('concernsUploads', () => {
  it('matches the asset of an upload', () => {
    const files = [fileWith({ assetId: 'a' })]
    expect(concernsUploads(files, 'a')).toBe(true)
    expect(concernsUploads(files, 'b')).toBe(false)
  })

  it('accepts every asset while an upload waits for its asset id', () => {
    expect(
      concernsUploads([fileWith({}), fileWith({ assetId: 'a' })], 'b'),
    ).toBe(true)
  })

  it('stops accepting every asset once that upload failed', () => {
    expect(concernsUploads([fileWith({ error: 'boom' })], 'b')).toBe(false)
  })

  it('concerns nothing without uploads', () => {
    expect(concernsUploads([], 'a')).toBe(false)
  })
})
