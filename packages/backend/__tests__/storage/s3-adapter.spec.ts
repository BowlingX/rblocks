import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { getStorage } from '#lib/storage/index.js'

import { ensureTestBucket, fixtureBytes } from '../helpers/storage.js'

const PART_SIZE = 5 * 1024 * 1024

async function putFixtureObject() {
  const key = `test/${randomUUID()}.png`
  const bytes = await fixtureBytes('tiny.png')
  const presigned = await getStorage().presignUpload(
    key,
    'image/png',
    bytes.length,
  )
  await fetch(presigned.url, {
    method: 'PUT',
    headers: presigned.headers,
    body: new Uint8Array(bytes),
  })
  return { key, bytes }
}

describe('S3 storage adapter against MinIO', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  test('presigned PUT uploads with the signed content type and head() sees it', async () => {
    const key = `test/${randomUUID()}.png`
    const bytes = await fixtureBytes('tiny.png')
    const presigned = await getStorage().presignUpload(
      key,
      'image/png',
      bytes.length,
    )
    expect(presigned.method).toBe('PUT')
    expect(presigned.headers['content-type']).toBe('image/png')

    const response = await fetch(presigned.url, {
      method: 'PUT',
      headers: presigned.headers,
      body: new Uint8Array(bytes),
    })
    expect(response.ok).toBe(true)

    const stat = await getStorage().head(key)
    expect(stat).not.toBeNull()
    expect(stat?.size).toBe(bytes.length)
    expect(stat?.contentType).toBe('image/png')
    expect(stat?.etag).toBeTruthy()
  })

  test('a PUT with a different content type than signed is rejected', async () => {
    const key = `test/${randomUUID()}.png`
    const bytes = await fixtureBytes('tiny.png')
    const presigned = await getStorage().presignUpload(
      key,
      'image/png',
      bytes.length,
    )

    const response = await fetch(presigned.url, {
      method: 'PUT',
      headers: { 'content-type': 'application/zip' },
      body: new Uint8Array(bytes),
    })
    expect(response.status).toBe(403)
    expect(await getStorage().head(key)).toBeNull()
  })

  test('a presigned PUT cannot replace the object it created', async () => {
    const key = `test/${randomUUID()}.png`
    const bytes = await fixtureBytes('tiny.png')
    const presigned = await getStorage().presignUpload(
      key,
      'image/png',
      bytes.length,
    )
    const put = () =>
      fetch(presigned.url, {
        method: 'PUT',
        headers: presigned.headers,
        body: new Uint8Array(bytes),
      })
    expect((await put()).ok).toBe(true)
    expect((await put()).status).toBe(412)
  })

  test('a presigned PUT refuses a body larger than declared', async () => {
    const key = `test/${randomUUID()}.png`
    const bytes = await fixtureBytes('tiny.png')
    const presigned = await getStorage().presignUpload(
      key,
      'image/png',
      bytes.length - 1,
    )
    const response = await fetch(presigned.url, {
      method: 'PUT',
      headers: presigned.headers,
      body: new Uint8Array(bytes),
    })
    expect(response.status).toBe(403)
  })

  test('getBytes refuses an object larger than finalized', async () => {
    const { key, bytes } = await putFixtureObject()
    await expect(
      getStorage().getBytes(key, { etag: null, maxBytes: bytes.length - 1 }),
    ).rejects.toThrow(/larger than/u)
  })

  test('head() returns null for missing objects', async () => {
    expect(await getStorage().head(`test/${randomUUID()}.png`)).toBeNull()
  })

  test('range get returns the requested prefix bytes', async () => {
    const { key, bytes } = await putFixtureObject()

    const head = await getStorage().getRangeBytes(key, 0, 7)
    expect(Buffer.from(head)).toEqual(bytes.subarray(0, 8))
  })

  test('full multipart lifecycle: create, sign part, put, list, complete', async () => {
    const key = `test/${randomUUID()}.mp4`
    const part = new Uint8Array(PART_SIZE)
    part.set([0x66, 0x74, 0x79, 0x70], 4)

    const { uploadId } = await getStorage().createMultipartUpload(
      key,
      'video/mp4',
    )
    const presigned = await getStorage().presignUploadPart(key, uploadId, 1)
    const response = await fetch(presigned.url, {
      method: 'PUT',
      body: part,
    })
    expect(response.ok).toBe(true)
    const etag = response.headers.get('etag')
    expect(etag).toBeTruthy()

    const parts = await getStorage().listParts(key, uploadId)
    expect(parts).toHaveLength(1)
    expect(parts[0]).toMatchObject({ partNumber: 1, size: PART_SIZE })

    await getStorage().completeMultipartUpload(key, uploadId, [
      { partNumber: 1, etag: etag! },
    ])
    const stat = await getStorage().head(key)
    expect(stat?.size).toBe(PART_SIZE)
    expect(stat?.contentType).toBe('video/mp4')
  })

  test('abortMultipartUpload discards parts and tolerates repeat aborts', async () => {
    const key = `test/${randomUUID()}.mp4`
    const { uploadId } = await getStorage().createMultipartUpload(
      key,
      'video/mp4',
    )
    await getStorage().abortMultipartUpload(key, uploadId)
    await getStorage().abortMultipartUpload(key, uploadId)
    expect(await getStorage().head(key)).toBeNull()
  })

  test('deleteObjects removes objects and ignores missing keys', async () => {
    const { key } = await putFixtureObject()

    await getStorage().deleteObjects([key, `test/${randomUUID()}.missing`])
    expect(await getStorage().head(key)).toBeNull()
  })

  test('getReadUrl serves the object content', async () => {
    const { key, bytes } = await putFixtureObject()

    const url = await getStorage().getReadUrl(key)
    const response = await fetch(url)
    expect(response.ok).toBe(true)
    const body = Buffer.from(await response.arrayBuffer())
    expect(body).toEqual(bytes)
  })

  test('getObjectStream streams the object content and null for missing', async () => {
    const { key, bytes } = await putFixtureObject()

    const object = await getStorage().getObjectStream(key)
    expect(object).not.toBeNull()
    expect(object?.contentLength).toBe(bytes.length)
    expect(object?.contentType).toBe('image/png')
    expect(object?.etag).toBeTruthy()
    const body = Buffer.from(await new Response(object!.body).arrayBuffer())
    expect(body).toEqual(bytes)

    expect(
      await getStorage().getObjectStream(`test/${randomUUID()}.missing`),
    ).toBeNull()
  })

  test('getObjectStream with a range streams exactly the requested bytes', async () => {
    const { key, bytes } = await putFixtureObject()

    const object = await getStorage().getObjectStream(key, {
      start: 2,
      endInclusive: 5,
    })
    expect(object).not.toBeNull()
    expect(object?.contentLength).toBe(4)
    const body = Buffer.from(await new Response(object!.body).arrayBuffer())
    expect(body).toEqual(bytes.subarray(2, 6))
  })
})
