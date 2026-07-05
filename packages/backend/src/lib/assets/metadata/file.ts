import { createHash } from 'node:crypto'

import type { FileMetadata } from './types.js'

import { getExiftool } from './exiftool.js'
import { sanitizeExifTags } from './tags.js'
import { createTempFile } from './temp-file.js'

export async function extractFileMetadata(
  bytes: Uint8Array,
  extension: string,
): Promise<FileMetadata> {
  await using tempFile = await createTempFile(bytes, extension)
  const tags = await getExiftool().read(tempFile.path)
  return {
    kind: 'other',
    exif: sanitizeExifTags(tags as unknown as Record<string, unknown>),
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
}
