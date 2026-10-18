'use server'

import type { ResolveRequest } from '@rblocks/core/cms'

import { PreviewAccessError } from '@rblocks/core/preview'

import { appById } from '../apps.js'
import { getPreviewRuntime } from './runtime.js'

/** Refetch actions capture only the app ID. Credentials and settings come from the current request. */
export async function resolvePreview(
  appId: string,
  requests: ResolveRequest[],
) {
  const runtime = await getPreviewRuntime(appById(appId))
  if (!runtime) throw new PreviewAccessError()
  return runtime.resolve(requests)
}
