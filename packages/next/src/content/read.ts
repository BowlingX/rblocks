import type { PropsResolverConfig } from '@rblocks/core/cms/static'

import { isTransientRequestError } from '@rblocks/core/cms'
import { declaredIn } from '@rblocks/core/cms/resolvers'
import { failureMessage } from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'

import type { App } from '../define.js'

import { appById } from '../apps.js'
import { reportDegraded } from '../pages/degraded.js'
import { CMS_UNREACHABLE, readPublished } from '../published-read.js'

export type ReadMethod = 'find' | 'count'

const UNREACHABLE = { find: { items: [], nextCursor: null }, count: 0 }

export async function taggedRead(
  scope: string,
  method: ReadMethod,
  read: () => Promise<unknown>,
  tagsOf: (result: unknown) => readonly string[],
) {
  const result = await readPublished(scope, read)
  const value = result === CMS_UNREACHABLE ? UNREACHABLE[method] : result
  cacheTag(...tagsOf(value))
  if (result === CMS_UNREACHABLE) cacheLife('cms-unreachable')
  return value
}

/** The settled reads of a cached batch with failures as messages, cached briefly when the CMS was unreachable. */
export function settleBatch<P>(
  settled: readonly PromiseSettledResult<P>[],
): PromiseSettledResult<P>[] {
  if (
    settled.some(
      (result) =>
        result.status === 'rejected' && isTransientRequestError(result.reason),
    )
  ) {
    cacheLife('cms-unreachable')
  }
  return settled.map((result) =>
    result.status === 'fulfilled'
      ? result
      : { status: 'rejected', reason: failureMessage(result.reason) },
  )
}

export function normalizedRead<
  R extends { where?: object | null; fields?: readonly string[] | null },
>({ where, fields, ...read }: R) {
  const slugPath: unknown = (where as { $slugPath?: unknown } | null)?.$slugPath
  return {
    ...read,
    ...(where !== undefined && {
      where:
        typeof slugPath === 'string'
          ? { ...where, $slugPath: slugPath.replaceAll(/^\/+|\/+$/gu, '') }
          : where,
    }),
    ...(fields && { fields: [...fields].toSorted() }),
  } as R
}

export function propsConfigOf(
  appId: string,
  scope: string,
): PropsResolverConfig {
  return {
    resolve: (requests) => appById(appId).resolve(requests),
    get resolveDocumentHref() {
      return appById(appId).resolveDocumentHref
    },
    onFailures: (failures) => reportDegraded(appId, scope, failures),
  }
}

const declaredByApp = new WeakMap<
  App,
  Map<string, ReturnType<typeof declaredIn>>
>()

/** Whether a resolver config belongs to a field the app's schemas declare. */
export function declaredFor(app: App, resolver: string) {
  const byResolver = declaredByApp.get(app) ?? new Map()
  declaredByApp.set(app, byResolver)
  const check =
    byResolver.get(resolver) ??
    declaredIn(
      [
        ...Object.values(app.schemaRegistry),
        ...Object.values(app.documentTypeRegistry),
      ],
      resolver,
    )
  byResolver.set(resolver, check)
  return check
}
