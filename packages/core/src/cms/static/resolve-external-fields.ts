import { cache } from 'react'

import { get, set } from 'es-toolkit/compat'

import {
  type ResolveAction,
  expandWildcardPaths,
  isDescriptorInScope,
} from '#cms'
import { type ExternalField, type ExternalFieldDescriptor } from '#schema'

export type CachedResolve = (
  resolverName: string,
  input: Record<string, unknown>,
) => Promise<unknown>

export function createCachedResolve(resolve: ResolveAction): CachedResolve {
  const cachedCall = cache(async (resolverName: string, inputJson: string) => {
    const input = JSON.parse(inputJson) as Record<string, unknown>
    const responses = await resolve([
      { resolver: resolverName, inputs: [input] },
    ])
    const response = responses[0]
    if (response?.error !== undefined) throw new Error(response.error)
    return response?.data?.[0]
  })

  return (resolverName, input) =>
    cachedCall(resolverName, JSON.stringify(input))
}

export async function resolveExternalFields(
  props: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
  cachedResolve: CachedResolve,
): Promise<Record<string, unknown>> {
  const result = structuredClone(props)

  await Promise.all(
    externalFields.flatMap((descriptor) => {
      if (!isDescriptorInScope(result, descriptor)) return []
      const concretePaths = expandWildcardPaths(result, descriptor.path)
      return concretePaths.map(async (path) => {
        const input = get(result, path) as Record<string, unknown> | undefined
        if (!input) return

        try {
          const data = await cachedResolve(descriptor.resolver, input)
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
