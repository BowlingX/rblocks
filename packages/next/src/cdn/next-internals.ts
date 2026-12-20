import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const FILE_SYSTEM_CACHE =
  'next/dist/server/lib/incremental-cache/file-system-cache.js'

/** Whether this Next.js version still ships the default cache handler the CDN cache handler wraps. */
export function hasCacheInternals() {
  try {
    require.resolve(FILE_SYSTEM_CACHE)
    return true
  } catch {
    return false
  }
}

/** Next.js's default cache handler class, the same module instance the server uses. */
export function fileSystemCache() {
  const { default: FileSystemCache } = require(
    FILE_SYSTEM_CACHE,
  ) as typeof import('next/dist/server/lib/incremental-cache/file-system-cache.js')
  return FileSystemCache
}
