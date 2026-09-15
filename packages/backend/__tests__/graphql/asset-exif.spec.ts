import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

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

const AssetExifQuery = graphql(`
  query AssetExif($rowId: UUID!) {
    assets(condition: { rowId: $rowId }) {
      nodes {
        rowId
        exif {
          camera
          lens
          aperture
          exposure
          iso
          focalLength
          capturedAt
        }
      }
    }
  }
`)

describe('asset exif GraphQL field', () => {
  let authHeaders: Headers
  const withExifId = randomUUID()
  const noHighlightsId = randomUUID()

  beforeAll(async () => {
    const user = await createTestUser('asset-exif@test.com')
    const { headers } = await loginTestUser(user.id)
    authHeaders = headers

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: withExifId,
      state: 'ready',
      storageKey: `test/${withExifId}.jpg`,
      contentType: 'image/jpeg',
      sizeBytes: 100,
      exif: {
        Make: 'FUJIFILM',
        Model: 'X-T5',
        LensModel: 'XF23mmF1.4 R',
        FNumber: 1.4,
        ExposureTime: '1/250',
        ISO: 320,
        FocalLength: '23.0 mm',
        DateTimeOriginal: '2026-05-04T10:30:00',
      },
    })
    await seedAssetRow(owner.client, {
      id: noHighlightsId,
      state: 'ready',
      storageKey: `test/${noHighlightsId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
      exif: { ColorSpace: 'sRGB' },
    })
  })

  async function fetchExif(rowId: string) {
    const result = await runAuthenticatedGraphQLQuery(
      AssetExifQuery,
      authHeaders,
      { rowId },
    )
    return firstAssetNode(result)
  }

  test('formats embedded photo tags into display strings', async () => {
    const node = await fetchExif(withExifId)
    const exif = node.exif
    expect(exif).toBeDefined()
    expect(exif?.camera).toBe('FUJIFILM X-T5')
    expect(exif?.lens).toBe('XF23mmF1.4 R')
    expect(exif?.aperture).toBe('f/1.4')
    expect(exif?.exposure).toBe('1/250')
    expect(exif?.iso).toBe('320')
    expect(exif?.focalLength).toBe('23.0 mm')
    expect(exif?.capturedAt).toBe('2026-05-04T10:30:00')
  })

  test('exif is null when the file carries no recognizable photo tags', async () => {
    const node = await fetchExif(noHighlightsId)
    expect(node.exif).toBeNull()
  })
})
