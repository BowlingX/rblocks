import type {
  ResolverFailure,
  StaticExternalData,
} from '@rblocks/core/cms/static'

import { cacheLife } from 'next/cache'

import { appById } from '../apps.js'

export function reportDegraded(
  appId: string,
  scope: string,
  failures: ResolverFailure[],
) {
  appById(appId).onDegraded(scope, failures)
  cacheLife('cms-degraded')
}

export async function DegradedRenderReport({
  appId,
  external,
  scope,
}: {
  appId: string
  external: StaticExternalData
  scope: string
}) {
  const failures = await external.failures
  if (failures.length === 0) return null
  reportDegraded(appId, `static render for ${scope}`, failures)
  return null
}
