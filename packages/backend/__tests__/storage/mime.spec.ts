import {
  ALLOWED_ASSET_MIME_TYPES,
  assetCategoryForMime,
  assetExtensionForMime,
  isAllowedAssetMime,
} from '@rblocks/core/cms/assets'
import { describe, expect, test } from 'vitest'

import { config } from '#config.js'
import {
  maxBytesForMime,
  storageUploadContentType,
} from '#lib/storage/index.js'

describe('asset mime whitelist', () => {
  test('accepts the documented image, video and file types', () => {
    expect(isAllowedAssetMime('image/jpeg')).toBe(true)
    expect(isAllowedAssetMime('video/mp4')).toBe(true)
    expect(isAllowedAssetMime('application/pdf')).toBe(true)
    expect(ALLOWED_ASSET_MIME_TYPES.length).toBeGreaterThanOrEqual(10)
  })

  test('rejects unknown types', () => {
    expect(isAllowedAssetMime('application/zip')).toBe(false)
    expect(isAllowedAssetMime('text/html')).toBe(false)
  })

  test('maps mime types to categories and storage-key extensions', () => {
    expect(assetCategoryForMime('image/webp')).toBe('image')
    expect(assetCategoryForMime('video/quicktime')).toBe('video')
    expect(assetCategoryForMime('application/pdf')).toBe('other')
    expect(assetExtensionForMime('image/jpeg')).toBe('jpg')
    expect(assetExtensionForMime('video/quicktime')).toBe('mov')
    expect(assetCategoryForMime('application/zip')).toBeNull()
    expect(assetExtensionForMime('application/zip')).toBeNull()
  })

  test('svg is accepted as a non-sniffable image stored as octet-stream', () => {
    expect(isAllowedAssetMime('image/svg+xml')).toBe(true)
    expect(assetCategoryForMime('image/svg+xml')).toBe('image')
    expect(assetExtensionForMime('image/svg+xml')).toBe('svg')
    expect(maxBytesForMime('image/svg+xml')).toBe(config.ASSET_MAX_BYTES_SVG)
    expect(storageUploadContentType('image/svg+xml')).toBe(
      'application/octet-stream',
    )
    expect(storageUploadContentType('image/png')).toBe('image/png')
  })

  test('resolves per-category size caps from config', () => {
    expect(maxBytesForMime('image/png')).toBe(config.ASSET_MAX_BYTES_IMAGE)
    expect(maxBytesForMime('video/mp4')).toBe(config.ASSET_MAX_BYTES_VIDEO)
    expect(maxBytesForMime('application/pdf')).toBe(
      config.ASSET_MAX_BYTES_OTHER,
    )
    expect(maxBytesForMime('application/zip')).toBeNull()
  })
})
