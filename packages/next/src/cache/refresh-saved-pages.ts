import type { fileSystemCache } from '#cdn/next-internals.js'

import { isProductionBuild } from '#production-build.js'

import { SITE_TAG } from './site-tag.js'

type FileSystemCache = ReturnType<typeof fileSystemCache>

/** Next.js saves pages to disk but remembers revalidated tags only in memory, so after a restart outdated pages would count as fresh. Marks them all as stale instead of expired, which still serves them while the backend is down. */
export function refreshSavedPages(Handler: FileSystemCache): FileSystemCache {
  if (isProductionBuild()) return Handler
  let refreshed = false
  return class extends Handler {
    constructor(...args: ConstructorParameters<FileSystemCache>) {
      super(...args)
      if (refreshed) return
      refreshed = true
      void this.revalidateTag(SITE_TAG, {})
    }
  }
}
