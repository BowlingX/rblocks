'use server'

import type { ResolveRequest } from '@rblocks/core/cms'

import { appById } from '#apps.js'
import { getPreviewRuntime } from '#preview/runtime.js'

/** Refetch actions capture only the app ID; the preview settings come from the current request. */
export async function resolvePreview(
  appId: string,
  requests: ResolveRequest[],
) {
  const runtime = await getPreviewRuntime(appById(appId))
  if (!runtime)
    throw new Error('Preview has ended. Open preview again from the editor.')
  return runtime.resolve(requests)
}
