import type { ResolverFailure } from '@rblocks/core/cms/static'

import { cacheLife } from 'next/cache'

export function reportDegraded(scope: string, failures: ResolverFailure[]) {
  console.error(`[blocks] ${scope} degraded:`, failures)
  cacheLife('cms-degraded')
}
