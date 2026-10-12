import { isValidElement } from 'react'

import { cloneDeepWith } from 'es-toolkit'
import { get, set } from 'es-toolkit/compat'

import type { ResolveAction } from '#cms/external-data/types.js'

import { wrapResolverInput } from '#cms/external-data/entry.js'
import {
  type ScopedFieldPath,
  scopedFieldPaths,
} from '#cms/external-data/scope.js'
import { type ExternalField, type ExternalFieldDescriptor } from '#schema'

import { createResolveBatcher } from './resolve-batch.js'

export type CachedResolve = (
  resolverName: string,
  input: unknown,
) => Promise<unknown>

export function createCachedResolve(resolve: ResolveAction): CachedResolve {
  const enqueue = createResolveBatcher(resolve)
  return (resolverName, input) =>
    enqueue(resolverName, input, JSON.stringify(input))
}

export interface ExternalFieldRequest extends ScopedFieldPath {
  value: Record<string, unknown>
  input: unknown
}

/** One resolver call that failed while resolving a field. */
export interface ResolverFailure {
  resolver: string
  fieldPath: string
  message: string
}

export function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The resolver calls that left fields of `resolved` in an error state. */
export function collectFailures(
  requests: ExternalFieldRequest[],
  resolved: Record<string, unknown>,
): ResolverFailure[] {
  return requests.flatMap(({ descriptor, path, fieldPath }) => {
    const entry = get(resolved, path) as ExternalField | undefined
    if (entry?.status !== 'error') return []
    return [
      {
        resolver: descriptor.resolver,
        fieldPath,
        message: failureMessage(entry.error),
      },
    ]
  })
}

export function externalFieldRequests(
  props: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
): ExternalFieldRequest[] {
  const requests: ExternalFieldRequest[] = []
  for (const scoped of scopedFieldPaths(props, externalFields)) {
    const value = get(props, scoped.path) as Record<string, unknown> | undefined
    if (!value) continue
    requests.push({
      ...scoped,
      value,
      input: wrapResolverInput(scoped.descriptor, value),
    })
  }
  return requests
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
  requests: ExternalFieldRequest[],
  cachedResolve: CachedResolve,
  options?: { clone?: boolean },
): Promise<Record<string, unknown>> {
  const result = (
    options?.clone === false ? props : cloneProps(props)
  ) as Record<string, unknown>

  await Promise.all(
    requests.map(async ({ descriptor, path, value, input }) => {
      try {
        const resolved = await cachedResolve(descriptor.resolver, input)
        const data = descriptor.select
          ? descriptor.select(resolved, value)
          : resolved
        set(result, path, {
          input: value,
          status: 'resolved',
          data,
          error: undefined,
        } satisfies ExternalField)
      } catch (error) {
        set(result, path, {
          input: value,
          status: 'error',
          data: undefined,
          error,
        } satisfies ExternalField)
      }
    }),
  )

  return result
}
