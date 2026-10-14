import type { PropsResolverConfig } from '@rblocks/core/cms/static'

import { cacheLife, cacheTag } from 'next/cache'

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
