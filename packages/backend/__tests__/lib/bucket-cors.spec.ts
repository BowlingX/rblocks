import {
  CreateBucketCommand,
  DeleteBucketCommand,
  GetBucketCorsCommand,
} from '@aws-sdk/client-s3'
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { applyBucketCors } from '#lib/storage/bucket-cors.js'
import { storageConfig } from '#lib/storage/index.js'
import { createS3Client } from '#lib/storage/s3.js'

const storage = {
  ...storageConfig(),
  bucket: `cors-${randomBytes(4).toString('hex')}`,
}
const client = createS3Client(storage)

beforeAll(async () => {
  await client.send(new CreateBucketCommand({ Bucket: storage.bucket }))
})

afterAll(async () => {
  try {
    await client.send(new DeleteBucketCommand({ Bucket: storage.bucket }))
  } finally {
    client.destroy()
  }
})

describe('applyBucketCors', () => {
  test('lets the trusted origins upload, replacing earlier rules', async () => {
    await applyBucketCors(storage, ['https://old.example.com'])
    await applyBucketCors(storage, ['https://www.example.com'])

    const { CORSRules } = await client.send(
      new GetBucketCorsCommand({ Bucket: storage.bucket }),
    )
    expect(CORSRules).toMatchObject([
      {
        AllowedOrigins: ['https://www.example.com'],
        AllowedMethods: ['GET', 'PUT'],
        AllowedHeaders: expect.arrayContaining([
          'content-type',
          'if-none-match',
        ]),
        ExposeHeaders: ['ETag', 'Location'],
      },
    ])
  })
})
