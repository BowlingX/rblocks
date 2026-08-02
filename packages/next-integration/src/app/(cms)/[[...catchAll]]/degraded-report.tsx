import type { StaticExternalData } from '@rblocks/core/cms/static'

import { reportDegraded } from './degraded-policy'

export async function DegradedRenderReport({
  external,
  scope,
}: {
  external: StaticExternalData
  scope: string
}) {
  const failures = await external.failures
  if (failures.length === 0) return null
  reportDegraded(`static render for ${scope}`, failures)
  return null
}
