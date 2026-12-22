import { createHash } from 'node:crypto'
import { rgbaToThumbHash } from 'thumbhash'

import { openImage, readImageHeader } from '#lib/assets/open-image.js'

import type { ImageMetadata } from './types.js'

import { getExiftool } from './exiftool.js'
import { sanitizeExifTags } from './tags.js'
import { createTempFile } from './temp-file.js'

async function computeThumbhash(bytes: Uint8Array): Promise<string> {
  const { data, info } = await openImage(bytes)
    .rotate()
    .resize(100, 100, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return Buffer.from(rgbaToThumbHash(info.width, info.height, data)).toString(
    'base64',
  )
}

async function readExifTags(bytes: Uint8Array, extension: string) {
  await using tempFile = await createTempFile(bytes, extension)
  return await getExiftool().read(tempFile.path)
}

/** Null when the image declares more pixels than the server decodes. */
export async function extractImageMetadata(
  bytes: Uint8Array,
  extension: string,
): Promise<ImageMetadata | null> {
  const meta = await readImageHeader(bytes)
  if (!meta) return null
  const [thumbhash, tags] = await Promise.all([
    computeThumbhash(bytes),
    readExifTags(bytes, extension),
  ])
  const swapped = (meta.orientation ?? 1) >= 5
  const width = (swapped ? meta.height : meta.width) ?? null
  const height = (swapped ? meta.width : meta.height) ?? null
  return {
    kind: 'image',
    width,
    height,
    exif: sanitizeExifTags(tags as unknown as Record<string, unknown>),
    thumbhash,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
}
