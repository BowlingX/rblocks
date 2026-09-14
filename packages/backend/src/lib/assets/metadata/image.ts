import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { rgbaToThumbHash } from 'thumbhash'

import type { ImageMetadata } from './types.js'

import { getExiftool } from './exiftool.js'
import { sanitizeExifTags } from './tags.js'
import { createTempFile } from './temp-file.js'

async function computeThumbhash(bytes: Uint8Array): Promise<string> {
  const { data, info } = await sharp(bytes)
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

export async function extractImageMetadata(
  bytes: Uint8Array,
  extension: string,
): Promise<ImageMetadata> {
  const [meta, thumbhash, tags] = await Promise.all([
    sharp(bytes).metadata(),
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
