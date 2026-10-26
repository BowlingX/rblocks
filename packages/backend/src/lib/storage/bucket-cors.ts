import { PutBucketCorsCommand } from '@aws-sdk/client-s3'

import type { StorageConfig } from './types.js'

import { createS3Client } from './s3.js'

/** Browsers upload straight to presigned URLs; single-part uploads send `If-None-Match` so a URL creates its object only once. */
export async function applyBucketCors(
  storage: StorageConfig,
  origins: readonly string[],
) {
  const client = createS3Client(storage)
  try {
    await client.send(
      new PutBucketCorsCommand({
        Bucket: storage.bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: [...origins],
              AllowedMethods: ['GET', 'PUT'],
              AllowedHeaders: [
                'Authorization',
                'x-amz-date',
                'x-amz-content-sha256',
                'content-type',
                'if-none-match',
              ],
              ExposeHeaders: ['ETag', 'Location'],
              MaxAgeSeconds: 3000,
            },
          ],
        },
      }),
    )
  } finally {
    client.destroy()
  }
}
