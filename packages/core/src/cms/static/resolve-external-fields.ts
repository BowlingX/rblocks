import { isValidElement } from 'react'

import { cloneDeepWith } from 'es-toolkit'
import { get, set } from 'es-toolkit/compat'

import {
  type ResolveAction,
  expandWildcardPaths,
  isDescriptorInScope,
  wrapResolverInput,
} from '#cms'
import { type ExternalField, type ExternalFieldDescriptor } from '#schema'

import { createResolveBatcher } from './resolve-batch.js'

export type CachedResolve = (
  resolverName: string,
  input: unknown,
) => Promise<unknown>

export function createCachedResolve(resolve: ResolveAction): CachedResolve {
  const enqueue = createResolveBatcher(resolve)
  return (resolverName, input) => enqueue(resolverName, JSON.stringify(input))
}

// Props may already contain rendered richtext — React elements are not
// structured-cloneable, so they pass through by reference.
function cloneProps(value: unknown): unknown {
  return cloneDeepWith(value, (entry) =>
    isValidElement(entry) ? entry : undefined,
  )
}

export async function resolveExternalFields(
  props: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
  cachedResolve: CachedResolve,
): Promise<Record<string, unknown>> {
  const result = cloneProps(props) as Record<string, unknown>

  await Promise.all(
    externalFields.flatMap((descriptor) => {
      if (!isDescriptorInScope(result, descriptor)) return []
      const concretePaths = expandWildcardPaths(result, descriptor.path)
      return concretePaths.map(async (path) => {
        const input = get(result, path) as Record<string, unknown> | undefined
        if (!input) return

        try {
          const resolved = await cachedResolve(
            descriptor.resolver,
            wrapResolverInput(descriptor, input),
          )
          const data = descriptor.select
            ? descriptor.select(resolved, input)
            : resolved
          set(result, path, {
            input,
            status: 'resolved',
            data,
            error: undefined,
          } satisfies ExternalField)
        } catch (error) {
          set(result, path, {
            input,
            status: 'error',
            data: undefined,
            error,
          } satisfies ExternalField)
        }
      })
    }),
  )

  return result
}
