import { hasErrorCode, isTransientRequestError } from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { logger } from '@rblocks/core/logger'

import { isProductionBuild } from '#production-build.js'

export const CMS_UNREACHABLE = Symbol('cms-unreachable')

const isUnsyncedCollection = (error: unknown) =>
  hasErrorCode(error, ErrorCode.CollectionUnknown)

/** Whether a failed read may pass on its own: the CMS was unreachable, or had not synced a collection yet, as right after a deploy that adds it. */
export const isTemporaryFailure = (error: unknown) =>
  isTransientRequestError(error) || isUnsyncedCollection(error)

function warnUnsynced(scope: string) {
  const warned = processShared('unsynced-reads', null, () => new Set<string>())
  if (warned.has(scope)) return
  warned.add(scope)
  logger.warn(
    { scope, component: 'render' },
    'Collection not synced to the CMS yet; content degraded',
  )
}

/** A read of a collection the backend does not know yet, or any failed read during `next build`, is logged and returns `CMS_UNREACHABLE`. */
export async function readPublished<T>(scope: string, read: () => Promise<T>) {
  try {
    return await read()
  } catch (error) {
    if (isUnsyncedCollection(error)) {
      warnUnsynced(scope)
    } else if (isProductionBuild()) {
      logger.error(
        { err: error, scope, component: 'render' },
        'CMS unreachable during build; content degraded',
      )
    } else {
      throw error
    }
    return CMS_UNREACHABLE
  }
}
