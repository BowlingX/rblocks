import type { ExternalFieldStatus } from '@rblocks/core/schema'

/** Skeleton count for the entries an external field is still loading. */
export function loadingPlaceholders(
  status: ExternalFieldStatus,
  loaded: number,
  expected: number,
) {
  return status === 'loading' ? Math.max(0, expected - loaded) : 0
}
