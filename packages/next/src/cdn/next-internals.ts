import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const FILE_SYSTEM_CACHE =
  'next/dist/server/lib/incremental-cache/file-system-cache.js'
const USE_CACHE_HANDLERS = 'next/dist/server/use-cache/handlers.js'

/** Whether this Next.js version still ships the cache modules the rblocks cache handler builds on. */
export function hasCacheInternals() {
  try {
    require.resolve(FILE_SYSTEM_CACHE)
    require.resolve(USE_CACHE_HANDLERS)
    return true
  } catch {
    return false
  }
}

/** The `use cache` handlers the server registered, which Next.js tells about every tag it revalidates. */
export function useCacheHandlers() {
  const { getCacheHandlers } = require(
    USE_CACHE_HANDLERS,
  ) as typeof import('next/dist/server/use-cache/handlers.js')
  return getCacheHandlers() ?? []
}

/** Next.js's default cache handler class, the same module instance the server uses. */
export function fileSystemCache() {
  const { default: FileSystemCache } = require(
    FILE_SYSTEM_CACHE,
  ) as typeof import('next/dist/server/lib/incremental-cache/file-system-cache.js')
  return FileSystemCache
}
