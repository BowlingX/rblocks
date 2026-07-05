import { randomUUID } from 'node:crypto'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

import { getClassifier } from '#lib/assets/classification/index.js'
import { classifyAsset } from '#worker/tasks/classify-asset.js'

import {
  ensureTestBucket,
  seedAssetRow,
  uploadFixture,
} from '../helpers/storage.js'
import { openOwnerClient, setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

vi.mock('#lib/assets/classification/index.js', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('#lib/assets/classification/index.js')
  >()),
  getClassifier: vi.fn(() => null),
}))

setup()

interface ClassificationRow {
  alt_text: string | null
  tags: string[]
  classification_status: string
  classification_provider: string | null
  classification_model: string | null
  classified_at: string | null
}

async function seedReadyImage(altText?: string): Promise<string> {
  const id = randomUUID()
  const storageKey = `test/${id}.png`
  const bytes = await uploadFixture(storageKey, 'tiny.png', 'image/png')
  await using owner = await openOwnerClient()
  await seedAssetRow(owner.client, {
    id,
    state: 'ready',
    storageKey,
    contentType: 'image/png',
    sizeBytes: bytes.length,
  })
  if (altText) {
    await owner.client.query(
      `update app_public.asset set alt_text = $2 where id = $1`,
      [id, altText],
    )
  }
  return id
}

async function readClassification(
  id: string,
): Promise<ClassificationRow | undefined> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<ClassificationRow>(
    `select alt_text, tags, classification_status, classification_provider, classification_model, classified_at
     from app_public.asset where id = $1`,
    [id],
  )
  return rows[0]
}

const stubClassifier = {
  provider: 'test',
  model: 'test-model',
  classifyImage: vi.fn(async () => ({
    alt: 'A generated description',
    tags: ['generated', 'test'],
  })),
}

describe('classifyAsset task', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  beforeEach(() => {
    stubClassifier.classifyImage.mockClear()
    vi.mocked(getClassifier).mockReturnValue(null)
  })

  test('marks classification skipped when no classifier is configured', async () => {
    const id = await seedReadyImage()
    await classifyAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const row = await readClassification(id)
    expect(row?.classification_status).toBe('skipped')
    expect(row?.alt_text).toBeNull()
  })

  test('stores classifier results with provenance', async () => {
    vi.mocked(getClassifier).mockReturnValue(stubClassifier)
    const id = await seedReadyImage()
    await classifyAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const row = await readClassification(id)
    expect(row).toMatchObject({
      alt_text: 'A generated description',
      tags: ['generated', 'test'],
      classification_status: 'completed',
      classification_provider: 'test',
      classification_model: 'test-model',
    })
    expect(row?.classified_at).not.toBeNull()
    expect(stubClassifier.classifyImage).toHaveBeenCalledTimes(1)
  })

  test('never overwrites user-provided alt text', async () => {
    vi.mocked(getClassifier).mockReturnValue(stubClassifier)
    const id = await seedReadyImage('Hand-written alt')
    await classifyAsset({ assetId: id }, buildPoolHelpers(getDbPool()))

    const row = await readClassification(id)
    expect(row?.alt_text).toBe('Hand-written alt')
    expect(row?.tags).toEqual(['generated', 'test'])
  })

  test('skips assets that are not ready or already classified', async () => {
    vi.mocked(getClassifier).mockReturnValue(stubClassifier)
    const id = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id,
      state: 'processing',
      storageKey: `test/${id}.png`,
      contentType: 'image/png',
      sizeBytes: 10,
    })
    await classifyAsset({ assetId: id }, buildPoolHelpers(getDbPool()))
    expect(stubClassifier.classifyImage).not.toHaveBeenCalled()
  })

  test('marks classification failed on the final attempt without touching readiness', async () => {
    vi.mocked(getClassifier).mockReturnValue({
      ...stubClassifier,
      classifyImage: vi.fn(async () => {
        throw new Error('network down')
      }),
    })
    const id = await seedReadyImage()
    await classifyAsset(
      { assetId: id },
      buildPoolHelpers(getDbPool(), { attempts: 3, maxAttempts: 3 }),
    )

    const row = await readClassification(id)
    expect(row?.classification_status).toBe('failed')

    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{ state: string }>(
      `select state from app_public.asset where id = $1`,
      [id],
    )
    expect(rows[0]?.state).toBe('ready')
  })
})
