import { createHmac, randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow } from '../helpers/storage.js'
import {
  createTestUser,
  firstAssetNode,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
} from '../helpers/utils.js'

setup()

const AssetDeliveryQuery = graphql(`
  query AssetDelivery($rowId: UUID!) {
    assets(condition: { rowId: $rowId }) {
      nodes {
        rowId
        state
        category
        thumbnailUrl
        previewUrl
        downloadUrl
      }
    }
  }
`)

function expectedRenditionUrl(storageKey: string, size: number): string {
  const source = Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
  const path = `/rs:fit:${size}:${size}/f:webp/${source}`
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${config.IMGPROXY_URL!.replace(/\/+$/u, '')}/${signature}${path}`
}

describe('asset delivery GraphQL fields', () => {
  let authHeaders: Headers
  const readyImageId = randomUUID()
  const readyImageKey = `test/${readyImageId}.png`
  const pendingImageId = randomUUID()
  const readyFileId = randomUUID()

  beforeAll(async () => {
    const user = await createTestUser('asset-delivery@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: readyImageId,
      state: 'ready',
      storageKey: readyImageKey,
      contentType: 'image/png',
      sizeBytes: 100,
    })
    await seedAssetRow(owner.client, {
      id: pendingImageId,
      state: 'pending',
      storageKey: `test/${pendingImageId}.png`,
      contentType: 'image/png',
    })
    await seedAssetRow(owner.client, {
      id: readyFileId,
      state: 'ready',
      storageKey: `test/${readyFileId}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 100,
    })
  })

  async function fetchDelivery(rowId: string) {
    const result = await runAuthenticatedGraphQLQuery(
      AssetDeliveryQuery,
      authHeaders,
      { rowId },
    )
    return firstAssetNode(result)
  }

  test('ready images expose exactly signed rendition urls', async () => {
    const node = await fetchDelivery(readyImageId)

    expect(node.thumbnailUrl).toBe(
      expectedRenditionUrl(readyImageKey, config.ASSET_THUMBNAIL_SIZE),
    )
    expect(node.thumbnailUrl).toContain('/rs:fit:640:640/')
    expect(node.previewUrl).toBe(
      expectedRenditionUrl(readyImageKey, config.ASSET_PREVIEW_SIZE),
    )
    expect(node.previewUrl).toContain('/rs:fit:1600:1600/')
  })

  test('rendition urls are null for pending uploads and non-images', async () => {
    const pending = await fetchDelivery(pendingImageId)
    expect(pending.state).toBe('pending')
    expect(pending.thumbnailUrl).toBeNull()
    expect(pending.previewUrl).toBeNull()

    const file = await fetchDelivery(readyFileId)
    expect(file.category).toBe('other')
    expect(file.thumbnailUrl).toBeNull()
    expect(file.previewUrl).toBeNull()
  })

  test('downloadUrl is the request-origin download endpoint for verified assets and null before upload', async () => {
    const image = await fetchDelivery(readyImageId)
    expect(image.downloadUrl).toMatch(/^https?:\/\//u)
    expect(image.downloadUrl).toContain(`/api/assets/${readyImageId}/download`)

    const file = await fetchDelivery(readyFileId)
    expect(file.downloadUrl).toContain(`/api/assets/${readyFileId}/download`)

    const pending = await fetchDelivery(pendingImageId)
    expect(pending.downloadUrl).toBeNull()
  })
})
