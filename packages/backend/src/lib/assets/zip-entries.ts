import {
  assetMimeEntry,
  KNOWN_ASSET_MIME_TYPES,
} from '@rblocks/core/cms/assets'
import { unzipSync } from 'fflate'

const MIN_CENTRAL_DIRECTORY_ENTRY_BYTES = 46

function zipEntryNames(bytes: Uint8Array) {
  const names = new Set<string>()
  const maxEntries = bytes.length / MIN_CENTRAL_DIRECTORY_ENTRY_BYTES
  let scanned = 0
  try {
    unzipSync(bytes, {
      filter: (file) => {
        scanned += 1
        if (scanned > maxEntries) {
          throw new RangeError('zip entry count exceeds the archive size')
        }
        names.add(file.name)
        return false
      },
    })
  } catch {
    return new Set<string>()
  }
  return names
}

export function zipContainerMime(bytes: Uint8Array) {
  const names = zipEntryNames(bytes)
  return KNOWN_ASSET_MIME_TYPES.find((mime) =>
    assetMimeEntry(mime)?.zipEntries?.every((entry) => names.has(entry)),
  )
}
