import { thumbHashToDataURL } from 'thumbhash'

const CACHE_LIMIT = 500

const cache = new Map<string, string | undefined>()

export function thumbhashToDataUrl(hash?: string | null): string | undefined {
  if (!hash) return undefined
  if (cache.has(hash)) return cache.get(hash)
  let dataUrl: string | undefined
  try {
    dataUrl = thumbHashToDataURL(
      Uint8Array.from(atob(hash), (c) => c.codePointAt(0)!),
    )
  } catch {
    dataUrl = undefined
  }
  if (cache.size >= CACHE_LIMIT) {
    cache.clear()
  }
  cache.set(hash, dataUrl)
  return dataUrl
}
