import type { ResolverFailure } from '@rblocks/core/cms/static'

import { cacheLife } from 'next/cache'

const DEGRADED_REVALIDATE_SECONDS = 30

export function reportDegraded(scope: string, failures: ResolverFailure[]) {
  console.error(`[blocks] ${scope} degraded:`, failures)
  cacheLife({ revalidate: DEGRADED_REVALIDATE_SECONDS })
}
