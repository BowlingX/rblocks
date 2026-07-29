import type { StaticExternalData } from '@rblocks/core/cms/static'

import { reportDegraded } from './degraded-policy'

export async function DegradedRenderReport({
  external,
  slug,
}: {
  external: StaticExternalData
  slug: string
}) {
  const failures = await external.failures
  if (failures.length === 0) return null
  reportDegraded(`static render for "${slug}"`, failures)
  return null
}
