import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test, vi } from 'vitest'

import { config } from '#config.js'
import { getClassifier } from '#lib/assets/classification/index.js'
import { getStorage } from '#lib/storage/index.js'
import { processAsset } from '#worker/tasks/process-asset.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  ensureTestBucket,
  objectDeletionQueued,
  seedAssetRow,
  uploadFixture,
} from '../helpers/storage.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

vi.mock('#lib/assets/classification/index.js', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('#lib/assets/classification/index.js')
  >()),
  getClassifier: vi.fn(() => null),
}))

setup()

interface AssetStateRow {
  state: string
  content_type: string
  width: number | null
  height: number | null
  duration_seconds: number | null
  thumbhash: string | null
  sha256: string | null
  exif: Record<string, unknown> | null
  error_reason: string | null
  classification_status: string
}

async function seedUploadedAsset(
  fixture: string,
  contentType: string,
  extension: string,
): Promise<string> {
  const id = randomUUID()
  const storageKey = `test/${id}.${extension}`
  const bytes = await uploadFixture(storageKey, fixture, contentType)
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'uploaded',
    storageKey,
    contentType,
    sizeBytes: bytes.length,
  })
  return id
}

async function readAsset(id: string): Promise<AssetStateRow | undefined> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<AssetStateRow>(
    `select state, content_type, width, height, duration_seconds, thumbhash, sha256, exif, error_reason, classification_status
     from app_public.asset where id = $1`,
    [id],
  )
  return rows[0]
}

describe('processAsset task', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  test('extracts image metadata and marks the asset ready', async () => {
    const id = await seedUploadedAsset('tiny.png', 'image/png', 'png')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'ready',
      content_type: 'image/png',
      width: 64,
      height: 48,
      classification_status: 'skipped',
    })
    expect(asset?.thumbhash).toBeTruthy()
    expect(asset?.sha256).toMatch(/^[0-9a-f]{64}$/u)
    expect(asset?.exif).toBeTruthy()
    expect(JSON.stringify(asset?.exif)).not.toMatch(/gps/iu)
  })

  test('extracts video metadata without leaking the probed path', async () => {
    const id = await seedUploadedAsset('tiny.mp4', 'video/mp4', 'mp4')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'ready',
      width: 64,
      height: 48,
      classification_status: 'skipped',
    })
    expect(asset?.duration_seconds).toBeGreaterThan(0)
    const serialized = JSON.stringify(asset?.exif)
    expect(serialized).not.toMatch(/X-Amz|filename|http/iu)
    expect(serialized).not.toContain('tags')
  })

  test('extracts pdf metadata', async () => {
    const id = await seedUploadedAsset('tiny.pdf', 'application/pdf', 'pdf')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset?.state).toBe('ready')
    expect(asset?.classification_status).toBe('skipped')
    expect(asset?.sha256).toMatch(/^[0-9a-f]{64}$/u)
  })

  test('accepts zip containers carrying the declared type entries', async () => {
    const id = await seedUploadedAsset(
      'tiny.lottie',
      'application/zip+dotlottie',
      'lottie',
    )
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    expect(await readAsset(id)).toMatchObject({
      state: 'ready',
      content_type: 'application/zip+dotlottie',
    })
  })

  test('fails assets whose magic bytes do not match the declared category', async () => {
    const id = await seedUploadedAsset('tiny.pdf', 'image/png', 'png')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'failed',
      error_reason: 'mime_mismatch',
    })

    expect(await objectDeletionQueued(`delete-asset-object:${id}`)).toBe(true)
  })

  test('accepts detected mime differing from the declared one within the same category', async () => {
    const id = await seedUploadedAsset('tiny.jpg', 'image/png', 'png')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset).toMatchObject({ state: 'ready', content_type: 'image/jpeg' })
  })

  test('skips assets that are not in a processable state', async () => {
    const id = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'expired',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
    })
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))
    expect((await readAsset(id))?.state).toBe('expired')
  })

  test('enqueues classification for images when a classifier is configured', async () => {
    vi.mocked(getClassifier).mockReturnValueOnce({
      provider: 'test',
      model: 'test-model',
      classifyImage: async () => ({ alt: 'alt', tags: [] }),
    })
    const id = await seedUploadedAsset('tiny.png', 'image/png', 'png')
    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    expect((await readAsset(id))?.classification_status).toBe('pending')

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query(
      `select queue_name from graphile_worker.jobs
       where task_identifier = 'classifyAsset' and key = $1`,
      [`classify-asset:${id}`],
    )
    expect(rows).toEqual([{ queue_name: 'classify' }])
  })

  test('skips classification once the daily budget is spent', async () => {
    vi.mocked(getClassifier).mockReturnValueOnce({
      provider: 'test',
      model: 'test-model',
      classifyImage: async () => ({ alt: 'alt', tags: [] }),
    })
    const limit = config.ASSET_CLASSIFICATION_DAILY_LIMIT
    Object.assign(config, { ASSET_CLASSIFICATION_DAILY_LIMIT: 0 })
    try {
      const id = await seedUploadedAsset('tiny.png', 'image/png', 'png')
      await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))
      expect((await readAsset(id))?.classification_status).toBe('skipped')
    } finally {
      Object.assign(config, { ASSET_CLASSIFICATION_DAILY_LIMIT: limit })
    }
  })

  test('processes svg uploads validated by sharp rasterization', async () => {
    const id = randomUUID()
    const storageKey = `test/${id}.svg`
    const bytes = await uploadFixture(
      storageKey,
      'tiny.svg',
      'application/octet-stream',
    )
    {
      await using owner = await openOwnerClient()
      await seedAssetRow(owner.client, {
        id,
        state: 'uploaded',
        storageKey,
        contentType: 'image/svg+xml',
        sizeBytes: bytes.length,
      })
    }

    await processAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'ready',
      content_type: 'image/svg+xml',
      width: 64,
      height: 48,
    })
    expect(asset?.thumbhash).toBeTruthy()

    const stat = await getStorage().head(storageKey)
    expect(stat?.contentType).toBe('application/octet-stream')
  })

  test('fails svg-declared uploads whose bytes sharp cannot rasterize', async () => {
    const id = randomUUID()
    const storageKey = `test/${id}.svg`
    const bytes = await uploadFixture(
      storageKey,
      'tiny.pdf',
      'application/octet-stream',
    )
    {
      await using owner = await openOwnerClient()
      await seedAssetRow(owner.client, {
        id,
        state: 'uploaded',
        storageKey,
        contentType: 'image/svg+xml',
        sizeBytes: bytes.length,
      })
    }

    await expect(
      processAsset(
        { assetId: id },
        buildPoolHelpers(getDbPool(), { attempts: 3, maxAttempts: 3 }),
      ),
    ).rejects.toThrow(/corrupt|unsupported|Input/iu)

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'failed',
      error_reason: 'processing_error',
    })
  })

  test('marks the asset failed on the final attempt of an infrastructure error', async () => {
    const id = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'uploaded',
      storageKey: `test/${id}-missing.png`,
      contentType: 'image/png',
      sizeBytes: 10,
    })

    await expect(
      processAsset(
        { assetId: id },
        buildPoolHelpers(getDbPool(), { attempts: 3, maxAttempts: 3 }),
      ),
    ).rejects.toThrow(/NoSuchKey|not exist/u)

    const asset = await readAsset(id)
    expect(asset).toMatchObject({
      state: 'failed',
      error_reason: 'processing_error',
    })
  })
})
